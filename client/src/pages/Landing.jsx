
import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useScroll, useTransform, useMotionValue, useSpring, AnimatePresence } from 'motion/react';
import { Mail, Brain, BarChart3, ArrowRight, Zap, Eye, ChevronRight, Smartphone, Lock, TrendingDown, MessageCircle, Sparkles, X, Bot, LineChart, Shield, Globe, PieChart, Search, Plus, Trash2, RefreshCw, ArrowUpRight, Check, Clock, Cpu, Terminal } from 'lucide-react';
import { supabase } from '../lib/supabase';
import KharchLogo from '../components/KharchLogo';

/* ════════════════════════════════════════════════════════════════
   DATA
   ════════════════════════════════════════════════════════════════ */

const AI_CAPABILITIES = [
  { icon: Search, label: 'Ask', example: '"How much did I spend on food this month?"', color: 'emerald' },
  { icon: Plus, label: 'Add', example: '"Add ₹500 for groceries at BigBasket"', color: 'emerald' },
  { icon: Trash2, label: 'Delete', example: '"Delete that duplicate Uber charge"', color: 'red' },
  { icon: PieChart, label: 'Analyze', example: '"Compare this month vs last month"', color: 'emerald' },
  { icon: RefreshCw, label: 'Sync', example: '"Sync my latest emails right now"', color: 'emerald' },
  { icon: LineChart, label: 'Project', example: '"What will I spend by month end?"', color: 'emerald' },
];

const FEATURES = [
  {
    icon: Mail,
    title: 'Auto-Pull from Gmail',
    tagline: 'Every UPI, card swipe, and net banking alert — pulled from your inbox automatically.',
    description: 'Connect Gmail once. KharchAI scans for transaction emails from 30+ Indian banks, UPI apps, and wallets. Zero manual entry.',
  },
  {
    icon: Brain,
    title: 'AI Categorization',
    tagline: 'Swiggy goes to Dining. Jio goes to Bills. Automatically.',
    description: 'Every transaction is intelligently categorized by AI — distinguishing real payments from alerts, reminders, and promotions.',
  },
  {
    icon: BarChart3,
    title: 'Weekly AI Reports',
    tagline: 'Weekly briefings that tell you what changed, what\'s growing, and what to cut.',
    description: 'AI-generated spending summaries with key driver analysis, actionable recommendations, and expense projections — delivered every week.',
  },
];

const MCP_TOOLS = [
  { name: 'list_transactions', desc: 'View & filter expenses' },
  { name: 'add_transaction', desc: 'Create new entries' },
  { name: 'get_dashboard', desc: 'Spending analytics' },
  { name: 'get_ai_insights', desc: 'Weekly AI analysis' },
  { name: 'sync_emails', desc: 'Trigger Gmail sync' },
  { name: 'search_transactions', desc: 'Advanced search' },
  { name: 'get_spending_projections', desc: 'Forecast spending' },
  { name: 'get_categories', desc: 'Category breakdown' },
];

const BANKS = [
  'HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Kotak', 'PNB',
  'Google Pay', 'PhonePe', 'Paytm', 'CRED', 'Amazon Pay', 'Razorpay',
];

const CHAT_MESSAGES = [
  { role: 'user', text: 'Where did most of my money go this week?' },
  { role: 'ai', text: 'Your top 3 this week:\n1. Dining — ₹3,200 (↑40%)\n2. Bills — ₹2,367\n3. Transport — ₹1,850\n\nTotal: ₹9,417 — up 18% from last week.' },
  { role: 'user', text: 'Add ₹1,900 for rent to Pooja, paid via UPI' },
  { role: 'ai', text: '✓ Added: ₹1,900 to Pooja under Rent & Housing\nPayment: UPI · Date: Today\n\nYour rent spending this month: ₹15,900' },
  { role: 'user', text: 'What will I spend by month end at this rate?' },
  { role: 'ai', text: 'Based on your 23-day trend:\n\nProjected total: ₹42,300\nDaily avg: ₹1,380\nPeak day: March 15 (₹4,200)\n\n⚠️ 12% over your usual monthly spend.' },
];

/* ════════════════════════════════════════════════════════════════
   ANIMATION HELPERS
   ════════════════════════════════════════════════════════════════ */

const ease = [0.25, 0.4, 0, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.7, ease, delay: i * 0.1 },
  }),
};

const fadeIn = {
  hidden: { opacity: 0 },
  visible: (i = 0) => ({
    opacity: 1,
    transition: { duration: 0.6, delay: i * 0.08 },
  }),
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: (i = 0) => ({
    opacity: 1, scale: 1,
    transition: { duration: 0.6, ease, delay: i * 0.12 },
  }),
};

const slideFromLeft = {
  hidden: { opacity: 0, x: -60 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.7, ease } },
};

const slideFromRight = {
  hidden: { opacity: 0, x: 60 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.7, ease } },
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

const staggerItem = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease } },
};

/* Section wrapper that triggers on scroll */
function Reveal({ children, className = '', variants = fadeUp, custom = 0, once = true }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once, margin: '-80px 0px' });
  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={inView ? 'visible' : 'hidden'}
      variants={variants}
      custom={custom}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* Animated counter */
