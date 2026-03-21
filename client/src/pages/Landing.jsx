
import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useScroll, useTransform, useMotionValue, useSpring, AnimatePresence } from 'motion/react';
import { Mail, Brain, BarChart3, ArrowRight, Zap, Eye, ChevronRight, Smartphone, Lock, TrendingDown, MessageCircle, Sparkles, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import KharchLogo from '../components/KharchLogo';

/* ════════════════════════════════════════════════════════════════
   DATA
   ════════════════════════════════════════════════════════════════ */

const FEATURES = [
  {
    icon: Mail,
    title: 'Auto-Pull',
    tagline: 'Every UPI, card swipe, and net banking transaction — pulled from your inbox automatically.',
    description: 'Connect your Gmail once. KharchAI continuously scans for transaction emails from 30+ Indian banks, UPI apps, and wallets. No manual entry, ever.',
  },
  {
    icon: Brain,
    title: 'AI Categorization',
    tagline: 'Swiggy goes to Dining. Jio goes to Bills. You go to sleep.',
    description: 'Every transaction is intelligently categorized by AI — distinguishing real payments from alerts, reminders, and promotions. Accurate, instant, automatic.',
  },
  {
    icon: BarChart3,
    title: 'Weekly Insights',
    tagline: 'Weekly AI briefings that tell you what changed, what\'s growing, and what to cut.',
    description: 'AI-generated executive summaries, key driver analysis, actionable recommendations, and expense projections — delivered every week.',
  },
];

const SECONDARY_FEATURES = [
  { icon: Zap, title: 'Zero Setup', desc: 'Sign in with Google. That\'s it. No bank logins, no CSV uploads, no linking accounts.' },
  { icon: MessageCircle, title: 'AI Assistant', desc: 'Just talk to it. Ask your AI assistant to explain your spending, compare weeks, or find specific transactions — no clicking needed.' },
  { icon: Eye, title: 'Full Visibility', desc: 'Filter by category, payment method, bank, amount range, or date. Search any merchant instantly.' },
  { icon: Smartphone, title: 'Works Everywhere', desc: 'Responsive design that works on your phone, tablet, and desktop. Your finances, anywhere.' },
  { icon: Lock, title: 'Privacy First', desc: 'We only read transaction emails. Your personal emails are never accessed, stored, or analyzed.' },
  { icon: TrendingDown, title: 'Expense Projections', desc: 'AI-powered spending forecasts for 7, 15, and 30-day windows so you can plan ahead.' },
];

const BANKS = [
  'HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Kotak', 'PNB',
  'Google Pay', 'PhonePe', 'Paytm', 'CRED', 'Amazon Pay', 'Razorpay',
];

const CHAT_MESSAGES = [
  { role: 'user', text: 'Where did most of my money go this week?' },
  { role: 'ai', text: 'Your top 3 this week:\n1. Dining — ₹3,200 (↑40%)\n2. Bills — ₹2,367\n3. Transport — ₹1,850' },
  { role: 'user', text: 'Add ₹1,900 for rent to Pooja, paid via UPI' },
  { role: 'ai', text: '✓ Added: ₹1,900 to Pooja under Rent & Housing\nPayment method: UPI · Date: Today' },
  { role: 'user', text: 'Delete that duplicate Uber charge from yesterday' },
  { role: 'ai', text: 'Found 2 Uber charges from yesterday (₹342 each).\n✓ Deleted the duplicate. Remaining: 1 charge of ₹342.' },
];

/* ════════════════════════════════════════════════════════════════
   ANIMATION HELPERS
   ════════════════════════════════════════════════════════════════ */

const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: [0.25, 0.4, 0, 1], delay: i * 0.1 },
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
    opacity: 1,
    scale: 1,
    transition: { duration: 0.6, ease: [0.25, 0.4, 0, 1], delay: i * 0.12 },
  }),
};

const slideFromLeft = {
  hidden: { opacity: 0, x: -60 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.7, ease: [0.25, 0.4, 0, 1] } },
};

const slideFromRight = {
  hidden: { opacity: 0, x: 60 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.7, ease: [0.25, 0.4, 0, 1] } },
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

