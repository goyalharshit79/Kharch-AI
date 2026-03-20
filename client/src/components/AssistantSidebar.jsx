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
    <div className="w-full h-full flex flex-col border-l-2 border-pure-black bg-surface">
      <div className="p-6 border-b border-border-color flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-primary" />
          <h2 className="text-sm font-display font-medium uppercase tracking-widest">AI Assistant</h2>
        </div>
        <div className="flex items-center gap-2">
          <button className="text-text-muted hover:text-pure-black transition-colors">
            <MoreHorizontal className="w-5 h-5" />
          </button>
          {onClose && (
            <button onClick={onClose} className="lg:hidden text-text-muted hover:text-pure-black p-1">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
        {messages.map((msg, idx) => (
          <div key={idx} className={clsx(
            "flex flex-col max-w-[85%]",
            msg.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
          )}>
            <div className={clsx(
              "px-4 py-3 text-xs leading-relaxed",
              msg.role === 'user' 
                ? "bg-primary text-surface rounded-l-xl rounded-tr-xl" 
                : "bg-background-light text-text-main rounded-r-xl rounded-tl-xl border border-border-color"
            )}>
              {msg.content}
            </div>
            <span className="text-[9px] text-text-muted mt-1 font-mono uppercase tracking-tighter">{msg.timestamp}</span>
          </div>
        ))}
        {isLoading && (
          <div className="flex flex-col mr-auto items-start max-w-[85%]">
            <div className="bg-background-light px-4 py-3 rounded-r-xl rounded-tl-xl border border-border-color flex gap-1">
              <span className="w-1 h-1 bg-primary rounded-full animate-bounce" />
              <span className="w-1 h-1 bg-primary rounded-full animate-bounce [animation-delay:0.2s]" />
              <span className="w-1 h-1 bg-primary rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-6 border-t border-border-color bg-background-light/50">
        <div className="relative">
          <input 
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask anything..."
            className="w-full bg-surface border-2 border-pure-black px-4 py-3 pr-12 text-xs focus:outline-none focus:ring-1 focus:ring-primary/20 placeholder:text-text-muted/50"
          />
          <button 
            onClick={handleSend}
            disabled={isLoading}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-pure-black hover:text-primary transition-colors disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <p className="text-[8px] text-text-muted mt-3 uppercase tracking-widest text-center">AI generated insights may require verification</p>
      </div>
    </div>
  );
}
