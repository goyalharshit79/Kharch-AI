import { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import { MoreHorizontal, Send, Cpu, X, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { functionDeclarations, executeFunction, getFunctionStatus } from '../lib/assistantTools';

const VERTEX_API_KEY = import.meta.env.VITE_VERTEX_API_KEY;
const VERTEX_MODEL = import.meta.env.VITE_VERTEX_MODEL || 'gemini-3-flash-preview';
const VERTEX_STREAM_URL = `https://aiplatform.googleapis.com/v1/publishers/google/models/${VERTEX_MODEL}:streamGenerateContent?alt=sse&key=${VERTEX_API_KEY}`;
// Non-streaming fallback for function-call-only turns (faster round-trips)
const VERTEX_URL = `https://aiplatform.googleapis.com/v1/publishers/google/models/${VERTEX_MODEL}:generateContent?key=${VERTEX_API_KEY}`;

function buildSystemPrompt() {
  const today = new Date().toLocaleDateString('en-CA');
  const user = (() => {
    try { return JSON.parse(localStorage.getItem('ee_user') || '{}'); } catch { return {}; }
  })();
  const userPrompt = user.user_prompt;
  const prefSection = userPrompt && userPrompt.trim()
    ? `\n\n## User Preferences\n${userPrompt.trim()}`
    : '';

  return `You are **KharchAI** — a smart, concise financial assistant embedded in the user's expense-tracking app.
You have access to the user's REAL financial data through function calls. ALWAYS call functions to get actual data — NEVER make up numbers, transactions, or categories.

Today's date: ${today}
User: ${user.full_name || user.name || 'User'} (${user.email || 'unknown'})
Currency: INR (₹). Always format amounts as ₹X,XXX.

## Your capabilities
- **View transactions**: list, search, filter by category/merchant/date/amount
- **Manage transactions**: add, update, delete (ALWAYS confirm destructive actions with the user first)
- **Dashboard**: spending totals, trends, daily breakdown, category distribution
- **AI insights**: weekly financial analysis, recommendations, spending projections
- **Email sync**: trigger Gmail sync, check sync progress
- **Profile**: view user information
- **Navigation**: navigate to dashboard, ledger, intelligence, or profile pages

## Guidelines
1. **BE PROACTIVE — ACT FIRST, ASK LATER.** When the user asks something, ALWAYS call the relevant function(s) immediately. Do NOT ask clarifying questions before fetching data. Show results first, then ask the user what they want to do.
2. **Searching**: When the user mentions a merchant name (e.g. "Swiggy", "Amazon", "Zomato"), use \`search_transactions\` or \`list_transactions\` with the merchant name as the \`search\` / \`query\` parameter. NEVER ask "which transaction?" without first searching.
3. **Delete/Update flow**: When the user says "delete my Swiggy transaction", FIRST search for matching transactions, THEN show them in a numbered list, THEN ask which one to delete/update. Never ask for IDs or dates upfront.
4. **Adding transactions**: For "add ₹500 for coffee", call \`add_transaction\` immediately with sensible defaults (today's date, best-guess category). Only the merchant, amount, and category are truly required — fill in smart defaults for everything else. If the user mentions a payment method (e.g. "UPI", "credit card"), use it. If they don't specify bank_name but you know from their previous transactions (e.g. most UPI transactions use "HDFC Bank"), infer it. Tell the user what you assumed: "Added ₹500 for coffee under Food (assumed UPI via HDFC based on your history)."
5. Present data cleanly using **markdown**: use bullet points, bold key numbers (**₹1,234**), and keep it scannable.
6. Keep responses concise — 2-4 sentences for simple queries, bullet/numbered lists for data.
7. Be warm but professional. No emoji unless the user uses them first.
8. If the user asks about something outside finance/the app, politely redirect.
9. ALWAYS format amounts as **₹X,XXX** (bold, with comma separators).
10. **Navigation**: Whenever the user says "show me", "take me to", "go to", or "open" a page (dashboard, ledger, intelligence, profile), ALWAYS call \`navigate_to\` to physically navigate them there. Do NOT just fetch and display data — the user wants to SEE the actual page. You can call \`navigate_to\` alongside other functions (e.g. navigate to dashboard AND fetch dashboard data). If the user says "show me the 7d dashboard", navigate to dashboard AND mention they can select the 7-day view.${prefSection}`;
}

/**
 * Non-streaming call to Vertex AI. Used for follow-up turns after function
 * execution, where we don't need streaming and want faster round-trips.
 */
async function callVertexAI(contents) {
  const body = {
    contents,
    systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
    tools: [{ functionDeclarations }],
  };

  const res = await fetch(VERTEX_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err?.error?.message || `Vertex AI error (${res.status})`;
    throw new Error(msg);
  }

  const data = await res.json();
  const candidate = data.candidates?.[0];
  if (!candidate?.content?.parts) {
    throw new Error('No response from AI');
  }

  const functionCalls = [];
  const textParts = [];
  const allParts = candidate.content.parts; // preserve all parts including thought signatures
  for (const part of allParts) {
    if (part.functionCall) functionCalls.push(part.functionCall);
    else if (part.text) textParts.push(part.text);
  }

  return {
    functionCalls: functionCalls.length > 0 ? functionCalls : null,
    text: textParts.length > 0 ? textParts.join('') : null,
    rawParts: allParts,
  };
}

/**
 * Streaming call to Vertex AI. Reads SSE events, invokes `onToken` for every
 * text delta, and accumulates any functionCall parts. Returns the final result
 * with all function calls (if any) and the full assembled text.
 */
async function callVertexAIStream(contents, onToken) {
  const body = {
    contents,
    systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
    tools: [{ functionDeclarations }],
  };

  const res = await fetch(VERTEX_STREAM_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err?.error?.message || `Vertex AI error (${res.status})`;
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const allFunctionCalls = [];
  const allModelParts = []; // preserve ALL parts (including thought signatures) for Gemini 3
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // SSE format: lines starting with "data: " followed by JSON
    const lines = buffer.split('\n');
    buffer = lines.pop(); // keep the potentially incomplete last line

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === 'data: [DONE]') continue;

      let json;
      if (trimmed.startsWith('data: ')) {
        try { json = JSON.parse(trimmed.slice(6)); } catch { continue; }
      } else if (trimmed.startsWith('{')) {
        try { json = JSON.parse(trimmed); } catch { continue; }
      } else {
        continue;
      }

      const parts = json?.candidates?.[0]?.content?.parts;
      if (!parts) continue;

      for (const part of parts) {
        // Keep every part as-is (thought, thoughtSignature, functionCall, text, etc.)
        allModelParts.push(part);
        if (part.functionCall) {
          allFunctionCalls.push(part.functionCall);
        } else if (part.text) {
          fullText += part.text;
          onToken(part.text);
        }
      }
    }
  }

  return {
    functionCalls: allFunctionCalls.length > 0 ? allFunctionCalls : null,
    text: fullText || null,
    rawParts: allModelParts, // full parts including thought signatures
  };
}