function AnimatedNumber({ target, suffix = '', prefix = '', duration = 2 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const motionVal = useMotionValue(0);
  const springVal = useSpring(motionVal, { duration: duration * 1000, bounce: 0 });
  const [display, setDisplay] = useState('0');

  useEffect(() => {
    if (inView) motionVal.set(target);
  }, [inView, target, motionVal]);

  useEffect(() => {
    const unsub = springVal.on('change', (v) => {
      setDisplay(Math.round(v).toString());
    });
    return unsub;
  }, [springVal]);

  return <span ref={ref}>{prefix}{display}{suffix}</span>;
}

/* Floating particles for hero */
function FloatingParticles() {
  const particles = Array.from({ length: 25 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 4 + 1,
    duration: Math.random() * 8 + 6,
    delay: Math.random() * 4,
  }));

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute bg-emerald-400/20"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size }}
          animate={{ y: [0, -50, 0], opacity: [0, 0.7, 0] }}
          transition={{ duration: p.duration, repeat: Infinity, delay: p.delay, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

/* Horizontal ticker */
function BankTicker() {
  const doubled = [...BANKS, ...BANKS];
  return (
    <div className="overflow-hidden relative">
      <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-surface to-transparent z-10" />
      <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-surface to-transparent z-10" />
      <motion.div
        className="flex gap-12 whitespace-nowrap"
        animate={{ x: ['0%', '-50%'] }}
        transition={{ duration: 25, repeat: Infinity, ease: 'linear' }}
      >
        {doubled.map((name, i) => (
          <span key={`${name}-${i}`} className="text-xs font-mono uppercase tracking-wider text-text-muted/50 hover:text-emerald-900 transition-colors cursor-default shrink-0">
            {name}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

/* Animated chat demo — enhanced with more messages */
function ChatDemo() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-100px 0px' });
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let count = 0;
    const interval = setInterval(() => {
      count++;
      setVisibleCount(count);
      if (count >= CHAT_MESSAGES.length) clearInterval(interval);
    }, 900);
    return () => clearInterval(interval);
  }, [inView]);

  return (
    <div ref={ref} className="bg-white/[0.04] backdrop-blur-[20px] border border-white/10 overflow-hidden rounded-none">
      {/* Chat header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.03]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-emerald-700 flex items-center justify-center rounded-none">
            <Brain className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="text-xs uppercase tracking-widest font-bold text-inverse-on-surface/80 block leading-tight">KharchAI Assistant</span>
            <span className="text-[9px] font-mono text-emerald-400/60">Always online</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[8px] font-mono text-emerald-400/40 uppercase tracking-wider">Live</span>
          <motion.div
            className="w-2 h-2 bg-emerald-400 rounded-full"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </div>
      </div>

      {/* Chat messages */}
      <div className="p-5 space-y-4 min-h-[420px]">
        <AnimatePresence>
          {CHAT_MESSAGES.slice(0, visibleCount).map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4, ease }}
              className={
                msg.role === 'user'
                  ? 'bg-white/10 px-4 py-3 max-w-[80%] rounded-none'
                  : 'bg-emerald-700/[0.15] border border-emerald-400/15 px-4 py-3 ml-auto max-w-[88%] rounded-none'
              }
            >
              <p className={`text-[10px] font-mono mb-1.5 ${msg.role === 'user' ? 'text-inverse-on-surface/40' : 'text-emerald-400/50'}`}>
                {msg.role === 'user' ? 'You' : 'KharchAI'}
              </p>
              <p className="text-sm text-inverse-on-surface/90 leading-relaxed whitespace-pre-line">
                {msg.text}
              </p>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Typing indicator */}
        {inView && visibleCount > 0 && visibleCount < CHAT_MESSAGES.length && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={
              CHAT_MESSAGES[visibleCount]?.role === 'ai'
                ? 'bg-emerald-700/[0.15] border border-emerald-400/15 px-4 py-3 ml-auto max-w-[88%] rounded-none'
                : 'bg-white/10 px-4 py-3 max-w-[80%] rounded-none'
            }
          >
            <div className="flex gap-1.5 py-1">
              {[0, 1, 2].map((d) => (
                <motion.div
                  key={d}
                  className="w-1.5 h-1.5 bg-emerald-400/50 rounded-full"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1, repeat: Infinity, delay: d * 0.2 }}
                />
              ))}
            </div>
          </motion.div>
        )}

        {/* Input area mock */}
        {visibleCount >= CHAT_MESSAGES.length && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-2 flex items-center gap-2 bg-white/[0.05] border border-white/10 px-4 py-3 rounded-none"
          >
            <span className="text-sm text-inverse-on-surface/25 flex-1 italic">Ask anything or tell it what to do...</span>
            <ArrowRight className="w-4 h-4 text-emerald-400/40" />
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* Pulsing glow ring for the hero AI badge */
function PulseRing() {
  return (
    <div className="relative">
      <motion.div
        className="absolute inset-0 bg-emerald-400/20 blur-xl"
        animate={{ scale: [1, 1.5, 1], opacity: [0.4, 0, 0.4] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute inset-0 bg-emerald-400/10 blur-2xl"
        animate={{ scale: [1, 2, 1], opacity: [0.3, 0, 0.3] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
      />
    </div>
  );
}

/* MCP Terminal animation */
function McpTerminal() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-50px 0px' });
  const [visibleLines, setVisibleLines] = useState(0);

  const lines = [
    { type: 'comment', text: '# Connect any AI to your expenses' },
    { type: 'command', text: '$ claude --mcp kharchai' },
    { type: 'output', text: '> Connected to KharchAI MCP server' },
    { type: 'output', text: '> 17 tools available' },
    { type: 'command', text: '$ "Show my spending this week"' },
    { type: 'output', text: '> Calling get_dashboard(days=7)...' },
    { type: 'result', text: '  Total: ₹12,450 | Avg: ₹1,778/day' },
  ];

  useEffect(() => {
    if (!inView) return;
    let count = 0;
    const interval = setInterval(() => {
      count++;
      setVisibleLines(count);
      if (count >= lines.length) clearInterval(interval);
    }, 600);
    return () => clearInterval(interval);
  }, [inView]);

  return (
    <div ref={ref} className="bg-[#0a0f0d] border border-emerald-400/10 overflow-hidden font-mono text-xs">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-emerald-400/10 bg-emerald-900/20">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 bg-red-400/40 rounded-full" />
          <div className="w-2.5 h-2.5 bg-yellow-400/40 rounded-full" />
          <div className="w-2.5 h-2.5 bg-emerald-400/40 rounded-full" />
        </div>
        <span className="text-[10px] text-emerald-400/40 uppercase tracking-wider ml-2">MCP Server</span>
      </div>
      <div className="p-4 space-y-1.5 min-h-[200px]">
        <AnimatePresence>
          {lines.slice(0, visibleLines).map((line, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, ease }}
              className={
                line.type === 'comment' ? 'text-emerald-400/30' :
                line.type === 'command' ? 'text-emerald-300' :
                line.type === 'result' ? 'text-emerald-400 font-bold' :
                'text-emerald-400/60'
              }
            >
              {line.text}
            </motion.div>
          ))}
        </AnimatePresence>
        {inView && visibleLines > 0 && visibleLines < lines.length && (
          <motion.span
            className="inline-block w-2 h-4 bg-emerald-400/60"
            animate={{ opacity: [1, 0, 1] }}
            transition={{ duration: 0.8, repeat: Infinity }}
          />
        )}
      </div>
    </div>
  );
}

/* MCP Chat Demo — shows how it looks in an AI client for non-developers */
function McpChatDemo() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-50px 0px' });
  const [visibleCount, setVisibleCount] = useState(0);

  const messages = [
    { role: 'user', text: 'How much did I spend on food this month?' },
    { role: 'system', text: 'Using KharchAI → get_spending_by_category' },
    { role: 'ai', text: 'You spent ₹8,340 on food this month across 23 transactions.\n\nTop merchants:\n• Swiggy — ₹3,200 (12 orders)\n• Zomato — ₹2,840 (8 orders)\n• BigBasket — ₹2,300 (3 orders)' },
    { role: 'user', text: 'That\'s too much on Swiggy. Show me all orders over ₹400' },
    { role: 'system', text: 'Using KharchAI → search_transactions' },
    { role: 'ai', text: 'Found 5 Swiggy orders over ₹400:\n\n• Mar 18 — ₹580 (Dinner)\n• Mar 14 — ₹520 (Lunch)\n• Mar 11 — ₹465 (Dinner)\n• Mar 7 — ₹430 (Dinner)\n• Mar 3 — ₹410 (Lunch)\n\nTotal: ₹2,405' },
  ];

  useEffect(() => {
    if (!inView) return;
    let count = 0;
    const interval = setInterval(() => {
      count++;
      setVisibleCount(count);
      if (count >= messages.length) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [inView]);

  return (
    <div ref={ref} className="bg-white/[0.04] backdrop-blur-[20px] border border-white/10 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-white/[0.03]">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center rounded-lg">
            <Bot className="w-3.5 h-3.5 text-white" />
          </div>
          <div>
            <span className="text-xs font-bold text-inverse-on-surface/80 block leading-tight">Your AI Client</span>
            <span className="text-[9px] font-mono text-inverse-on-surface/30">with KharchAI plugin</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 bg-emerald-400/10 border border-emerald-400/20">
          <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
          <span className="text-[8px] font-mono text-emerald-400/70 uppercase tracking-wider">KharchAI Connected</span>
        </div>
      </div>

      {/* Messages */}
      <div className="p-5 space-y-3 min-h-[320px]">
        <AnimatePresence>
          {messages.slice(0, visibleCount).map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 15, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35, ease }}
            >
              {msg.role === 'system' ? (
                <div className="flex items-center gap-2 py-1.5 px-3 mx-auto w-fit">
                  <motion.div
                    className="w-1 h-1 bg-emerald-400/50 rounded-full"
                    animate={{ scale: [1, 1.5, 1] }}
                    transition={{ duration: 1, repeat: 2 }}
                  />
                  <span className="text-[9px] font-mono text-emerald-400/40 italic">{msg.text}</span>
                  <motion.div
                    className="w-1 h-1 bg-emerald-400/50 rounded-full"
                    animate={{ scale: [1, 1.5, 1] }}
                    transition={{ duration: 1, repeat: 2, delay: 0.3 }}
                  />
                </div>
              ) : (
                <div className={
                  msg.role === 'user'
                    ? 'bg-white/10 px-4 py-3 max-w-[80%] rounded-lg'
                    : 'bg-indigo-500/[0.08] border border-indigo-400/10 px-4 py-3 ml-auto max-w-[88%] rounded-lg'
                }>
                  <p className={`text-[10px] font-mono mb-1.5 ${msg.role === 'user' ? 'text-inverse-on-surface/35' : 'text-indigo-400/50'}`}>
                    {msg.role === 'user' ? 'You' : 'AI Assistant'}
                  </p>
                  <p className="text-[13px] text-inverse-on-surface/85 leading-relaxed whitespace-pre-line">
                    {msg.text}
                  </p>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Typing indicator */}
        {inView && visibleCount > 0 && visibleCount < messages.length && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {messages[visibleCount]?.role === 'system' ? (
              <div className="flex items-center gap-2 py-1.5 px-3 mx-auto w-fit">
                <span className="text-[9px] font-mono text-emerald-400/30 italic">Connecting to KharchAI...</span>
              </div>
            ) : (
              <div className={
                messages[visibleCount]?.role === 'ai'
                  ? 'bg-indigo-500/[0.08] border border-indigo-400/10 px-4 py-3 ml-auto max-w-[88%] rounded-lg'
                  : 'bg-white/10 px-4 py-3 max-w-[80%] rounded-lg'
              }>
                <div className="flex gap-1.5 py-1">
                  {[0, 1, 2].map((d) => (
                    <motion.div
                      key={d}
                      className="w-1.5 h-1.5 bg-indigo-400/40 rounded-full"
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ duration: 1, repeat: Infinity, delay: d * 0.2 }}
                    />
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* MCP Section with tabbed view (Chat vs Terminal) */
function McpSection({ openLoginModal }) {
  const [activeView, setActiveView] = useState('chat');

  return (
    <section className="relative z-10 bg-gradient-to-b from-[#1a1f1c] to-inverse-surface py-20 md:py-28 overflow-hidden">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-start">
          <Reveal variants={slideFromLeft}>
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px w-12 bg-emerald-400" />
                <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-2">
                  <Globe className="w-3 h-3" />
                  Works With Any AI
                </span>
              </div>
              <h2 className="text-3xl md:text-4xl font-display font-medium italic text-inverse-on-surface leading-[1.1] mb-6">
                Your expenses, accessible from{' '}
                <span className="text-emerald-400 font-semibold italic">any AI client.</span>
              </h2>
              <p className="text-inverse-on-surface/50 text-sm leading-relaxed mb-8 max-w-md">
                Add KharchAI as a plugin or connector in your favourite AI app — Claude, ChatGPT, Cursor, or any tool that supports plugins. Ask about your expenses in plain English, right where you already work.
              </p>

              {/* Use cases */}
              <div className="space-y-4 mb-8">
                {[
                  { icon: MessageCircle, text: 'Ask your AI assistant about spending while planning a budget' },
                  { icon: Search, text: 'Search transactions from any AI chat without opening another app' },
                  { icon: LineChart, text: 'Get spending projections while reviewing finances in your AI tool' },
                ].map((item, i) => (
                  <motion.div
                    key={i}
                    className="flex items-start gap-3 text-sm text-inverse-on-surface/60"
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1, duration: 0.5, ease }}
                  >
                    <item.icon className="w-4 h-4 text-emerald-400/50 mt-0.5 shrink-0" />
                    <span>{item.text}</span>
                  </motion.div>
                ))}
              </div>

              {/* Tool count badge */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="px-3 py-1.5 bg-emerald-400/10 border border-emerald-400/20">
                  <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider font-bold">17 AI tools</span>
                </div>
                <span className="text-[10px] font-mono text-inverse-on-surface/30 uppercase tracking-wider">available as plugin</span>
              </div>
              <Link
                to="/mcp-setup"
                className="mt-6 inline-flex items-center gap-3 px-6 py-3 bg-emerald-400 text-emerald-950 text-[0.68rem] uppercase font-black tracking-[0.16em] hover:bg-emerald-300 transition-colors"
              >
                Setup guide for ChatGPT & Claude
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </Reveal>

          <Reveal variants={slideFromRight}>
            <div>
              {/* Tab switcher */}
              <div className="flex items-center gap-0 mb-0">
                <button
                  onClick={() => setActiveView('chat')}
                  className={`flex items-center gap-2 px-5 py-3 text-[10px] uppercase font-bold tracking-wider transition-all border border-white/10 border-b-0 ${
                    activeView === 'chat'
                      ? 'bg-white/[0.06] text-inverse-on-surface/90 border-b-transparent'
                      : 'bg-transparent text-inverse-on-surface/30 hover:text-inverse-on-surface/50'
                  }`}
                >
                  <MessageCircle className="w-3 h-3" />
                  In your AI chat
                </button>
                <button
                  onClick={() => setActiveView('terminal')}
                  className={`flex items-center gap-2 px-5 py-3 text-[10px] uppercase font-bold tracking-wider transition-all border border-white/10 border-b-0 ${
                    activeView === 'terminal'
                      ? 'bg-white/[0.06] text-inverse-on-surface/90 border-b-transparent'
                      : 'bg-transparent text-inverse-on-surface/30 hover:text-inverse-on-surface/50'
                  }`}
                >
                  <Terminal className="w-3 h-3" />
                  Developer view
                </button>
              </div>

              {/* Content */}
              <AnimatePresence mode="wait">
                {activeView === 'chat' ? (
                  <motion.div
                    key="chat"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease }}
                  >
                    <McpChatDemo />
                  </motion.div>
                ) : (
                  <motion.div
                    key="terminal"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease }}
                  >
                    <McpTerminal />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* Google SVG icon reusable */
function GoogleIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}


/* ════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ════════════════════════════════════════════════════════════════ */

export default function Landing() {
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginError, setLoginError] = useState('');

  const openLoginModal = () => setShowLoginModal(true);
  const closeLoginModal = () => { setShowLoginModal(false); setLoginError(''); };

  const handleGoogleLogin = async () => {
    setLoginError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
        scopes: 'https://www.googleapis.com/auth/gmail.readonly',
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    });
    if (error) setLoginError(error.message);
  };

  const { scrollYProgress } = useScroll();
  const heroParallax = useTransform(scrollYProgress, [0, 0.3], [0, -80]);
  const orbScale = useTransform(scrollYProgress, [0, 0.5], [1, 1.3]);

  // Navbar scroll effect
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <div className="min-h-screen bg-background-light text-text-main overflow-x-hidden relative">

      {/* ═══════════════════════ BACKGROUND ORBS ═══════════════════════ */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <motion.div
          className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] bg-emerald-200/20 blur-[120px]"
          style={{ scale: orbScale }}
        />
        <motion.div
          className="absolute top-[30%] right-[-10%] w-[600px] h-[600px] bg-emerald-300/10 blur-[150px]"
          animate={{ x: [0, 30, 0], y: [0, -20, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-[-5%] left-[20%] w-[400px] h-[400px] bg-emerald-100/15 blur-[100px]"
          animate={{ x: [0, -20, 0], y: [0, 30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      {/* ═══════════════════════ NAV ═══════════════════════ */}
      <motion.nav
        className={`w-full fixed top-0 z-50 transition-all duration-500 ${
          scrolled
            ? 'bg-white/60 backdrop-blur-[40px] shadow-[0_40px_100px_-20px_rgba(5,150,105,0.06)]'
            : 'bg-white/40 backdrop-blur-[40px]'
        }`}
        initial={{ y: -80 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease }}
      >
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <motion.div whileHover={{ scale: 1.05 }}>
              <KharchLogo size={36} className="text-emerald-900" />
            </motion.div>
            <div className="flex items-baseline gap-0.5">
              <span className="text-lg font-display font-semibold italic tracking-tight text-emerald-900">Kharch</span>
              <span className="text-lg font-display font-semibold italic tracking-tight text-emerald-700">AI</span>
            </div>
          </div>
          <motion.button
            onClick={openLoginModal}
            className="glass-button-glow flex items-center gap-2 px-5 py-2 text-white text-[10px] uppercase font-bold tracking-widest rounded-none hover:shadow-[0_0_30px_rgba(0,105,72,0.3)] transition-all"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
          >
            Get Started
            <ArrowRight className="w-3 h-3" />
          </motion.button>
        </div>
      </motion.nav>

      {/* ═══════════════════════ HERO ═══════════════════════ */}
      <section className="relative pt-16 overflow-hidden">
        <FloatingParticles />
        <motion.div
          className="relative max-w-6xl mx-auto px-6 py-24 md:py-32 lg:py-40 z-10"
          style={{ y: heroParallax }}
        >
          <div className="max-w-3xl">
            {/* AI Badge */}
            <motion.div
              className="flex items-center gap-3 mb-8"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <motion.div
                className="h-px bg-emerald-700"
                initial={{ width: 0 }}
                animate={{ width: 48 }}
                transition={{ duration: 0.8, delay: 0.3 }}
              />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-700 font-bold flex items-center gap-2">
                <Sparkles className="w-3 h-3" />
                AI-Powered Personal Finance
              </span>
            </motion.div>

            {/* Main Headline */}
            <motion.h1
              className="text-[3.5rem] md:text-[4rem] lg:text-[4.5rem] font-display font-medium italic text-emerald-900 leading-[1.08] mb-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.4 }}
            >
              {'Stop guessing. '.split(' ').map((word, i) => (
                <motion.span
                  key={i}
                  className="inline-block mr-[0.3em]"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.06, ease }}
                >
                  {word}
                </motion.span>
              ))}
              <br />
              {'Start '.split(' ').map((word, i) => (
                <motion.span
                  key={`b-${i}`}
                  className="inline-block mr-[0.3em]"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.8 + i * 0.06, ease }}
                >
                  {word}
                </motion.span>
              ))}
              <motion.span
                className="text-emerald-700 font-semibold italic inline-block mr-[0.3em]"
                initial={{ opacity: 0, y: 30, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.9, ease }}
              >
                asking.
              </motion.span>
            </motion.h1>

            <motion.p
              className="text-lg md:text-xl text-text-muted leading-relaxed max-w-xl mb-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.2 }}
            >
              KharchAI reads your bank emails, categorizes every transaction, and gives you an AI assistant that <em>actually does things</em> — not just charts.
            </motion.p>

            <div className="mb-10" />

            {/* CTA */}
            <motion.div
              className="flex flex-col sm:flex-row items-start gap-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.6 }}
            >
              <motion.button
                onClick={openLoginModal}
                className="glass-button-glow group flex items-center gap-3 px-8 py-4 text-white text-xs uppercase font-bold tracking-widest rounded-none hover:shadow-[0_0_40px_rgba(0,105,72,0.35)] transition-all relative overflow-hidden"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
              >
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12"
                  animate={{ x: ['-200%', '200%'] }}
                  transition={{ duration: 3, repeat: Infinity, repeatDelay: 2 }}
                />
                <GoogleIcon className="w-5 h-5 relative z-10" />
                <span className="relative z-10">Start with Gmail</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1 relative z-10" />
              </motion.button>
              <p className="text-[10px] font-mono text-text-muted uppercase tracking-wider self-center">
                5 min setup · Your first expense summary is on us
              </p>
            </motion.div>

            <motion.div
              className="mt-5 max-w-xl border border-amber-300/40 bg-amber-50/80 backdrop-blur-sm px-4 py-3 text-xs text-amber-900 leading-relaxed"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.75 }}
            >
              <span className="font-bold">Important during Google sign-in:</span>{' '}
              tick the Gmail permission checkbox that says{' '}
              <span className="font-semibold">"View your email messages and settings"</span>.
              KharchAI needs this read-only access to find transaction emails and build your expense summary.
            </motion.div>
          </div>

          {/* Stats strip */}
          <motion.div
            className="mt-16 pt-8 grid grid-cols-3 gap-8 max-w-lg"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.9 }}
          >
            <div className="refractive-divider col-span-3 mb-0" />
            <div>
              <p className="text-2xl md:text-3xl font-display font-medium text-emerald-900">
                <AnimatedNumber target={30} suffix="+" />
              </p>
              <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted mt-1">Banks Supported</p>
            </div>
            <div>
              <p className="text-2xl md:text-3xl font-display font-medium text-emerald-900">
                <AnimatedNumber target={15} suffix="" />
              </p>
              <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted mt-1">AI Tools Built-in</p>
            </div>
            <div>
              <p className="text-2xl md:text-3xl font-display font-medium text-emerald-700">
                <AnimatedNumber target={0} />
              </p>
              <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted mt-1">Manual Entry</p>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* ═══════════════════════ "SEE WHAT AI SEES" — SOCIAL PROOF STRIP ═══════════════════════ */}
      <section className="relative z-10 py-6 bg-emerald-900">
        <div className="max-w-6xl mx-auto px-6">
          <motion.div
            className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerContainer}
          >
            {[
              'Auto-pulls from Gmail',
              'AI categorizes everything',
              'Weekly AI spending reports',
              'Built-in AI assistant',
              'MCP server for any AI client',
            ].map((item) => (
              <motion.div key={item} variants={staggerItem} className="flex items-center gap-2">
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-[10px] font-mono uppercase tracking-wider text-white/70">{item}</span>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════ HOW IT WORKS ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-inverse-surface to-[#252829] text-inverse-on-surface py-20 md:py-28 overflow-hidden">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-12 bg-emerald-700" />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-400 font-bold">How It Works</span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <h2 className="text-3xl md:text-4xl font-display font-medium italic mb-16">
              Three steps. <span className="text-emerald-400 font-semibold italic">Zero effort.</span>
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-0">
            {[
              { step: '01', title: 'Connect Gmail', desc: 'Sign in with Google. We request read-only access to transaction emails — your personal emails are never touched.', icon: Mail },
              { step: '02', title: 'AI Does Everything', desc: 'KharchAI scans your inbox, extracts amounts, merchants, and payment methods from 30+ banks, then auto-categorizes every transaction.', icon: Cpu },
              { step: '03', title: 'Talk to Your Money', desc: 'Ask questions, add transactions, get projections, read weekly reports — all through a conversational AI that actually takes action.', icon: MessageCircle },
            ].map((item, i) => (
              <Reveal key={item.step} variants={scaleIn} custom={i + 1}>
                <motion.div
                  className="relative p-8 border border-white/10 group hover:bg-white/5 transition-all duration-500 rounded-none h-full"
                  whileHover={{ y: -4, transition: { duration: 0.3 } }}
                >
                  <div className="flex items-center justify-between mb-6">
                    <motion.span
                      className="text-5xl font-display font-medium italic text-emerald-400/20 group-hover:text-emerald-400/40 transition-colors"
                      whileHover={{ scale: 1.1 }}
                    >
                      {item.step}
                    </motion.span>
                    <item.icon className="w-5 h-5 text-emerald-400/40 group-hover:text-emerald-400/70 transition-colors" />
                  </div>
                  <h3 className="text-lg font-display font-medium italic mb-3">{item.title}</h3>
                  <p className="text-sm text-inverse-on-surface/60 leading-relaxed">{item.desc}</p>
                  {i < 2 && (
                    <ChevronRight className="hidden md:block absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-6 h-6 text-emerald-400/40 z-10" />
                  )}
                </motion.div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════ AI ASSISTANT — THE MAIN EVENT ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-[#252829] to-[#1a1f1c] py-24 md:py-36 overflow-hidden">
        {/* Grid pattern overlay */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: `repeating-linear-gradient(0deg, rgba(5,150,105,0.4) 0px, rgba(5,150,105,0.4) 1px, transparent 1px, transparent 30px),
                            repeating-linear-gradient(90deg, rgba(5,150,105,0.4) 0px, rgba(5,150,105,0.4) 1px, transparent 1px, transparent 30px)`,
        }} />

        <div className="relative max-w-6xl mx-auto px-6">
          {/* Section header */}
          <Reveal>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-12 bg-emerald-400" />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-400 font-bold">
                The AI Assistant
              </span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <h2 className="text-3xl md:text-5xl font-display font-medium italic text-inverse-on-surface leading-[1.1] max-w-4xl mb-6">
              Don't just <em>look</em> at your expenses.{' '}
              <span className="text-emerald-400 font-semibold italic">Talk to them.</span>
            </h2>
          </Reveal>
          <Reveal custom={2}>
            <p className="text-inverse-on-surface/50 text-sm leading-relaxed mb-16 max-w-xl">
              KharchAI has a built-in AI assistant that doesn't just answer questions — it takes real action. Add transactions, delete duplicates, recategorize expenses, get weekly summaries, trigger syncs. In English or Hindi. Just say it.
            </p>
          </Reveal>

          {/* AI Capability pills */}
          <Reveal custom={3}>
            <motion.div
              className="flex flex-wrap gap-3 mb-16"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={staggerContainer}
            >
              {AI_CAPABILITIES.map((cap) => (
                <motion.div
                  key={cap.label}
                  variants={staggerItem}
                  className="group relative"
                >
                  <motion.div
                    className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 hover:border-emerald-400/30 hover:bg-emerald-400/5 transition-all cursor-default"
                    whileHover={{ y: -2 }}
                  >
                    <cap.icon className={`w-3.5 h-3.5 ${cap.color === 'red' ? 'text-red-400/60' : 'text-emerald-400/60'}`} />
                    <span className="text-[10px] uppercase tracking-wider font-bold text-inverse-on-surface/70">{cap.label}</span>
                  </motion.div>
                  {/* Tooltip */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-emerald-950 border border-emerald-400/20 text-[10px] font-mono text-emerald-400/80 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20">
                    {cap.example}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 bg-emerald-950 border-r border-b border-emerald-400/20 rotate-45 -mt-1" />
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </Reveal>

          {/* Two-column: comparison + chat demo */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-start">

            {/* Left: Comparison table */}
            <Reveal variants={slideFromLeft}>
              <div>
                <p className="text-[0.6875rem] uppercase tracking-wider text-inverse-on-surface/40 font-bold mb-6">Other apps vs KharchAI</p>
                <div className="space-y-0">
                  {[
                    { others: 'Tap through 5 screens to find a number', us: '"How much did I spend on food?"' },
                    { others: 'Export CSV, open Excel, make a pivot table', us: '"Compare this month vs last month"' },
                    { others: 'Manually tag every transaction', us: '"Move all Swiggy orders to Dining"' },
                    { others: 'Open a form, fill 6 fields, click save', us: '"Add ₹500 for groceries at BigBasket"' },
                    { others: 'Search, find, click delete, confirm', us: '"Delete that duplicate Uber charge"' },
                  ].map((row, i) => (
                    <Reveal key={i} variants={fadeIn} custom={i}>
                      <div className="grid grid-cols-2 gap-4 text-xs py-3 border-b border-white/5">
                        <div className="flex items-start gap-2 text-inverse-on-surface/25">
                          <span className="text-red-400/50 mt-0.5 shrink-0">✕</span>
                          <span>{row.others}</span>
                        </div>
                        <div className="flex items-start gap-2 text-inverse-on-surface/90">
                          <span className="text-emerald-400 mt-0.5 shrink-0">✓</span>
                          <span className="italic">{row.us}</span>
                        </div>
                      </div>
                    </Reveal>
                  ))}
                </div>

                {/* AI summary callout */}
                <motion.div
                  className="mt-8 p-4 border border-emerald-400/20 bg-emerald-400/5"
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.5 }}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-emerald-400/10 flex items-center justify-center shrink-0 mt-0.5">
                      <BarChart3 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1">See where your money goes</p>
                      <p className="text-[11px] text-inverse-on-surface/50 leading-relaxed">
                        Sign up and get your first AI-generated expense summary instantly — key spending drivers, trends, and personalized recommendations to cut costs.
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </Reveal>

            {/* Right: Chat demo */}
            <Reveal variants={slideFromRight}>
              <ChatDemo />
            </Reveal>
          </div>

          {/* Bottom CTA */}
          <Reveal className="mt-16 text-center lg:text-left">
            <motion.button
              onClick={openLoginModal}
              className="glass-button-glow group inline-flex items-center gap-3 px-8 py-4 text-white text-xs uppercase font-bold tracking-widest rounded-none hover:shadow-[0_0_40px_rgba(0,105,72,0.35)] transition-all"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              Try the AI Assistant
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </motion.button>
            <p className="mt-3 text-[10px] font-mono text-inverse-on-surface/30 uppercase tracking-wider">
              Available immediately after sign-up
            </p>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════════════ MCP / PLUGIN — WORKS WITH ANY AI ═══════════════════════ */}
      <McpSection openLoginModal={openLoginModal} />

      {/* ═══════════════════════ CORE FEATURES ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-surface to-background-light py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-12 bg-emerald-700" />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-700 font-bold">Core Features</span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <h2 className="text-3xl md:text-4xl font-display font-medium italic text-emerald-900 mb-4">
              Everything you need. <span className="text-emerald-700 font-semibold italic">Nothing you don't.</span>
            </h2>
            <p className="text-text-muted text-sm max-w-xl mb-16">Automated expense tracking with intelligence built into every layer.</p>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} variants={scaleIn} custom={i}>
                <motion.div
                  className="glass-panel refractive-edge p-8 md:p-10 group hover:bg-white/60 transition-all duration-500 rounded-none h-full"
                  whileHover={{ y: -6, transition: { duration: 0.3 } }}
                >
                  <motion.div
                    className="w-12 h-12 bg-emerald-900 flex items-center justify-center mb-6 group-hover:bg-emerald-700 transition-colors duration-500 rounded-none"
                    whileHover={{ rotate: [0, -5, 5, 0], transition: { duration: 0.5 } }}
                  >
                    <f.icon className="w-5 h-5 text-white" />
                  </motion.div>
                  <h3 className="text-[0.6875rem] uppercase tracking-wider font-bold text-emerald-700 mb-3">{f.title}</h3>
                  <p className="text-lg font-display font-medium italic text-emerald-900 leading-snug mb-4">{f.tagline}</p>
                  <p className="text-sm text-text-muted leading-relaxed">{f.description}</p>
                </motion.div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════ DASHBOARD + INTELLIGENCE PREVIEW ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-background-light to-surface py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-12 bg-emerald-700" />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-700 font-bold">What You Get</span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <h2 className="text-3xl md:text-4xl font-display font-medium italic text-emerald-900 mb-16">
              A complete financial picture.{' '}
              <span className="text-emerald-700 font-semibold italic">Updated automatically.</span>
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: PieChart, title: 'Spending Dashboard', desc: 'Category breakdowns, daily trends, spending outliers, and KPI cards — updated in real-time as transactions sync.' },
              { icon: LineChart, title: 'AI Projections', desc: '7, 15, and 30-day spending forecasts powered by AI. Know what you\'ll spend before you spend it.' },
              { icon: Brain, title: 'Intelligence Reports', desc: 'Weekly AI-generated analysis with key spending drivers, trend detection, and personalized cost-cutting advice.' },
              { icon: Search, title: 'Smart Ledger', desc: 'Full transaction history with search, category filters, payment method filters, date ranges, and inline editing.' },
              { icon: Globe, title: 'Works Everywhere', desc: 'Responsive design that works on phone, tablet, and desktop. Your finances, wherever you are.' },
              { icon: Shield, title: 'Privacy First', desc: 'Read-only Gmail access. We only scan transaction emails. Personal emails are never accessed or stored.' },
            ].map((f, i) => (
              <Reveal key={f.title} variants={fadeUp} custom={i}>
                <motion.div
                  className="glass-panel refractive-edge p-6 hover:bg-white/60 transition-all duration-500 group rounded-none h-full"
                  whileHover={{ y: -4, transition: { duration: 0.3 } }}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <f.icon className="w-4 h-4 text-emerald-700" />
                    <h4 className="text-[0.6875rem] uppercase tracking-wider font-bold text-emerald-900">{f.title}</h4>
                  </div>
                  <p className="text-sm text-text-muted leading-relaxed">{f.desc}</p>
                </motion.div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════ BANKS TICKER ═══════════════════════ */}
      <section className="relative z-10 py-16">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal>
            <div className="text-center mb-10">
              <span className="text-[0.6875rem] uppercase tracking-wider text-text-muted font-bold">Works With</span>
            </div>
          </Reveal>
          <Reveal custom={1}><BankTicker /></Reveal>
          <Reveal custom={2}>
            <p className="text-center mt-6">
              <span className="text-xs font-mono uppercase tracking-wider text-emerald-700 font-bold">+ Every bank that sends email alerts</span>
            </p>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════════════ TESTIMONIAL ═══════════════════════ */}
      <section className="relative z-10 py-20 md:py-28">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <Reveal variants={scaleIn}>
            <motion.div
              className="glass-panel refractive-edge p-12 md:p-16 rounded-none relative overflow-hidden"
              whileHover={{ scale: 1.01, transition: { duration: 0.4 } }}
            >
              <motion.div
                className="absolute -top-20 -right-20 w-40 h-40 bg-emerald-400/10 blur-[60px] pointer-events-none"
                animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0.8, 0.5] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              />
              <div className="text-6xl font-display italic text-emerald-700/20 mb-6">"</div>
              <blockquote className="text-2xl md:text-3xl font-display font-medium italic text-emerald-900 leading-snug mb-8 relative z-10">
                I told it to show me all my subscriptions. It found 6 I'd forgotten about. <span className="text-emerald-700 font-semibold italic">That one conversation saved me ₹3,200 a month.</span>
              </blockquote>
              <p className="text-[0.6875rem] uppercase tracking-wider text-text-muted font-bold relative z-10">
                — What it feels like to have an AI that does things
              </p>
            </motion.div>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════════════ FINAL CTA ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-inverse-surface to-emerald-900 py-24 md:py-36 overflow-hidden">
        {/* Animated orbs */}
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-600/10 blur-[150px] pointer-events-none"
          animate={{ scale: [1, 1.2, 1], opacity: [0.8, 1, 0.8] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute top-1/4 left-1/4 w-[300px] h-[300px] bg-emerald-400/5 blur-[100px] pointer-events-none"
          animate={{ x: [0, 50, 0], y: [0, -30, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />

        <div className="relative max-w-3xl mx-auto px-6 text-center">
          <Reveal>
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-display font-medium italic text-inverse-on-surface leading-tight mb-6">
              Your salary deserves better than{' '}
              <span className="text-emerald-400 font-semibold italic">"I don't know where it went."</span>
            </h2>
          </Reveal>
          <Reveal custom={1}>
            <p className="text-inverse-on-surface/50 text-sm mb-4 max-w-md mx-auto">
              Connect your Gmail. See exactly where your money goes — your first AI expense summary is on us. Takes 5 minutes.
            </p>
          </Reveal>
          <Reveal custom={1.5}>
            <div className="flex flex-wrap items-center justify-center gap-3 mb-10">
              <div className="flex items-center gap-1.5 px-3 py-1.5 border border-emerald-400/20">
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-[10px] font-mono text-emerald-400/70 uppercase">First summary on us</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 border border-emerald-400/20">
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-[10px] font-mono text-emerald-400/70 uppercase">5 min setup</span>
              </div>
            </div>
          </Reveal>
          <Reveal custom={2}>
            <motion.button
              onClick={openLoginModal}
              className="glass-button-glow group inline-flex items-center gap-3 px-10 py-5 text-white text-xs uppercase font-bold tracking-widest rounded-none hover:shadow-[0_0_50px_rgba(0,105,72,0.4)] transition-all relative overflow-hidden"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12"
                animate={{ x: ['-200%', '200%'] }}
                transition={{ duration: 3, repeat: Infinity, repeatDelay: 2 }}
              />
              <GoogleIcon className="w-5 h-5 relative z-10" />
              <span className="relative z-10">Get Your First Summary</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1 relative z-10" />
            </motion.button>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════════════ FOOTER ═══════════════════════ */}
      <footer className="relative z-10 glass-panel py-8">
        <div className="refractive-divider mb-0" />
        <div className="max-w-6xl mx-auto px-6 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <KharchLogo size={24} className="text-emerald-900" />
            <span className="text-sm font-display font-semibold italic tracking-tight text-emerald-900">
              Kharch<span className="text-emerald-700">AI</span>
            </span>
            <span className="text-[10px] font-mono text-text-muted ml-2">— Know where it went.</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="/privacy-policy" className="text-[10px] font-mono text-text-muted uppercase tracking-wider hover:text-emerald-800 transition-colors">
              Privacy Policy
            </a>
            <a href="/terms-of-service" className="text-[10px] font-mono text-text-muted uppercase tracking-wider hover:text-emerald-800 transition-colors">
              Terms of Service
            </a>
            <p className="text-[10px] font-mono text-text-muted uppercase tracking-wider">
              © {new Date().getFullYear()} KharchAI. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* ═══════════════════════ LOGIN MODAL ═══════════════════════ */}
      <AnimatePresence>
        {showLoginModal && (
          <motion.div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <motion.div
              className="absolute inset-0 bg-black/70 backdrop-blur-md"
              onClick={closeLoginModal}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              className="relative w-full max-w-sm bg-emerald-950 border border-emerald-400/20 shadow-[0_0_80px_rgba(5,150,105,0.2),0_40px_100px_-20px_rgba(0,0,0,0.5)] p-10 rounded-none z-10 overflow-hidden"
              initial={{ opacity: 0, scale: 0.88, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.4, ease }}
            >
              <motion.div
                className="absolute -top-16 -right-16 w-48 h-48 bg-emerald-500/15 blur-[80px] pointer-events-none"
                animate={{ scale: [1, 1.3, 1], opacity: [0.4, 0.7, 0.4] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.div
                className="absolute -bottom-12 -left-12 w-36 h-36 bg-emerald-400/10 blur-[60px] pointer-events-none"
                animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
              />

              <button
                onClick={closeLoginModal}
                className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center text-emerald-400/40 hover:text-emerald-300 transition-colors z-10"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-center mb-8 relative z-10">
                <div className="flex items-center justify-center gap-2.5 mb-3">
                  <KharchLogo size={40} className="text-emerald-400" />
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-2xl font-display font-semibold italic tracking-tight text-white">Kharch</span>
                    <span className="text-2xl font-display font-semibold italic tracking-tight text-emerald-400">AI</span>
                  </div>
                </div>
                <p className="text-emerald-400/50 text-[0.6875rem] uppercase tracking-[0.15em] font-mono">Know where it went</p>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-emerald-400/20 to-transparent mb-8" />

              <h2 className="text-lg font-display font-medium text-white mb-2 flex items-center gap-2 relative z-10">
                <span className="w-2 h-2 bg-emerald-400 inline-block rounded-none" />
                Welcome
              </h2>
              <p className="text-[0.6875rem] font-mono uppercase tracking-[0.05em] text-emerald-300/40 mb-6 relative z-10">
                Connect your Google account to get started
              </p>

              <div className="mb-6 px-3 py-2.5 bg-emerald-400/5 border border-emerald-400/15 relative z-10">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" />
                  <p className="text-[10px] text-emerald-400/70">Your first AI expense summary is on us</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                className="relative z-10 w-full bg-white hover:bg-gray-50 flex items-center justify-center gap-3 text-emerald-950 py-4 px-4 text-[0.6875rem] uppercase font-bold tracking-[0.1em] transition-all rounded-none shadow-[0_4px_20px_rgba(255,255,255,0.1)] hover:shadow-[0_4px_30px_rgba(255,255,255,0.2)]"
              >
                <GoogleIcon className="w-4 h-4" />
                Continue with Google
              </button>

              {loginError && (
                <div className="mt-6 px-4 py-3 bg-red-500/10 border border-red-400/20 rounded-none relative z-10">
                  <p className="text-[0.6875rem] text-red-400 font-mono uppercase tracking-wide text-center">{loginError}</p>
                </div>
              )}

              <p className="text-center mt-8 text-[9px] text-emerald-400/30 font-mono uppercase tracking-widest relative z-10">
                System Status: <span className="text-emerald-400 font-bold">Online</span>
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