/* Typing text effect */
function TypingText({ text, delay = 0, speed = 30 }) {
  const [displayed, setDisplayed] = useState('');
  const [started, setStarted] = useState(false);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView) return;
    const timer = setTimeout(() => setStarted(true), delay);
    return () => clearTimeout(timer);
  }, [inView, delay]);

  useEffect(() => {
    if (!started) return;
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) clearInterval(interval);
    }, speed);
    return () => clearInterval(interval);
  }, [started, text, speed]);

  return (
    <span ref={ref}>
      {displayed}
      {started && displayed.length < text.length && (
        <span className="inline-block w-[2px] h-[1em] bg-emerald-400 ml-0.5 animate-pulse align-middle" />
      )}
    </span>
  );
}

/* Floating particles for hero */
function FloatingParticles() {
  const particles = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 3 + 1,
    duration: Math.random() * 8 + 6,
    delay: Math.random() * 4,
  }));

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute bg-emerald-400/20"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
          }}
          animate={{
            y: [0, -40, 0],
            opacity: [0, 0.6, 0],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            delay: p.delay,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}

/* Horizontal ticker / marquee */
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
          <span
            key={`${name}-${i}`}
            className="text-xs font-mono uppercase tracking-wider text-text-muted/50 hover:text-emerald-900 transition-colors cursor-default shrink-0"
          >
            {name}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

/* Animated chat demo */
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
    }, 800);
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
            <span className="text-xs uppercase tracking-widest font-bold text-inverse-on-surface/80 block leading-tight">AI Assistant</span>
            <span className="text-[9px] font-mono text-emerald-400/60">Always online</span>
          </div>
        </div>
        <div className="flex gap-1.5">
          <motion.div
            className="w-2 h-2 bg-emerald-400 rounded-none"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </div>
      </div>

      {/* Chat messages */}
      <div className="p-5 space-y-4 min-h-[380px]">
        <AnimatePresence>
          {CHAT_MESSAGES.slice(0, visibleCount).map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.25, 0.4, 0, 1] }}
              className={
                msg.role === 'user'
                  ? 'bg-white/10 px-4 py-3 max-w-[75%] rounded-none'
                  : 'bg-emerald-700/[0.15] border border-emerald-400/15 px-4 py-3 ml-auto max-w-[85%] rounded-none'
              }
            >
              <p className={`text-[10px] font-mono mb-1 ${msg.role === 'user' ? 'text-inverse-on-surface/40' : 'text-emerald-400/50'}`}>
                {msg.role === 'user' ? 'You' : 'KharchAI'}
              </p>
              <p className="text-sm text-inverse-on-surface/90 leading-relaxed whitespace-pre-line">
                {msg.text}
              </p>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Typing indicator while messages are still appearing */}
        {inView && visibleCount > 0 && visibleCount < CHAT_MESSAGES.length && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={
              CHAT_MESSAGES[visibleCount]?.role === 'ai'
                ? 'bg-emerald-700/[0.15] border border-emerald-400/15 px-4 py-3 ml-auto max-w-[85%] rounded-none'
                : 'bg-white/10 px-4 py-3 max-w-[75%] rounded-none'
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
            <span className="text-sm text-inverse-on-surface/25 flex-1 italic">Ask or tell it to do anything...</span>
            <ArrowRight className="w-4 h-4 text-emerald-400/40" />
          </motion.div>
        )}
      </div>
    </div>
  );
}


/* ════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ════════════════════════════════════════════════════════════════ */