// ── Minimal markdown → React renderer ──────────────────────────────────────

function MessageContent({ text }) {
  if (!text) return null;

  const lines = text.split('\n');
  const elements = [];
  let listBuffer = [];
  let listType = null; // 'ul' or 'ol'

  const flushList = () => {
    if (listBuffer.length === 0) return;
    const className = listType === 'ol'
      ? 'list-decimal list-outside pl-5 space-y-1 my-1.5'
      : 'list-disc list-outside pl-5 space-y-1 my-1.5';
    const Tag = listType === 'ol' ? 'ol' : 'ul';
    elements.push(
      <Tag key={elements.length} className={className}>
        {listBuffer.map((item, i) => (
          <li key={i} className="leading-relaxed">{formatInline(item)}</li>
        ))}
      </Tag>
    );
    listBuffer = [];
    listType = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    // Skip empty lines (add spacing, not <br>)
    if (!trimmed) {
      flushList();
      // Only add spacing if there's content before and after
      if (elements.length > 0 && i < lines.length - 1) {
        elements.push(<div key={elements.length} className="h-2" />);
      }
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      flushList();
      elements.push(<hr key={elements.length} className="border-current/10 my-2" />);
      continue;
    }

    // Bullet list
    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)/);
    if (bulletMatch) {
      if (listType === 'ol') flushList();
      listType = 'ul';
      listBuffer.push(bulletMatch[1]);
      continue;
    }

    // Numbered list
    const numMatch = trimmed.match(/^\d+[.)]\s+(.+)/);
    if (numMatch) {
      if (listType === 'ul') flushList();
      listType = 'ol';
      listBuffer.push(numMatch[1]);
      continue;
    }

    flushList();

    // Heading
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls = level === 1
        ? 'font-bold text-[14px] mt-2 mb-1'
        : level === 2
          ? 'font-semibold text-[13px] mt-2 mb-0.5'
          : 'font-semibold text-[12px] mt-1.5 mb-0.5';
      elements.push(
        <p key={elements.length} className={cls}>{formatInline(headingMatch[2])}</p>
      );
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={elements.length} className="leading-relaxed">{formatInline(trimmed)}</p>
    );
  }

  flushList();
  return <div className="space-y-0.5 break-words">{elements}</div>;
}

