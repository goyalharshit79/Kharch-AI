import { useState, useEffect, useRef } from 'react';
import { MoreHorizontal, Send, Cpu, X } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import clsx from 'clsx';

export default function AssistantSidebar({ onClose }) {
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem('assistant_messages');
    if (saved) {
      return JSON.parse(saved);
    }
    return [
      {
        role: 'model',
        content: 'Good morning. The Ledger is up to date. How can I help you today?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('assistant_messages', JSON.stringify(messages));
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = {
      role: 'user',
      content: input,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: [
          ...messages.map(m => ({ role: m.role, parts: [{ text: m.content }] })),
          { role: 'user', parts: [{ text: input }] }
        ],
        config: {
          systemInstruction: 'You are the KharchAI assistant — a helpful, smart financial assistant. Keep your answers concise and practical. You help users understand their expenses, find transactions, and manage their finances. The app has a ledger, dashboard, AI insights, and expense projections.',
        }
      });

      const modelMsg = {
        role: 'model',
        content: response.text || 'I am sorry, I could not process that request.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, modelMsg]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, {
        role: 'model',
        content: 'I encountered an error connecting to the intelligence core. Please check your connection.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-white/30 backdrop-blur-[30px]">
      <div className="p-6 flex items-center justify-between">
        <div className="refractive-divider absolute bottom-0 left-4 right-4" />
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-emerald-600" />
          <h2 className="text-[0.6875rem] font-sans font-semibold uppercase tracking-wider text-emerald-600">AI Assistant</h2>
        </div>
        <div className="flex items-center gap-2">
          <button className="text-text-muted hover:text-emerald-700 transition-colors">
            <MoreHorizontal className="w-5 h-5" />
          </button>
          {onClose && (
            <button onClick={onClose} className="lg:hidden text-text-muted hover:text-emerald-700 p-1">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
      <div className="refractive-divider mx-4" />

      <div className="flex-1 overflow-y-auto p-6 space-y-6 chat-scroll">
        {messages.map((msg, idx) => (
          <div key={idx} className={clsx(
            "flex flex-col max-w-[85%]",
            msg.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
          )}>
            <div className={clsx(
              "px-4 py-3 text-xs leading-relaxed",
              msg.role === 'user'
                ? "glass-panel refractive-edge text-on-surface"
                : "bg-emerald-600/5 refractive-edge text-on-surface"
            )}>
              {msg.content}
            </div>
            <span className="text-[9px] text-text-muted mt-1 font-mono uppercase tracking-wider">{msg.timestamp}</span>
          </div>
        ))}
        {isLoading && (
          <div className="flex flex-col mr-auto items-start max-w-[85%]">
            <div className="bg-emerald-600/5 refractive-edge px-4 py-3 flex gap-1">
              <span className="w-1 h-1 bg-emerald-600 rounded-full animate-bounce" />
              <span className="w-1 h-1 bg-emerald-600 rounded-full animate-bounce [animation-delay:0.2s]" />
              <span className="w-1 h-1 bg-emerald-600 rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-6 bg-white/10">
        <div className="refractive-divider mb-6" />
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask anything..."
            className="w-full bg-transparent border-b border-outline-variant px-1 py-3 pr-12 text-xs text-on-surface focus:outline-none focus:border-emerald-600 transition-colors placeholder:text-text-muted/50"
          />
          <button
            onClick={handleSend}
            disabled={isLoading}
            className="absolute right-1 top-1/2 -translate-y-1/2 text-emerald-700 hover:text-emerald-600 transition-colors disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <p className="text-[8px] text-text-muted mt-3 uppercase tracking-wider text-center">AI generated insights may require verification</p>
      </div>
    </div>
  );
}