export default function Landing() {
  // Force scroll to top on initial mount (fixes browser scroll restoration on reload)
  useEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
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
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });
    if (error) {
      setLoginError(error.message);
    }
  };

  const { scrollYProgress } = useScroll();
  const heroParallax = useTransform(scrollYProgress, [0, 0.3], [0, -80]);
  const orbScale = useTransform(scrollYProgress, [0, 0.5], [1, 1.3]);

  return (
    <div className="min-h-screen bg-background-light text-text-main overflow-x-hidden relative">

      {/* ═══════════════════════ BACKGROUND ORBS (parallax) ═══════════════════════ */}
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
        className="w-full fixed top-0 z-50 bg-white/40 backdrop-blur-[40px] shadow-[0_40px_100px_-20px_rgba(5,150,105,0.06)]"
        initial={{ y: -80 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: [0.25, 0.4, 0, 1] }}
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
            {/* Eyebrow */}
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
                AI-Powered Expense Intelligence
              </span>
            </motion.div>

            {/* Main Headline — word-by-word reveal */}
            <motion.h1
              className="text-[3.5rem] md:text-[4rem] lg:text-[4.5rem] font-display font-medium italic text-emerald-900 leading-[1.1] mb-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.4 }}
            >
              {'Your bank emails you every transaction. '.split(' ').map((word, i) => (
                <motion.span
                  key={i}
                  className="inline-block mr-[0.3em]"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.06, ease: [0.25, 0.4, 0, 1] }}
                >
                  {word}
                </motion.span>
              ))}
              <motion.span
                className="text-emerald-700 font-semibold italic inline-block mr-[0.3em]"
                initial={{ opacity: 0, y: 30, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.6, delay: 1.1, ease: [0.25, 0.4, 0, 1] }}
              >
                KharchAI
              </motion.span>
              {' '}
              {'reads them all.'.split(' ').map((word, i) => (
                <motion.span
                  key={`b-${i}`}
                  className="inline-block mr-[0.3em]"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 1.2 + i * 0.06, ease: [0.25, 0.4, 0, 1] }}
                >
                  {word}
                </motion.span>
              ))}
            </motion.h1>

            <motion.p
              className="text-lg md:text-xl text-text-muted leading-relaxed max-w-xl mb-10"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.5 }}
            >
              Connect your Gmail — get your complete financial picture in about 5 minutes. No spreadsheets. No manual entry. Just clarity.
            </motion.p>

            {/* CTA Group */}
            <motion.div
              className="flex flex-col sm:flex-row items-start gap-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.7 }}
            >
              <motion.button
                onClick={openLoginModal}
                className="glass-button-glow group flex items-center gap-3 px-8 py-4 text-white text-xs uppercase font-bold tracking-widest rounded-none hover:shadow-[0_0_40px_rgba(0,105,72,0.35)] transition-all relative overflow-hidden"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
              >
                {/* Shimmer sweep */}
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12"
                  animate={{ x: ['-200%', '200%'] }}
                  transition={{ duration: 3, repeat: Infinity, repeatDelay: 2 }}
                />
                <svg viewBox="0 0 24 24" className="w-5 h-5 relative z-10" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                <span className="relative z-10">Sign Up Free with Gmail</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1 relative z-10" />
              </motion.button>
              <p className="text-[10px] font-mono text-text-muted uppercase tracking-wider self-center">
                No credit card · Start tracking in minutes
              </p>
            </motion.div>
          </div>

          {/* Stats strip — animated counters */}
          <motion.div
            className="mt-16 pt-8 grid grid-cols-3 gap-8 max-w-lg"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 2 }}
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
                ~<AnimatedNumber target={5} />min
              </p>
              <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted mt-1">Setup Time</p>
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

      {/* ═══════════════════════ HOW IT WORKS ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-inverse-surface to-[#252829] text-inverse-on-surface py-20 md:py-28 overflow-hidden">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-12 bg-emerald-700" />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-400 font-bold">
                How It Works
              </span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <h2 className="text-3xl md:text-4xl font-display font-medium italic mb-16">
              Three steps. <span className="text-emerald-400 font-semibold italic">Zero effort.</span>
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-0">
            {[
              { step: '01', title: 'Connect Gmail', desc: 'Sign in with Google. We request read-only access to your email — nothing else.' },
              { step: '02', title: 'AI Scans & Sorts', desc: 'KharchAI identifies transaction emails, extracts amounts, merchants, and payment methods, then auto-categorizes everything.' },
              { step: '03', title: 'You Get Clarity', desc: 'Dashboard, ledger, charts, filters, weekly AI insights, and spending projections — all automatic.' },
            ].map((item, i) => (
              <Reveal key={item.step} variants={scaleIn} custom={i + 1}>
                <div className="relative p-8 border border-white/10 group hover:bg-white/5 transition-all duration-500 rounded-none h-full">
                  <motion.span
                    className="text-6xl font-display font-medium italic text-emerald-400/20 group-hover:text-emerald-400/40 transition-colors block"
                    whileHover={{ scale: 1.1 }}
                  >
                    {item.step}
                  </motion.span>
                  <h3 className="text-lg font-display font-medium italic mt-4 mb-3">{item.title}</h3>
                  <p className="text-sm text-inverse-on-surface/60 leading-relaxed">{item.desc}</p>
                  {i < 2 && (
                    <ChevronRight className="hidden md:block absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-6 h-6 text-emerald-400/40 z-10" />
                  )}
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════ AI ASSISTANT — THE DIFFERENTIATOR ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-[#252829] to-inverse-surface py-24 md:py-36 overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: `repeating-linear-gradient(0deg, rgba(5,150,105,0.4) 0px, rgba(5,150,105,0.4) 1px, transparent 1px, transparent 30px),
                            repeating-linear-gradient(90deg, rgba(5,150,105,0.4) 0px, rgba(5,150,105,0.4) 1px, transparent 1px, transparent 30px)`,
        }} />

        {/* Section headline */}
        <div className="relative max-w-6xl mx-auto px-6 mb-16 md:mb-20">
          <Reveal>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-12 bg-emerald-400" />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-400 font-bold">
                What Makes Us Different
              </span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <h2 className="text-3xl md:text-5xl font-display font-medium italic text-inverse-on-surface leading-[1.1] max-w-3xl">
              Other apps give you charts.{' '}
              <span className="text-emerald-400 font-semibold italic">KharchAI gives you an AI assistant</span>{' '}
              that doesn't just read your data — it acts on it.
            </h2>
          </Reveal>
        </div>

        {/* Two-column: left = copy + comparison, right = chat demo */}
        <div className="relative max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-start">

            {/* Left column: Pitch + Comparison */}
            <Reveal variants={slideFromLeft}>
              <div>
                <p className="text-inverse-on-surface/60 text-sm leading-relaxed mb-10 max-w-md">
                  Most expense apps stop at pretty graphs. KharchAI has a built-in AI assistant that lives right inside the app — it doesn't just answer questions, it takes action. Add transactions, delete entries, recategorize expenses, get summaries — all by just talking to it. In English or Hindi.
                </p>

                {/* "Other apps vs KharchAI" comparison */}
                <div className="mb-10">
                  <p className="text-[0.6875rem] uppercase tracking-wider text-inverse-on-surface/40 font-bold mb-4">How it compares</p>
                  <div className="space-y-3">
                    {[
                      { others: 'Tap through 5 screens to find a number', us: '"How much did I spend on food?"' },
                      { others: 'Export CSV, open Excel, make a pivot table', us: '"Compare this month vs last month"' },
                      { others: 'Manually tag every transaction', us: '"Move all Swiggy orders to Dining"' },
                      { others: 'Open a form, fill 6 fields, click save', us: '"Add ₹500 for groceries at BigBasket today"' },
                      { others: 'Search, find, click delete, confirm', us: '"Delete that duplicate Uber charge"' },
                    ].map((row, i) => (
                      <Reveal key={i} variants={fadeIn} custom={i}>
                        <div className="grid grid-cols-2 gap-4 text-xs">
                          <div className="flex items-start gap-2 text-inverse-on-surface/30">
                            <span className="text-red-400/60 mt-0.5 shrink-0">✕</span>
                            <span>{row.others}</span>
                          </div>
                          <div className="flex items-start gap-2 text-inverse-on-surface/90">
                            <span className="text-emerald-400 mt-0.5 shrink-0">✓</span>
                            <span>{row.us}</span>
                          </div>
                        </div>
                      </Reveal>
                    ))}
                  </div>
                </div>

                {/* Example prompts */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  <div>
                    <p className="text-[0.6875rem] uppercase tracking-wider text-inverse-on-surface/40 font-bold mb-4">Ask anything</p>
                    <div className="space-y-3">
                      {[
                        '"Show me all Swiggy orders over ₹500"',
                        '"What subscriptions am I paying for?"',
                        '"Am I spending more on Uber this month?"',
                        '"Give me a weekly summary in Hindi"',
                      ].map((q, i) => (
                        <motion.div
                          key={q}
                          className="flex items-center gap-2.5 text-sm text-inverse-on-surface/70 hover:text-emerald-400 transition-colors cursor-default"
                          whileHover={{ x: 4 }}
                        >
                          <Eye className="w-3 h-3 text-emerald-400/50 shrink-0" />
                          <span className="italic text-xs">{q}</span>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[0.6875rem] uppercase tracking-wider text-inverse-on-surface/40 font-bold mb-4">Do anything</p>
                    <div className="space-y-3">
                      {[
                        '"Add ₹2,000 rent payment for March"',
                        '"Delete yesterday\'s duplicate entry"',
                        '"Change that Amazon charge to Shopping"',
                        '"Sync my latest emails right now"',
                      ].map((q, i) => (
                        <motion.div
                          key={q}
                          className="flex items-center gap-2.5 text-sm text-inverse-on-surface/70 hover:text-emerald-400 transition-colors cursor-default"
                          whileHover={{ x: 4 }}
                        >
                          <Zap className="w-3 h-3 text-emerald-400/50 shrink-0" />
                          <span className="italic text-xs">{q}</span>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Right column: Animated chat demo */}
            <Reveal variants={slideFromRight}>
              <ChatDemo />
            </Reveal>
          </div>
        </div>

        {/* Bottom CTA for this section */}
        <Reveal className="relative max-w-6xl mx-auto px-6 mt-16 text-center lg:text-left">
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
            Available immediately after sign-up · No setup required
          </p>
        </Reveal>
      </section>

      {/* ═══════════════════════ CORE FEATURES ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-surface to-background-light py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-12 bg-emerald-700" />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-700 font-bold">
                Core Features
              </span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <h2 className="text-3xl md:text-4xl font-display font-medium italic text-emerald-900 mb-4">
              Everything your salary tracking <span className="text-emerald-700 font-semibold italic">needs.</span>
            </h2>
            <p className="text-text-muted text-sm max-w-xl mb-16">Nothing it doesn't.</p>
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
                    <f.icon className="w-5 h-5 text-white transition-colors" />
                  </motion.div>
                  <h3 className="text-[0.6875rem] uppercase tracking-wider font-bold text-emerald-700 mb-3">{f.title}</h3>
                  <p className="text-lg font-display font-medium italic text-emerald-900 leading-snug mb-4">
                    {f.tagline}
                  </p>
                  <p className="text-sm text-text-muted leading-relaxed">
                    {f.description}
                  </p>
                </motion.div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════ SECONDARY FEATURES GRID ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-background-light to-surface py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px w-12 bg-emerald-700" />
              <span className="text-[0.6875rem] uppercase tracking-wider text-emerald-700 font-bold">
                And More
              </span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <h2 className="text-3xl md:text-4xl font-display font-medium italic text-emerald-900 mb-16">
              Built for people who'd rather <span className="text-emerald-700 font-semibold italic">not think</span> about money tracking.
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SECONDARY_FEATURES.map((f, i) => (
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

      {/* ═══════════════════════ SUPPORTED BANKS — Ticker ═══════════════════════ */}
      <section className="relative z-10 py-16">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal>
            <div className="text-center mb-10">
              <span className="text-[0.6875rem] uppercase tracking-wider text-text-muted font-bold">
                Works With
              </span>
            </div>
          </Reveal>
          <Reveal custom={1}>
            <BankTicker />
          </Reveal>
          <Reveal custom={2}>
            <p className="text-center mt-6">
              <span className="text-xs font-mono uppercase tracking-wider text-emerald-700 font-bold">
                + Many More
              </span>
            </p>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════════════ TESTIMONIAL / QUOTE ═══════════════════════ */}
      <section className="relative z-10 py-20 md:py-28">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <Reveal variants={scaleIn}>
            <motion.div
              className="glass-panel refractive-edge p-12 md:p-16 rounded-none relative overflow-hidden"
              whileHover={{ scale: 1.01, transition: { duration: 0.4 } }}
            >
              {/* Subtle animated glow */}
              <motion.div
                className="absolute -top-20 -right-20 w-40 h-40 bg-emerald-400/10 blur-[60px] pointer-events-none"
                animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0.8, 0.5] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              />
              <div className="text-6xl font-display italic text-emerald-700/20 mb-6">"</div>
              <blockquote className="text-2xl md:text-3xl font-display font-medium italic text-emerald-900 leading-snug mb-8 relative z-10">
                I had no idea I was spending ₹4,000 a month on subscriptions I forgot about. <span className="text-emerald-700 font-semibold italic">KharchAI caught every single one.</span>
              </blockquote>
              <p className="text-[0.6875rem] uppercase tracking-wider text-text-muted font-bold relative z-10">
                — The kind of thing our users say
              </p>
            </motion.div>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════════════ FINAL CTA ═══════════════════════ */}
      <section className="relative z-10 bg-gradient-to-b from-inverse-surface to-emerald-900 py-24 md:py-32 overflow-hidden">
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
            <p className="text-inverse-on-surface/50 text-sm mb-10 max-w-md mx-auto">
              Sign up free and start tracking in minutes. No credit card. No commitment. Just clarity.
            </p>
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
              <svg viewBox="0 0 24 24" className="w-5 h-5 relative z-10" aria-hidden="true">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              <span className="relative z-10">Get Started — It's Free</span>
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
          <p className="text-[10px] font-mono text-text-muted uppercase tracking-wider">
            © 2026 KharchAI. All rights reserved.
          </p>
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
            {/* Backdrop — much darker */}
            <motion.div
              className="absolute inset-0 bg-black/70 backdrop-blur-md"
              onClick={closeLoginModal}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />

            {/* Modal */}
            <motion.div
              className="relative w-full max-w-sm bg-emerald-950 border border-emerald-400/20 shadow-[0_0_80px_rgba(5,150,105,0.2),0_40px_100px_-20px_rgba(0,0,0,0.5)] p-10 rounded-none z-10 overflow-hidden"
              initial={{ opacity: 0, scale: 0.88, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.4, ease: [0.25, 0.4, 0, 1] }}
            >
              {/* Animated glow orb behind modal */}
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

              {/* Close button */}
              <button
                onClick={closeLoginModal}
                className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center text-emerald-400/40 hover:text-emerald-300 transition-colors z-10"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Brand */}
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

              {/* Divider */}
              <div className="h-px bg-gradient-to-r from-transparent via-emerald-400/20 to-transparent mb-8" />

              {/* Sign in heading */}
              <h2 className="text-lg font-display font-medium text-white mb-2 flex items-center gap-2 relative z-10">
                <span className="w-2 h-2 bg-emerald-400 inline-block rounded-none" />
                Welcome
              </h2>
              <p className="text-[0.6875rem] font-mono uppercase tracking-[0.05em] text-emerald-300/40 mb-8 relative z-10">
                Connect your Google account to get started
              </p>

              {/* Google OAuth button */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="relative z-10 w-full bg-white hover:bg-gray-50 flex items-center justify-center gap-3 text-emerald-950 py-4 px-4 text-[0.6875rem] uppercase font-bold tracking-[0.1em] transition-all rounded-none shadow-[0_4px_20px_rgba(255,255,255,0.1)] hover:shadow-[0_4px_30px_rgba(255,255,255,0.2)]"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Continue with Google
              </button>

              {loginError && (
                <div className="mt-6 px-4 py-3 bg-red-500/10 border border-red-400/20 rounded-none relative z-10">
                  <p className="text-[0.6875rem] text-red-400 font-mono uppercase tracking-wide text-center">{loginError}</p>
                </div>
              )}

              {/* Footer text */}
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