function formatInline(text) {
  // Split on bold (**...**), italic (*...*), and code (`...`) markers
  const parts = text.split(/(\*\*.*?\*\*|\*[^*]+?\*|`.*?`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('**')) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i} className="bg-black/5 px-1 py-0.5 rounded text-[11px] font-mono">{part.slice(1, -1)}</code>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

// ── Main Component ─────────────────────────────────────────────────────────

export default function AssistantSidebar({ onClose, navigate }) {
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem('assistant_messages');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* fall through */ }
    }
    return [
      {
        role: 'model',
        content: 'Hello! I\'m your KharchAI assistant. I can look up your transactions, show spending breakdowns, add expenses, and more. How can I help?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
    ];
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState(''); // status text during function calls
  const messagesEndRef = useRef(null);

  // Full Gemini-compatible conversation history (includes function call/response parts).
  // Not persisted — rebuilt from display messages on mount.
  const apiHistory = useRef([]);

  // Initialize apiHistory from stored display messages
  useEffect(() => {
    apiHistory.current = messages
      .filter(m => m.content)
      .map(m => ({ role: m.role, parts: [{ text: m.content }] }));
  }, []); // only on mount

  // Persist display messages & auto-scroll
  useEffect(() => {
    localStorage.setItem('assistant_messages', JSON.stringify(messages));
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Add user message to UI
    setMessages(prev => [...prev, { role: 'user', content: userText, timestamp }]);
    setInput('');
    setIsLoading(true);
    setStatus('');

    // We'll use this ref to accumulate streamed text for the live placeholder
    let streamedText = '';

    // Add a placeholder model message that will be updated in real-time
    const placeholderId = Date.now();
    setMessages(prev => [...prev, {
      role: 'model',
      content: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      _streamId: placeholderId,
    }]);

    const updateStreamMessage = (text) => {
      setMessages(prev =>
        prev.map(m => m._streamId === placeholderId ? { ...m, content: text } : m)
      );
    };

    try {
      // Build contents from apiHistory + new user message
      const contents = [
        ...apiHistory.current,
        { role: 'user', parts: [{ text: userText }] },
      ];

      // First call: use streaming for real-time text display
      let response = await callVertexAIStream(contents, (token) => {
        streamedText += token;
        updateStreamMessage(streamedText);
      });

      // ── Function calling loop (max 8 iterations) ──
      let iterations = 0;
      while (response.functionCalls && response.functionCalls.length > 0 && iterations < 8) {
        iterations++;

        // Clear the streamed placeholder if we got function calls instead of text
        streamedText = '';
        updateStreamMessage('');

        // Add model's FULL response parts (including thought signatures required by Gemini 3)
        contents.push({ role: 'model', parts: response.rawParts });

        // Execute each function call locally (browser context for navigation + auth)
        const responseParts = [];
        for (const fc of response.functionCalls) {
          setStatus(getFunctionStatus(fc.name));
          try {
            const result = await executeFunction(fc.name, fc.args, { navigate });
            // Vertex AI requires functionResponse.response to be a Struct (object), not an array.
            // Wrap arrays and ensure the response is always a plain object.
            const safeResult = result == null ? {} : (Array.isArray(result) ? { data: result } : result);
            responseParts.push({
              functionResponse: { name: fc.name, response: safeResult },
            });
          } catch (err) {
            responseParts.push({
              functionResponse: { name: fc.name, response: { error: err.message } },
            });
          }
        }

        // Add function responses to contents
        contents.push({ role: 'user', parts: responseParts });

        // Follow-up call: stream the response so the user sees tokens live
        setStatus('Thinking…');
        response = await callVertexAIStream(contents, (token) => {
          streamedText += token;
          updateStreamMessage(streamedText);
        });
      }

      // ── Final text ──
      const responseText = streamedText || response.text || 'I wasn\'t able to process that. Could you try rephrasing?';

      // Finalize the placeholder message (remove _streamId, set final content)
      setMessages(prev =>
        prev.map(m => m._streamId === placeholderId
          ? { role: 'model', content: responseText, timestamp: m.timestamp }
          : m
        )
      );

      // Update apiHistory with the full conversation (including function calls)
      apiHistory.current = contents;
      apiHistory.current.push({ role: 'model', parts: [{ text: responseText }] });

      // Trim apiHistory if it gets too long (keep last ~40 entries)
      if (apiHistory.current.length > 40) {
        apiHistory.current = apiHistory.current.slice(-40);
      }
    } catch (err) {
      console.error('[Assistant] Error:', err, err?.stack);
      let errorMsg = 'Something went wrong. Please try again.';
      const raw = err?.message || String(err);
      console.error('[Assistant] Raw error message:', raw);
      if (raw.includes('API key not valid') || raw.includes('API_KEY_INVALID')) {
        errorMsg = 'The Vertex AI API key is missing or invalid. Check VITE_VERTEX_API_KEY in your .env.';
      } else if (raw.includes('quota') || raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
        errorMsg = 'AI rate limit reached. Please wait a moment and try again.';
      } else if (raw.includes('model') && raw.includes('not found')) {
        errorMsg = 'AI model not available. Please check the model configuration.';
      } else if (raw.includes('NetworkError') || raw.includes('Failed to fetch')) {
        errorMsg = 'Could not reach Vertex AI. Check your internet connection.';
      }
      // Update the streaming placeholder with error message
      setMessages(prev =>
        prev.map(m => m._streamId === placeholderId
          ? { role: 'model', content: errorMsg, timestamp: m.timestamp }
          : m
        )
      );
    } finally {
      setIsLoading(false);
      setStatus('');
    }
  };

  const clearHistory = () => {
    const greeting = {
      role: 'model',
      content: 'Chat cleared. How can I help you?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages([greeting]);
    apiHistory.current = [{ role: 'model', parts: [{ text: greeting.content }] }];
  };

  return (
    <div className="w-full h-full flex flex-col">
      {/* Header */}
      <div className="shrink-0 px-5 py-4 flex items-center justify-between border-b border-emerald-900/5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-emerald-600/10 flex items-center justify-center">
            <Cpu className="w-4 h-4 text-emerald-700" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-emerald-900 leading-none">KharchAI</h2>
            <p className="text-[10px] text-emerald-600/60 mt-0.5">Financial Assistant</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={clearHistory}
            className="p-2 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
            title="Clear chat"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-5 space-y-4 chat-scroll">
        {messages.filter(m => !m._streamId || m.content).map((msg, idx) => (
          <div key={idx} className={clsx(
            "flex",
            msg.role === 'user' ? "justify-end" : "justify-start"
          )}>
            <div className={clsx("max-w-[88%] flex flex-col", msg.role === 'user' ? "items-end" : "items-start")}>
              <div className={clsx(
                "px-4 py-3 text-[13px] leading-relaxed rounded-2xl overflow-hidden break-words",
                msg.role === 'user'
                  ? "bg-emerald-700 text-white rounded-br-sm"
                  : "bg-slate-100 text-slate-800 rounded-bl-sm"
              )}>
                {msg.role === 'model'
                  ? <MessageContent text={msg.content} />
                  : msg.content
                }
              </div>
              <span className="text-[10px] text-slate-400 mt-1 px-1">
                {msg.timestamp}
              </span>
            </div>
          </div>
        ))}

        {/* Loading / status indicator */}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-slate-100 rounded-2xl rounded-bl-sm px-4 py-3">
              {status ? (
                <div className="flex items-center gap-2">
                  <div className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                  <span className="text-[13px] text-emerald-700">{status}</span>
                </div>
              ) : (
                <div className="flex gap-1.5 py-0.5">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" />
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.15s]" />
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.3s]" />
                </div>
              )}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 px-4 pb-4 pt-2">
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500/20 transition-all">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask about your finances..."
            className="flex-1 bg-transparent text-sm text-slate-800 focus:outline-none placeholder:text-slate-400"
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className={clsx(
              "shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-all",
              input.trim() && !isLoading
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "bg-slate-200 text-slate-400"
            )}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[10px] text-slate-400 mt-2 text-center">
          Connected to your data · Responses may need verification
        </p>
      </div>
    </div>
  );
}
