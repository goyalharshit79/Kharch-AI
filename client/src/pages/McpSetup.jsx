import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  ChevronRight,
  Clipboard,
  Cpu,
  ExternalLink,
  KeyRound,
  MessageCircle,
  MousePointerClick,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import KharchLogo from '../components/KharchLogo';

const MCP_URL = 'https://kharch-ai-1016438400711.us-central1.run.app/mcp';
const MCP_URL_SLASH = `${MCP_URL}/`;

const CLIENTS = {
  chatgpt: {
    label: 'ChatGPT',
    eyebrow: 'OpenAI app setup',
    accent: 'emerald',
    icon: Sparkles,
    url: MCP_URL_SLASH,
    docUrl: 'https://help.openai.com/en/articles/11487775-connectors-in-chatgpt',
    steps: [
      {
        title: 'Open Apps settings',
        detail: 'Open ChatGPT Settings, then Apps. You may need to enable Developer Mode before custom apps can be added.',
        cue: 'Settings -> Apps -> Developer Mode',
      },
      {
        title: 'Add a custom app',
        detail: 'After Developer Mode is enabled, choose the custom app or MCP app path and name it KharchAI.',
        cue: 'Create custom app',
      },
      {
        title: 'Paste the MCP URL',
        detail: `Paste ${MCP_URL_SLASH}. ChatGPT will discover OAuth from KharchAI automatically.`,
        cue: MCP_URL_SLASH,
      },
      {
        title: 'Choose OAuth and approve',
        detail: 'Select OAuth, sign in to KharchAI, and approve access for your account.',
        cue: 'Authentication: OAuth',
      },
      {
        title: 'Use KharchAI in chat',
        detail: 'Mention KharchAI or choose it from the apps/tools picker, then ask for expenses, dashboards, or transaction updates.',
        cue: '@KharchAI',
      },
    ],
  },
  claude: {
    label: 'Claude',
    eyebrow: 'Anthropic connector setup',
    accent: 'amber',
    icon: Bot,
    url: MCP_URL,
    docUrl: 'https://support.anthropic.com/en/articles/11175166-getting-started-with-custom-integrations-using-remote-mcp',
    steps: [
      {
        title: 'Open Connectors',
        detail: 'Open Claude, then go to Customize and Connectors. Team workspaces may require an owner to add it first.',
        cue: 'Customize -> Connectors',
      },
      {
        title: 'Add a custom connector',
        detail: 'Choose Add custom connector and select the web or remote MCP connector option.',
        cue: 'Add custom connector',
      },
      {
        title: 'Paste the MCP URL',
        detail: `Paste ${MCP_URL}. KharchAI supports both /mcp and /mcp/ for Claude.`,
        cue: MCP_URL,
      },
      {
        title: 'Connect with OAuth',
        detail: 'Claude opens the KharchAI approval page. Sign in with Google and approve access.',
        cue: 'Connect -> OAuth',
      },
      {
        title: 'Enable in chat',
        detail: 'Open a conversation, enable KharchAI from the connectors or tools menu, then ask expense questions.',
        cue: 'Tools -> KharchAI',
      },
    ],
  },
};

const prompts = [
  'Show my spending dashboard for the last 30 days.',
  'List my latest food transactions.',
  'Add Rs 650 for dinner at Biryani Blues.',
  'Search for all Uber transactions this month.',
];

function accentClasses(accent) {
  if (accent === 'amber') {
    return {
      solid: 'bg-amber-400 text-amber-950',
      soft: 'bg-amber-100 text-amber-900 border-amber-200',
      text: 'text-amber-700',
      ring: 'border-amber-300/50 shadow-amber-900/10',
      glow: 'bg-amber-400/20',
    };
  }
  return {
    solid: 'bg-emerald-800 text-white',
    soft: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    text: 'text-emerald-700',
    ring: 'border-emerald-300/50 shadow-emerald-900/10',
    glow: 'bg-emerald-400/20',
  };
}

