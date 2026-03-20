import { useNavigate } from 'react-router-dom';
import { Mail, Brain, BarChart3, ArrowRight, Zap, Eye, ChevronRight, Smartphone, Lock, TrendingDown, MessageCircle, IndianRupee } from 'lucide-react';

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
    description: 'AI-generated executive summaries, key spending drivers, actionable recommendations, and expense projections — delivered every week.',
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

export default function Landing() {
  const navigate = useNavigate();

  const goToLogin = () => navigate('/login');

  return (
    <div className="min-h-screen bg-background-light text-text-main overflow-x-hidden">

      {/* ═══════════════════════ NAV ═══════════════════════ */}
      <nav className="w-full border-b-2 border-pure-black bg-surface sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-pure-black flex items-center justify-center relative overflow-hidden">
              <IndianRupee className="w-4 h-4 text-primary" />
              <div className="absolute top-0 right-0 w-2 h-2 bg-primary" />
            </div>
            <div className="flex items-baseline gap-0.5">
              <span className="text-lg font-display font-semibold tracking-tight text-pure-black">Kharch</span>
              <span className="text-lg font-display font-semibold tracking-tight text-primary">AI</span>
            </div>
          </div>
          <button
            onClick={goToLogin}
            className="flex items-center gap-2 px-5 py-2 bg-pure-black text-surface text-[10px] uppercase font-bold tracking-widest border-2 border-pure-black hover:shadow-[4px_4px_0px_0px_rgba(14,216,159,1)] transition-all"
          >
            Get Started
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </nav>

      {/* ═══════════════════════ HERO ═══════════════════════ */}
      <section className="relative bg-surface border-b-2 border-pure-black overflow-hidden">
        {/* Background grid pattern */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: `repeating-linear-gradient(0deg, #0B0C10 0px, #0B0C10 1px, transparent 1px, transparent 60px),
                            repeating-linear-gradient(90deg, #0B0C10 0px, #0B0C10 1px, transparent 1px, transparent 60px)`,
        }} />

        <div className="relative max-w-6xl mx-auto px-6 py-24 md:py-32 lg:py-40">
          <div className="max-w-3xl">
            {/* Eyebrow */}
            <div className="flex items-center gap-3 mb-8">
              <div className="h-px w-12 bg-primary" />
              <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-primary font-bold">
                AI-Powered Expense Intelligence
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-medium italic text-pure-black leading-[1.1] mb-6">
              Your bank emails you every transaction.{' '}
              <span className="relative">
                <span className="text-primary">KharchAI</span>
              </span>{' '}
              reads them all.
            </h1>

            <p className="text-lg md:text-xl text-text-muted leading-relaxed max-w-xl mb-10">
              Connect your Gmail — get your complete financial picture in about 5 minutes. No spreadsheets. No manual entry. Just clarity.
            </p>

            {/* CTA Group */}
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <button
                onClick={goToLogin}
                className="group flex items-center gap-3 px-8 py-4 bg-primary text-pure-black text-xs uppercase font-bold tracking-widest border-2 border-primary hover:shadow-[6px_6px_0px_0px_rgba(11,12,16,1)] transition-all"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Sign Up Free with Gmail
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
              <p className="text-[10px] font-mono text-text-muted uppercase tracking-wider self-center">
                No credit card · Start tracking in minutes
              </p>
            </div>
          </div>

          {/* Stats strip */}
          <div className="mt-16 pt-8 border-t border-border-color grid grid-cols-3 gap-8 max-w-lg">
            <div>
              <p className="text-2xl md:text-3xl font-display font-medium text-pure-black">30+</p>
              <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted mt-1">Banks Supported</p>
            </div>
            <div>
              <p className="text-2xl md:text-3xl font-display font-medium text-pure-black">~5min</p>
              <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted mt-1">Setup Time</p>
            </div>
            <div>
              <p className="text-2xl md:text-3xl font-display font-medium text-primary">0</p>
              <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted mt-1">Manual Entry</p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════ HOW IT WORKS ═══════════════════════ */}
      <section className="bg-pure-black text-surface py-20 md:py-28 border-b-2 border-primary">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px w-12 bg-primary" />
            <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-primary font-bold">
              How It Works
            </span>
          </div>
          <h2 className="text-3xl md:text-4xl font-display font-medium italic mb-16">
            Three steps. Zero effort.
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-0">
            {[
              { step: '01', title: 'Connect Gmail', desc: 'Sign in with Google. We request read-only access to your email — nothing else.' },
              { step: '02', title: 'AI Scans & Sorts', desc: 'KharchAI identifies transaction emails, extracts amounts, merchants, and payment methods, then auto-categorizes everything.' },
              { step: '03', title: 'You Get Clarity', desc: 'Dashboard, ledger, charts, filters, weekly AI insights, and spending projections — all automatic.' },
            ].map((item, i) => (
              <div key={item.step} className="relative p-8 border border-surface/10 group hover:bg-surface/5 transition-colors">
                <span className="text-6xl font-display font-medium italic text-primary/20 group-hover:text-primary/40 transition-colors">
                  {item.step}
                </span>
                <h3 className="text-lg font-display font-medium italic mt-4 mb-3">{item.title}</h3>
                <p className="text-sm text-surface/60 leading-relaxed">{item.desc}</p>
                {i < 2 && (
                  <ChevronRight className="hidden md:block absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-6 h-6 text-primary/40 z-10" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════ AI ASSISTANT — THE DIFFERENTIATOR ═══════════════════════ */}
      <section className="bg-pure-black py-24 md:py-36 border-b-2 border-primary relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.04]" style={{
          backgroundImage: `repeating-linear-gradient(0deg, #0ed89f 0px, #0ed89f 1px, transparent 1px, transparent 30px),
                            repeating-linear-gradient(90deg, #0ed89f 0px, #0ed89f 1px, transparent 1px, transparent 30px)`,
        }} />

        {/* Section headline — full width, sets the tone */}
        <div className="relative max-w-6xl mx-auto px-6 mb-16 md:mb-20">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px w-12 bg-primary" />
            <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-primary font-bold">
              What Makes Us Different
            </span>
          </div>
          <h2 className="text-3xl md:text-5xl font-display font-medium italic text-surface leading-[1.1] max-w-3xl">
            Other apps give you charts.{' '}
            <span className="text-primary">KharchAI gives you an AI assistant</span>{' '}
            that doesn't just read your data — it acts on it.
          </h2>
        </div>

        {/* Two-column: left = copy + comparison, right = chat demo */}
        <div className="relative max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-start">

            {/* Left column: Pitch + Comparison */}
            <div>
              <p className="text-surface/60 text-sm leading-relaxed mb-10 max-w-md">
                Most expense apps stop at pretty graphs. KharchAI has a built-in AI assistant that lives right inside the app — it doesn't just answer questions, it takes action. Add transactions, delete entries, recategorize expenses, get summaries — all by just talking to it. In English or Hindi.
              </p>

              {/* "Other apps vs KharchAI" comparison */}
              <div className="mb-10">
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-surface/40 mb-4">How it compares</p>
                <div className="space-y-3">
                  {[
                    { others: 'Tap through 5 screens to find a number', us: '"How much did I spend on food?"' },
                    { others: 'Export CSV, open Excel, make a pivot table', us: '"Compare this month vs last month"' },
                    { others: 'Manually tag every transaction', us: '"Move all Swiggy orders to Dining"' },
                    { others: 'Open a form, fill 6 fields, click save', us: '"Add ₹500 for groceries at BigBasket today"' },
                    { others: 'Search, find, click delete, confirm', us: '"Delete that duplicate Uber charge"' },
                  ].map((row, i) => (
                    <div key={i} className="grid grid-cols-2 gap-4 text-xs">
                      <div className="flex items-start gap-2 text-surface/30">
                        <span className="text-red-400/60 mt-0.5 shrink-0">✕</span>
                        <span>{row.others}</span>
                      </div>
                      <div className="flex items-start gap-2 text-surface/90">
                        <span className="text-primary mt-0.5 shrink-0">✓</span>
                        <span>{row.us}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Example prompts — split into Get Info + Take Action */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-surface/40 mb-4">Ask anything</p>
                  <div className="space-y-3">
                    {[
                      '"Show me all Swiggy orders over ₹500"',
                      '"What subscriptions am I paying for?"',
                      '"Am I spending more on Uber this month?"',
                      '"Give me a weekly summary in Hindi"',
                    ].map((q) => (
                      <div key={q} className="flex items-center gap-2.5 text-sm text-surface/70 hover:text-primary transition-colors">
                        <Eye className="w-3 h-3 text-primary/50 shrink-0" />
                        <span className="italic text-xs">{q}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-surface/40 mb-4">Do anything</p>
                  <div className="space-y-3">
                    {[
                      '"Add ₹2,000 rent payment for March"',
                      '"Delete yesterday\'s duplicate entry"',
                      '"Change that Amazon charge to Shopping"',
                      '"Sync my latest emails right now"',
                    ].map((q) => (
                      <div key={q} className="flex items-center gap-2.5 text-sm text-surface/70 hover:text-primary transition-colors">
                        <Zap className="w-3 h-3 text-primary/50 shrink-0" />
                        <span className="italic text-xs">{q}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right column: Multi-turn chat simulation */}
            <div className="bg-surface/[0.03] border border-surface/10 overflow-hidden">
              {/* Chat header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-surface/10 bg-surface/[0.02]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-primary flex items-center justify-center">
                    <Brain className="w-4 h-4 text-pure-black" />
                  </div>
                  <div>
                    <span className="text-xs uppercase tracking-widest font-bold text-surface/80 block leading-tight">AI Assistant</span>
                    <span className="text-[9px] font-mono text-primary/60">Always online</span>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                </div>
              </div>

              {/* Chat messages */}
              <div className="p-5 space-y-4">
                {/* Turn 1 — Ask */}
                <div className="bg-surface/10 px-4 py-3 max-w-[75%]">
                  <p className="text-[10px] font-mono text-surface/40 mb-1">You</p>
                  <p className="text-sm text-surface/90">Where did most of my money go this week?</p>
                </div>
                <div className="bg-primary/[0.08] border border-primary/15 px-4 py-3 ml-auto max-w-[85%]">
                  <p className="text-[10px] font-mono text-primary/50 mb-1.5">KharchAI</p>
                  <p className="text-sm text-surface/90 leading-relaxed">
                    Your top 3 this week:<br />
                    <span className="text-primary">1.</span> Dining — ₹3,200 <span className="text-surface/40">(↑40%)</span><br />
                    <span className="text-primary">2.</span> Bills — ₹2,367<br />
                    <span className="text-primary">3.</span> Transport — ₹1,850
                  </p>
                </div>

                {/* Turn 2 — Action: Add */}
                <div className="bg-surface/10 px-4 py-3 max-w-[75%]">
                  <p className="text-[10px] font-mono text-surface/40 mb-1">You</p>
                  <p className="text-sm text-surface/90">Add ₹1,900 for rent to Pooja, paid via UPI</p>
                </div>
                <div className="bg-primary/[0.08] border border-primary/15 px-4 py-3 ml-auto max-w-[85%]">
                  <p className="text-[10px] font-mono text-primary/50 mb-1.5">KharchAI</p>
                  <p className="text-sm text-surface/90 leading-relaxed">
                    <span className="text-primary">✓</span> Added: <span className="font-medium">₹1,900</span> to <span className="font-medium">Pooja</span> under <span className="text-primary">Rent & Housing</span><br />
                    <span className="text-surface/50 text-xs">Payment method: UPI · Date: Today</span>
                  </p>
                </div>

                {/* Turn 3 — Action: Delete */}
                <div className="bg-surface/10 px-4 py-3 max-w-[75%]">
                  <p className="text-[10px] font-mono text-surface/40 mb-1">You</p>
                  <p className="text-sm text-surface/90">Delete that duplicate Uber charge from yesterday</p>
                </div>
                <div className="bg-primary/[0.08] border border-primary/15 px-4 py-3 ml-auto max-w-[85%]">
                  <p className="text-[10px] font-mono text-primary/50 mb-1.5">KharchAI</p>
                  <p className="text-sm text-surface/90 leading-relaxed">
                    Found 2 Uber charges from yesterday (₹342 each).<br />
                    <span className="text-primary">✓</span> Deleted the duplicate. Remaining: 1 charge of ₹342.
                  </p>
                </div>

                {/* Input area mock */}
                <div className="mt-2 flex items-center gap-2 bg-surface/[0.05] border border-surface/10 px-4 py-3">
                  <span className="text-sm text-surface/25 flex-1 italic">Ask or tell it to do anything...</span>
                  <ArrowRight className="w-4 h-4 text-primary/40" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom CTA for this section */}
        <div className="relative max-w-6xl mx-auto px-6 mt-16 text-center lg:text-left">
          <button
            onClick={goToLogin}
            className="group inline-flex items-center gap-3 px-8 py-4 bg-primary text-pure-black text-xs uppercase font-bold tracking-widest border-2 border-primary hover:shadow-[6px_6px_0px_0px_rgba(255,255,255,0.2)] transition-all"
          >
            Try the AI Assistant
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </button>
          <p className="mt-3 text-[10px] font-mono text-surface/30 uppercase tracking-wider">
            Available immediately after sign-up · No setup required
          </p>
        </div>
      </section>

      {/* ═══════════════════════ CORE FEATURES ═══════════════════════ */}
      <section className="bg-surface py-20 md:py-28 border-b-2 border-pure-black">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px w-12 bg-primary" />
            <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-primary font-bold">
              Core Features
            </span>
          </div>
          <h2 className="text-3xl md:text-4xl font-display font-medium italic text-pure-black mb-4">
            Everything your salary tracking needs.
          </h2>
          <p className="text-text-muted text-sm max-w-xl mb-16">Nothing it doesn't.</p>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="border-2 border-pure-black p-8 md:p-10 group hover:bg-primary/5 transition-colors -mt-0.5 -ml-0.5"
              >
                <div className="w-12 h-12 border-2 border-pure-black flex items-center justify-center mb-6 group-hover:bg-primary group-hover:border-primary transition-colors">
                  <f.icon className="w-5 h-5 text-pure-black group-hover:text-surface transition-colors" />
                </div>
                <h3 className="text-xs font-mono uppercase tracking-[0.2em] font-bold text-primary mb-3">{f.title}</h3>
                <p className="text-lg font-display font-medium italic text-pure-black leading-snug mb-4">
                  {f.tagline}
                </p>
                <p className="text-sm text-text-muted leading-relaxed">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════ SECONDARY FEATURES GRID ═══════════════════════ */}
      <section className="bg-background-light py-20 md:py-28 border-b-2 border-pure-black">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px w-12 bg-primary" />
            <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-primary font-bold">
              And More
            </span>
          </div>
          <h2 className="text-3xl md:text-4xl font-display font-medium italic text-pure-black mb-16">
            Built for people who'd rather not think about money tracking.
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SECONDARY_FEATURES.map((f) => (
              <div key={f.title} className="bg-surface border border-border-color p-6 hover:border-pure-black transition-colors group">
                <div className="flex items-center gap-3 mb-3">
                  <f.icon className="w-4 h-4 text-primary" />
                  <h4 className="text-xs font-mono uppercase tracking-widest font-bold text-pure-black">{f.title}</h4>
                </div>
                <p className="text-sm text-text-muted leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════ SUPPORTED BANKS ═══════════════════════ */}
      <section className="bg-surface py-16 border-b-2 border-pure-black">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-10">
            <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-text-muted font-bold">
              Works With
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
            {BANKS.map((name) => (
              <span
                key={name}
                className="text-xs font-mono uppercase tracking-wider text-text-muted/60 hover:text-pure-black transition-colors cursor-default"
              >
                {name}
              </span>
            ))}
            <span className="text-xs font-mono uppercase tracking-wider text-primary font-bold">
              + Many More
            </span>
          </div>
        </div>
      </section>

      {/* ═══════════════════════ TESTIMONIAL / QUOTE ═══════════════════════ */}
      <section className="bg-background-light py-20 md:py-28 border-b-2 border-pure-black">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <div className="text-6xl font-display italic text-primary/20 mb-6">"</div>
          <blockquote className="text-2xl md:text-3xl font-display font-medium italic text-pure-black leading-snug mb-8">
            I had no idea I was spending ₹4,000 a month on subscriptions I forgot about. KharchAI caught every single one.
          </blockquote>
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-text-muted">
            — The kind of thing our users say
          </p>
        </div>
      </section>

      {/* ═══════════════════════ FINAL CTA ═══════════════════════ */}
      <section className="bg-pure-black py-24 md:py-32 relative overflow-hidden">
        {/* Decorative grid */}
        <div className="absolute inset-0 opacity-[0.05]" style={{
          backgroundImage: `repeating-linear-gradient(0deg, #0ed89f 0px, #0ed89f 1px, transparent 1px, transparent 40px),
                            repeating-linear-gradient(90deg, #0ed89f 0px, #0ed89f 1px, transparent 1px, transparent 40px)`,
        }} />

        <div className="relative max-w-3xl mx-auto px-6 text-center">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-display font-medium italic text-surface leading-tight mb-6">
            Your salary deserves better than{' '}
            <span className="text-primary">"I don't know where it went."</span>
          </h2>
          <p className="text-surface/50 text-sm mb-10 max-w-md mx-auto">
            Sign up free and start tracking in minutes. No credit card. No commitment. Just clarity.
          </p>
          <button
            onClick={goToLogin}
            className="group inline-flex items-center gap-3 px-10 py-5 bg-primary text-pure-black text-xs uppercase font-bold tracking-widest border-2 border-primary hover:shadow-[6px_6px_0px_0px_rgba(255,255,255,0.3)] transition-all"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Get Started — Free Forever
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </section>

      {/* ═══════════════════════ FOOTER ═══════════════════════ */}
      <footer className="bg-surface border-t-2 border-pure-black py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-pure-black flex items-center justify-center relative">
              <IndianRupee className="w-3 h-3 text-primary" />
            </div>
            <span className="text-sm font-display font-semibold tracking-tight text-pure-black">
              Kharch<span className="text-primary">AI</span>
            </span>
            <span className="text-[10px] font-mono text-text-muted ml-2">— Know where it went.</span>
          </div>
          <p className="text-[10px] font-mono text-text-muted uppercase tracking-wider">
            © 2026 KharchAI. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