function ChatGptMock({ step, client }) {
  const active = step;
  return (
    <div className="rounded-[1.6rem] border border-neutral-200 bg-[#f7f7f5] p-3 shadow-2xl shadow-emerald-950/10">
      <div className="rounded-[1.25rem] bg-[#fbfbfa] border border-neutral-200 overflow-hidden">
        <div className="h-12 border-b border-neutral-200 flex items-center px-4 gap-3 bg-white">
          <div className="w-8 h-8 rounded-full bg-[#111111] text-white flex items-center justify-center"><Sparkles className="w-4 h-4" /></div>
          <div>
            <p className="text-sm font-semibold text-neutral-950">ChatGPT</p>
            <p className="text-[10px] text-neutral-400">Settings</p>
          </div>
          <div className="ml-auto w-8 h-8 rounded-full bg-gradient-to-br from-emerald-200 to-stone-200" />
        </div>
        <div className="grid grid-cols-[168px_1fr] min-h-[430px]">
          <div className="border-r border-neutral-200 p-3 space-y-1.5 bg-[#f4f4f2]">
            {['General', 'Personalization', 'Data controls', 'Apps', 'Security'].map((item) => (
              <motion.div
                key={item}
                className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${active === 0 && item === 'Apps' ? 'bg-neutral-900 text-white' : item === 'Apps' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:bg-white/70'}`}
                animate={active === 0 && item === 'Apps' ? { scale: [1, 1.04, 1] } : {}}
                transition={{ duration: 1.2, repeat: active === 0 && item === 'Apps' ? Infinity : 0 }}
              >
                {item === 'Apps' ? <Cpu className="w-3.5 h-3.5" /> : <Settings className="w-3.5 h-3.5" />}
                {item}
              </motion.div>
            ))}
          </div>
          <div className="p-5">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xl font-semibold text-neutral-950">Apps</p>
                <p className="text-xs text-neutral-500">Manage connected apps and custom MCP apps</p>
              </div>
              <motion.button
                className={`px-3 py-2 rounded-lg text-xs font-semibold ${active === 1 ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700'}`}
                animate={active === 1 ? { y: [0, -2, 0] } : {}}
                transition={{ repeat: active === 1 ? Infinity : 0, duration: 1.1 }}
              >
                <Plus className="w-3.5 h-3.5 inline mr-1" /> Create
              </motion.button>
            </div>

            <AnimatePresence mode="wait">
              {active === 0 && (
                <motion.div key="apps-settings" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-4">
                  <div className="border border-neutral-200 bg-white rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-neutral-950">Developer mode</p>
                      <p className="text-xs text-neutral-500 mt-1">Allow custom apps and MCP testing.</p>
                    </div>
                    <motion.div className="w-12 h-7 rounded-full bg-neutral-900 p-1 flex justify-end" animate={{ boxShadow: ['0 0 0 rgba(0,0,0,0)', '0 0 18px rgba(0,0,0,.18)', '0 0 0 rgba(0,0,0,0)'] }} transition={{ repeat: Infinity, duration: 1.8 }}>
                      <div className="w-5 h-5 rounded-full bg-white" />
                    </motion.div>
                  </div>
                  {['Gmail', 'GitHub', 'Google Calendar'].map((item) => (
                    <div key={item} className="border border-neutral-200 bg-white rounded-xl p-4 flex items-center justify-between">
                      <span className="text-sm font-medium text-neutral-700">{item}</span>
                      <span className="text-xs text-neutral-400">Connected app</span>
                    </div>
                  ))}
                </motion.div>
              )}
              {active === 1 && (
                <motion.div key="custom-app" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-4">
                  <div className="border border-neutral-200 bg-white rounded-xl p-4">
                    <p className="text-[10px] uppercase tracking-widest text-neutral-400 font-black mb-3">Create custom app</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="border border-neutral-200 rounded-xl p-3 text-xs text-neutral-500">Manifest upload</div>
                      <motion.div className="border-2 border-neutral-950 rounded-xl p-3 text-xs font-semibold text-neutral-950 bg-neutral-50" animate={{ y: [0, -2, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>MCP server URL</motion.div>
                    </div>
                    <div className="mt-4 border border-emerald-200 bg-emerald-50 rounded-xl p-3 flex items-center justify-between">
                      <span className="text-sm font-semibold text-emerald-950">KharchAI</span>
                      <span className="text-xs text-emerald-700">New custom app</span>
                    </div>
                  </div>
                </motion.div>
              )}
              {active === 2 && (
                <motion.div key="url" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-4">
                  <div className="border border-neutral-200 bg-white rounded-xl p-4">
                    <label className="text-[10px] uppercase tracking-widest font-black text-emerald-700">MCP server URL</label>
                    <div className="mt-2 bg-neutral-50 border border-neutral-200 rounded-lg p-3 text-xs font-mono text-neutral-950 break-all">{client.url}</div>
                  </div>
                  <div className="h-2 bg-neutral-100 rounded-full overflow-hidden"><motion.div className="h-full bg-neutral-950" initial={{ width: 0 }} animate={{ width: '76%' }} /></div>
                </motion.div>
              )}
              {active === 3 && (
                <motion.div key="oauth" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="border border-neutral-200 bg-white rounded-xl p-5">
                  <p className="text-sm font-semibold text-neutral-950 mb-3">Authentication</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="border border-neutral-200 rounded-xl p-3 text-xs text-neutral-400">No auth</div>
                    <motion.div className="border-2 border-neutral-950 bg-neutral-50 rounded-xl p-3 text-xs font-bold text-neutral-950" animate={{ boxShadow: ['0 0 0 rgba(0,0,0,0)', '0 0 24px rgba(0,0,0,.18)', '0 0 0 rgba(0,0,0,0)'] }} transition={{ repeat: Infinity, duration: 1.8 }}>OAuth selected</motion.div>
                  </div>
                  <button className="mt-5 w-full bg-neutral-950 text-white rounded-xl py-3 text-xs font-bold">Authorize KharchAI</button>
                </motion.div>
              )}
              {active === 4 && (
                <motion.div key="chat" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-3">
                  <div className="rounded-2xl bg-neutral-100 p-4 text-sm text-neutral-700">@KharchAI show my top categories this month</div>
                  <motion.div className="rounded-2xl bg-neutral-950 text-white p-4 text-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}>KharchAI is connected. I can use tools like get_dashboard and list_transactions.</motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function ClaudeMock({ step, client }) {
  const active = step;
  return (
    <div className="rounded-[1.6rem] border border-[#d8cec0] bg-[#eee6d8] p-3 shadow-2xl shadow-amber-950/10">
      <div className="rounded-[1.25rem] bg-[#fbf7ef] border border-[#ded4c6] overflow-hidden">
        <div className="h-12 border-b border-[#ded4c6] flex items-center px-4 gap-3 bg-[#f8f1e7]">
          <div className="w-8 h-8 rounded-xl bg-[#d97706] text-[#fff7ed] flex items-center justify-center"><Bot className="w-4 h-4" /></div>
          <div>
            <p className="text-sm font-semibold text-[#2f261f]">Claude</p>
            <p className="text-[10px] text-stone-500">Customize</p>
          </div>
          <div className="ml-auto flex items-center gap-2 text-[10px] text-stone-500">
            <span>Free</span>
            <div className="w-7 h-7 rounded-full bg-[#e8dccb]" />
          </div>
        </div>
        <div className="grid grid-cols-[176px_1fr] min-h-[430px]">
          <div className="border-r border-[#ded4c6] p-3 bg-[#f3eadc] space-y-1.5">
            {['Account', 'Profile', 'Customize', 'Connectors', 'Billing'].map((item) => (
              <motion.div key={item} className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${active === 0 && item === 'Connectors' ? 'bg-[#2f261f] text-[#fff7ed]' : item === 'Connectors' ? 'bg-[#eadcc8] text-[#5b4634]' : 'text-stone-500 hover:bg-[#fbf7ef]'}`} animate={active === 0 && item === 'Connectors' ? { scale: [1, 1.04, 1] } : {}} transition={{ repeat: active === 0 && item === 'Connectors' ? Infinity : 0, duration: 1.2 }}>
                <Settings className="w-3.5 h-3.5" />
                {item}
              </motion.div>
            ))}
          </div>
          <div className="p-5">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xl font-semibold text-[#2f261f]">Connectors</p>
                <p className="text-xs text-stone-500">Add web connectors using remote MCP</p>
              </div>
              <motion.button className={`px-3 py-2 rounded-lg text-xs font-semibold ${active === 1 ? 'bg-[#2f261f] text-[#fff7ed]' : 'bg-[#eadcc8] text-[#5b4634]'}`} animate={active === 1 ? { y: [0, -2, 0] } : {}} transition={{ repeat: active === 1 ? Infinity : 0, duration: 1.1 }}>
                <Plus className="w-3.5 h-3.5 inline mr-1" /> Add
              </motion.button>
            </div>
            <AnimatePresence mode="wait">
              {active <= 1 && (
                <motion.div key="connectors" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-3">
                  {['Google Drive', 'Linear', 'Custom connector'].map((item, index) => (
                    <div key={item} className={`border rounded-xl p-4 flex items-center justify-between ${active === 1 && index === 2 ? 'border-amber-400 bg-amber-50' : 'border-[#ded4c6] bg-[#fffaf2]'}`}>
                      <span className="text-sm font-semibold text-stone-700">{item}</span>
                      <ChevronRight className="w-4 h-4 text-stone-400" />
                    </div>
                  ))}
                </motion.div>
              )}
              {active === 2 && (
                <motion.div key="url" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="border border-amber-300 bg-[#fffaf2] rounded-xl p-4">
                  <label className="text-[10px] uppercase tracking-widest font-black text-amber-800">Remote MCP server URL</label>
                  <div className="mt-2 bg-white border border-amber-200 rounded-lg p-3 text-xs font-mono text-stone-950 break-all">{client.url}</div>
                  <p className="mt-3 text-xs text-amber-900/70">Claude can call this public URL from Anthropic cloud.</p>
                </motion.div>
              )}
              {active === 3 && (
                <motion.div key="oauth" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="border border-amber-300 bg-[#fffaf2] rounded-xl p-5">
                  <p className="text-sm font-semibold text-[#2f261f] mb-3">KharchAI wants to connect</p>
                  <div className="rounded-xl border border-[#ded4c6] bg-[#fbf7ef] p-3 text-xs text-stone-600">Access your KharchAI MCP tools for this account.</div>
                  <button className="mt-5 w-full bg-[#2f261f] text-[#fff7ed] rounded-xl py-3 text-xs font-bold">Connect with OAuth</button>
                </motion.div>
              )}
              {active === 4 && (
                <motion.div key="chat" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-3">
                  <div className="rounded-2xl bg-[#fffaf2] border border-[#ded4c6] p-4 text-sm text-stone-700">Use KharchAI in this chat</div>
                  <motion.div className="rounded-2xl bg-[#2f261f] text-[#fff7ed] p-4 text-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}>KharchAI tools are enabled for this conversation.</motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function StepList({ client, activeStep, setActiveStep }) {
  const colors = accentClasses(client.accent);
  return (
    <div className="space-y-3">
      {client.steps.map((step, index) => (
        <button
          key={step.title}
          onClick={() => setActiveStep(index)}
          className={`w-full text-left border p-4 transition-all ${activeStep === index ? `${colors.soft} ${colors.ring} shadow-xl` : 'bg-white/65 border-emerald-950/10 hover:bg-white'}`}
        >
          <div className="flex items-start gap-3">
            <div className={`w-7 h-7 flex items-center justify-center text-xs font-black shrink-0 ${activeStep === index ? colors.solid : 'bg-slate-100 text-slate-500'}`}>{index + 1}</div>
            <div>
              <p className="text-sm font-black text-emerald-950">{step.title}</p>
              <p className="text-xs text-slate-600 leading-5 mt-1">{step.detail}</p>
              <p className="text-[10px] font-mono text-slate-400 mt-2">{step.cue}</p>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}

function InteractiveGuide({ activeClient, setActiveClient }) {
  const [activeStep, setActiveStep] = useState(0);
  const client = CLIENTS[activeClient];
  const colors = accentClasses(client.accent);

  useEffect(() => {
    setActiveStep(0);
  }, [activeClient]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveStep((step) => (step + 1) % client.steps.length);
    }, 4600);
    return () => window.clearInterval(timer);
  }, [client]);

  const Mock = activeClient === 'chatgpt' ? ChatGptMock : ClaudeMock;
  const Icon = client.icon;

  return (
    <section id="setup-demo" className="relative z-10 py-16 md:py-24">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-8">
          <div>
            <p className="text-[0.68rem] uppercase tracking-[0.2em] text-emerald-700 font-black mb-3">Interactive walkthrough</p>
            <h2 className="text-3xl md:text-5xl font-serif font-bold text-emerald-950 leading-tight">Choose your client.</h2>
            <p className="text-sm text-slate-600 leading-7 mt-4 max-w-2xl">Use the tabs below to switch between the ChatGPT and Claude flows. The mock screen animates through the exact setup moments users should look for.</p>
            {activeClient === 'chatgpt' && (
              <div className="mt-4 inline-flex items-start gap-2 border border-emerald-900/10 bg-white/70 px-3 py-2 text-xs text-emerald-900">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
                ChatGPT may require Developer Mode to be enabled before the custom app option appears.
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 border border-emerald-950/10 bg-white/65 p-1 w-full sm:w-auto">
            {Object.entries(CLIENTS).map(([key, item]) => (
              <button
                key={key}
                onClick={() => setActiveClient(key)}
                className={`px-5 py-3 text-xs uppercase tracking-[0.14em] font-black transition-colors ${activeClient === key ? 'bg-emerald-950 text-white' : 'text-emerald-900 hover:bg-emerald-50'}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_0.8fr] gap-8 items-start">
          <motion.div layout className="relative">
            <motion.div className={`absolute -inset-5 blur-3xl ${colors.glow}`} animate={{ opacity: [0.25, 0.5, 0.25], scale: [1, 1.04, 1] }} transition={{ duration: 4, repeat: Infinity }} />
            <div className="relative">
              <div className="mb-4 inline-flex items-center gap-2 px-3 py-2 border border-emerald-950/10 bg-white/70 text-xs font-bold text-emerald-950">
                <Icon className={`w-4 h-4 ${colors.text}`} />
                Showing {client.label} step {activeStep + 1} of {client.steps.length}
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={activeClient} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -24 }} transition={{ duration: 0.35 }}>
                  <Mock step={activeStep} client={client} />
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
          <div>
            <StepList client={client} activeStep={activeStep} setActiveStep={setActiveStep} />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function McpSetup() {
  const [activeClient, setActiveClient] = useState('chatgpt');

  return (
    <div className="min-h-screen bg-[#f6f3e8] text-slate-900 overflow-hidden">
      <div className="fixed inset-0 pointer-events-none opacity-70 bg-[radial-gradient(circle_at_12%_10%,rgba(16,185,129,0.18),transparent_30%),radial-gradient(circle_at_90%_18%,rgba(245,158,11,0.18),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.85),rgba(236,253,245,0.52))]" />

      <header className="relative z-10 border-b border-emerald-950/10 bg-[#f6f3e8]/75 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
          <Link to="/landing" className="flex items-center gap-3 text-emerald-950">
            <KharchLogo className="w-9 h-9" />
            <span className="font-serif text-xl font-bold">KharchAI</span>
          </Link>
          <Link to="/landing" className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] font-bold text-emerald-800 hover:text-emerald-950">
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="relative z-10">
        <section className="max-w-6xl mx-auto px-6 pt-16 md:pt-24 pb-12">
          <motion.div initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.25, 0.4, 0, 1] }} className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-2 border border-emerald-900/10 bg-white/60 text-[0.68rem] uppercase tracking-[0.18em] text-emerald-700 font-black mb-6">
                <Cpu className="w-3.5 h-3.5" />
                MCP setup guide
              </div>
              <h1 className="text-4xl md:text-6xl font-serif font-bold text-emerald-950 leading-[0.98] mb-6">Connect KharchAI to ChatGPT and Claude.</h1>
              <p className="text-base text-slate-600 leading-8 max-w-2xl mb-8">Use KharchAI from your AI client to inspect spending, search transactions, add expenses, and pull dashboard summaries without opening the app every time.</p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button onClick={() => { setActiveClient('chatgpt'); document.getElementById('setup-demo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="inline-flex items-center justify-center gap-2 bg-emerald-900 text-white px-6 py-4 text-xs uppercase tracking-[0.16em] font-black hover:bg-emerald-800 transition-colors">
                  ChatGPT setup
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button onClick={() => { setActiveClient('claude'); document.getElementById('setup-demo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="inline-flex items-center justify-center gap-2 border border-emerald-900/15 bg-white/55 text-emerald-950 px-6 py-4 text-xs uppercase tracking-[0.16em] font-black hover:bg-white transition-colors">
                  Claude setup
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative">
              <motion.div className="absolute -inset-6 bg-emerald-400/15 blur-3xl" animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }} transition={{ duration: 5, repeat: Infinity }} />
              <div className="relative border border-emerald-950/10 bg-slate-950 p-5 shadow-2xl shadow-emerald-950/15">
                <div className="flex items-center gap-2 mb-5">
                  <div className="w-3 h-3 rounded-full bg-red-400" />
                  <div className="w-3 h-3 rounded-full bg-amber-300" />
                  <div className="w-3 h-3 rounded-full bg-emerald-400" />
                  <span className="ml-auto text-[10px] uppercase tracking-[0.18em] text-white/35 font-mono">KharchAI MCP</span>
                </div>
                <div className="space-y-3">
                  {prompts.map((example, index) => (
                    <motion.div key={example} className="border border-white/10 bg-white/[0.04] p-4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + index * 0.16 }}>
                      <div className="flex items-start gap-3">
                        <MessageCircle className="w-4 h-4 text-emerald-300 mt-0.5 shrink-0" />
                        <p className="text-sm text-white/80">{example}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        <section className="relative z-10 border-y border-emerald-950/10 bg-white/45 backdrop-blur-xl py-8">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: Clipboard, title: 'Server URL', text: MCP_URL },
              { icon: ShieldCheck, title: 'Recommended auth', text: 'OAuth for remote MCP clients' },
              { icon: KeyRound, title: 'Fallback', text: 'Bearer token for clients that support custom headers' },
            ].map((item) => (
              <div key={item.title} className="border border-emerald-950/10 bg-white/60 p-4">
                <item.icon className="w-5 h-5 text-emerald-700 mb-3" />
                <p className="text-[0.65rem] uppercase tracking-[0.18em] font-black text-slate-400 mb-1">{item.title}</p>
                <p className="text-sm font-mono text-emerald-950 break-all">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        <InteractiveGuide activeClient={activeClient} setActiveClient={setActiveClient} />

        <section className="relative z-10 max-w-6xl mx-auto px-6 pb-20 md:pb-28">
          <div className="border border-emerald-950/10 bg-emerald-950 text-white p-8 md:p-10 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-8 items-center">
            <div>
              <p className="text-[0.68rem] uppercase tracking-[0.2em] text-emerald-300 font-black mb-3">Troubleshooting</p>
              <h2 className="text-2xl md:text-3xl font-serif font-bold mb-3">If the connector does not show tools</h2>
              <p className="text-sm text-white/65 leading-7">Reconnect the client after deployment changes, make sure the URL is public, and confirm the client completed OAuth. Claude remote connectors call KharchAI from Anthropic cloud, not from your local machine.</p>
            </div>
            <div className="flex flex-col gap-3">
              <a href={CLIENTS.chatgpt.docUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 border border-white/15 px-5 py-3 text-xs uppercase tracking-[0.14em] font-bold hover:bg-white/10 transition-colors">
                ChatGPT app docs
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a href={CLIENTS.claude.docUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 border border-white/15 px-5 py-3 text-xs uppercase tracking-[0.14em] font-bold hover:bg-white/10 transition-colors">
                Claude MCP docs
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
