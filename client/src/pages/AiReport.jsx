import { useState, useCallback, useEffect, Fragment } from 'react';
import { Loader2, RefreshCw, Sparkles, Calendar } from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { fetchWithAuth, AuthError } from '../lib/api';
import { useToast } from '../contexts/ToastContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import ProUpgradeScreen from '../components/ProUpgradeScreen';

// ── Color palettes ──────────────────────────────────────────────────────────

const PALETTES = {
  emerald: { primary: '#059669', gradient: ['#059669', '#10b981', '#34d399'], bg: '#ecfdf5', text: '#064e3b' },
  blue:    { primary: '#2563eb', gradient: ['#2563eb', '#3b82f6', '#60a5fa'], bg: '#eff6ff', text: '#1e3a5f' },
  amber:   { primary: '#d97706', gradient: ['#d97706', '#f59e0b', '#fbbf24'], bg: '#fffbeb', text: '#78350f' },
  rose:    { primary: '#e11d48', gradient: ['#e11d48', '#f43f5e', '#fb7185'], bg: '#fff1f2', text: '#881337' },
  violet:  { primary: '#7c3aed', gradient: ['#7c3aed', '#8b5cf6', '#a78bfa'], bg: '#f5f3ff', text: '#4c1d95' },
  slate:   { primary: '#475569', gradient: ['#475569', '#64748b', '#94a3b8'], bg: '#f8fafc', text: '#1e293b' },
};

const PIE_COLORS = ['#059669', '#2563eb', '#d97706', '#e11d48', '#7c3aed', '#0891b2', '#65a30d', '#dc2626', '#7c3aed', '#ea580c'];

function getPalette(color) {
  return PALETTES[color] || PALETTES.emerald;
}

// ── Custom Tooltip ──────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-emerald-900 text-white px-3 py-2 rounded-lg text-xs shadow-lg">
      <p className="font-semibold mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-emerald-200">
          {p.name || 'Value'}: ₹{Number(p.value).toLocaleString('en-IN')}
        </p>
      ))}
    </div>
  );
}

// ── Chart Components ────────────────────────────────────────────────────────

function StatCards({ data }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-6">
      {data.map((item, i) => (
        <div key={i} className="glass-panel refractive-edge p-5 rounded-none">
          <p className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500 mb-2">{item.label}</p>
          <p className="text-2xl font-display font-bold text-emerald-900">{item.value}</p>
          {item.change && (
            <p className={`text-xs font-semibold mt-1 ${
              item.direction === 'up' ? 'text-red-500' : item.direction === 'down' ? 'text-emerald-600' : 'text-slate-500'
            }`}>
              {item.change} vs prev period
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function BarChartBlock({ data, title, color = 'emerald' }) {
  const pal = getPalette(color);
  return (
    <div className="my-6">
      {title && <h4 className="text-sm font-semibold text-slate-700 mb-3">{title}</h4>}
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="value" fill={pal.primary} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function HorizontalBarBlock({ data, title, color = 'emerald' }) {
  const pal = getPalette(color);
  return (
    <div className="my-6">
      {title && <h4 className="text-sm font-semibold text-slate-700 mb-3">{title}</h4>}
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 5, right: 30, left: 60, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
            <YAxis type="category" dataKey="label" tick={{ fontSize: 11, fill: '#334155' }} width={80} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="value" fill={pal.primary} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function LineChartBlock({ data, title, color = 'emerald' }) {
  const pal = getPalette(color);
  return (
    <div className="my-6">
      {title && <h4 className="text-sm font-semibold text-slate-700 mb-3">{title}</h4>}
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <defs>
              <linearGradient id={`grad-${color}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={pal.primary} stopOpacity={0.3} />
                <stop offset="100%" stopColor={pal.primary} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
            <Tooltip content={<ChartTooltip />} />
            <Area type="monotone" dataKey="value" stroke={pal.primary} strokeWidth={2.5} fill={`url(#grad-${color})`} dot={{ fill: pal.primary, r: 3 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function PieChartBlock({ data, title }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="my-6">
      {title && <h4 className="text-sm font-semibold text-slate-700 mb-3">{title}</h4>}
      <div className="flex flex-col lg:flex-row items-center gap-6">
        <div className="h-56 w-56 shrink-0">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2}>
                {data.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {data.map((d, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <div className="w-3 h-3 rounded-sm shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
              <span className="text-slate-600">{d.label}</span>
              <span className="font-semibold text-slate-800">
                {total > 0 ? `${((d.value / total) * 100).toFixed(0)}%` : '—'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ComparisonBlock({ data, title, color = 'emerald' }) {
  const pal = getPalette(color);
  return (
    <div className="my-6">
      {title && <h4 className="text-sm font-semibold text-slate-700 mb-3">{title}</h4>}
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
            <Tooltip content={<ChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="current" name="Current" fill={pal.primary} radius={[4, 4, 0, 0]} />
            <Bar dataKey="previous" name="Previous" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function HeatmapBlock({ data, title }) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const maxVal = Math.max(...data.map(d => d.value), 1);

  // Group by week and day
  const grid = {};
  for (const d of data) {
    const key = `${d.week}-${d.day}`;
    grid[key] = d.value;
  }

  return (
    <div className="my-6">
      {title && <h4 className="text-sm font-semibold text-slate-700 mb-3">{title}</h4>}
      <div className="flex gap-1">
        {days.map(day => (
          <div key={day} className="flex-1 space-y-1">
            <p className="text-[10px] text-center text-slate-500 font-medium mb-2">{day}</p>
            {[1, 2].map(week => {
              const val = grid[`${week}-${day}`] || 0;
              const intensity = val / maxVal;
              const bg = intensity === 0
                ? '#f1f5f9'
                : `rgba(5, 150, 105, ${0.15 + intensity * 0.75})`;
              return (
                <div
                  key={week}
                  className="aspect-square rounded-sm flex items-center justify-center"
                  style={{ background: bg }}
                  title={`${day} Week ${week}: ₹${val.toLocaleString('en-IN')}`}
                >
                  <span className={`text-[9px] font-mono font-bold ${intensity > 0.5 ? 'text-white' : 'text-slate-500'}`}>
                    {val > 0 ? `₹${(val / 1000).toFixed(1)}k` : ''}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mt-3 justify-center">
        <span className="text-[10px] text-slate-400">Low</span>
        <div className="flex gap-0.5">
          {[0.1, 0.3, 0.5, 0.7, 0.9].map(v => (
            <div key={v} className="w-4 h-3 rounded-sm" style={{ background: `rgba(5, 150, 105, ${0.15 + v * 0.75})` }} />
          ))}
        </div>
        <span className="text-[10px] text-slate-400">High</span>
      </div>
    </div>
  );
}

// ── Render a chart block based on its spec ──────────────────────────────────

function RenderChart({ spec }) {
  try {
    const { type, data, title, color } = spec;
    if (!data || !Array.isArray(data) || data.length === 0) return null;

    switch (type) {
      case 'stat': return <StatCards data={data} />;
      case 'bar': return <BarChartBlock data={data} title={title} color={color} />;
      case 'horizontal_bar': return <HorizontalBarBlock data={data} title={title} color={color} />;
      case 'line': return <LineChartBlock data={data} title={title} color={color} />;
      case 'pie': return <PieChartBlock data={data} title={title} />;
      case 'comparison': return <ComparisonBlock data={data} title={title} color={color} />;
      case 'heatmap': return <HeatmapBlock data={data} title={title} />;
      default: return null;
    }
  } catch (e) {
    console.warn('[Report] Failed to render chart:', e, spec);
    return null;
  }
}

// ── Parse the report markdown + chart blocks ────────────────────────────────

function parseReport(text) {
  const blocks = [];
  // Split on ```chart ... ``` blocks
  const regex = /```chart\s*\n([\s\S]*?)\n```/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    // Text before this chart block
    const before = text.slice(lastIndex, match.index).trim();
    if (before) blocks.push({ type: 'markdown', content: before });

    // The chart JSON
    try {
      const spec = JSON.parse(match[1]);
      blocks.push({ type: 'chart', spec });
    } catch (e) {
      console.warn('[Report] Failed to parse chart JSON:', e);
    }

    lastIndex = match.index + match[0].length;
  }

  // Remaining text after last chart
  const remaining = text.slice(lastIndex).trim();
  if (remaining) blocks.push({ type: 'markdown', content: remaining });

  return blocks;
}

// ── Markdown renderer (inline, no dependency) ───────────────────────────────

function MarkdownBlock({ content }) {
  const lines = content.split('\n');
  const elements = [];
  let listBuffer = [];
  let listType = null;

  const flushList = () => {
    if (!listBuffer.length) return;
    const Tag = listType === 'ol' ? 'ol' : 'ul';
    const cls = listType === 'ol' ? 'list-decimal' : 'list-disc';
    elements.push(
      <Tag key={elements.length} className={`${cls} list-outside pl-6 space-y-1.5 my-3 text-slate-700`}>
        {listBuffer.map((item, i) => <li key={i} className="leading-relaxed">{formatInline(item)}</li>)}
      </Tag>
    );
    listBuffer = [];
    listType = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) { flushList(); elements.push(<div key={elements.length} className="h-3" />); continue; }
    if (/^[-*_]{3,}$/.test(trimmed)) { flushList(); elements.push(<hr key={elements.length} className="border-slate-200 my-6" />); continue; }

    const bullet = trimmed.match(/^[-*•]\s+(.+)/);
    if (bullet) { if (listType === 'ol') flushList(); listType = 'ul'; listBuffer.push(bullet[1]); continue; }

    const num = trimmed.match(/^\d+[.)]\s+(.+)/);
    if (num) { if (listType === 'ul') flushList(); listType = 'ol'; listBuffer.push(num[1]); continue; }

    flushList();

    const h4 = trimmed.match(/^####\s+(.+)/);
    if (h4) { elements.push(<h4 key={elements.length} className="text-base font-semibold text-slate-700 mt-4 mb-2">{formatInline(h4[1])}</h4>); continue; }

    const h3 = trimmed.match(/^###\s+(.+)/);
    if (h3) { elements.push(<h3 key={elements.length} className="text-lg font-semibold text-emerald-800 mt-6 mb-2">{formatInline(h3[1])}</h3>); continue; }

    const h2 = trimmed.match(/^##\s+(.+)/);
    if (h2) { elements.push(<h2 key={elements.length} className="text-2xl font-display font-bold text-emerald-900 mt-8 mb-3 italic">{formatInline(h2[1])}</h2>); continue; }

    const h1 = trimmed.match(/^#\s+(.+)/);
    if (h1) { elements.push(<h1 key={elements.length} className="text-3xl font-display font-bold text-emerald-900 mt-6 mb-4 italic">{formatInline(h1[1])}</h1>); continue; }

    elements.push(<p key={elements.length} className="text-slate-700 leading-[1.8] text-[15px]">{formatInline(trimmed)}</p>);
  }

  flushList();
  return <>{elements}</>;
}

function formatInline(text) {
  const parts = text.split(/(\*\*.*?\*\*|\*[^*]+?\*|`.*?`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**'))
      return <strong key={i} className="font-semibold text-emerald-900">{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('**'))
      return <em key={i} className="italic text-emerald-700">{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`'))
      return <code key={i} className="bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded text-[13px] font-mono">{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

// ── Main Page Component ─────────────────────────────────────────────────────

const TIMEFRAME_OPTIONS = [
  { days: 7, label: '7 Days' },
  { days: 15, label: '15 Days' },
  { days: 30, label: '30 Days' },
];

export default function AiReport() {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [days, setDays] = useState(7);
  const [showTimeframePicker, setShowTimeframePicker] = useState(false);
  const { addToast } = useToast();
  const { isPro } = useSubscription();

  if (!isPro) return <ProUpgradeScreen feature="AI Report" />;

  const generate = useCallback(async (force = false, selectedDays = null) => {
    setLoading(true);
    try {
      const d = selectedDays || days;
      const params = new URLSearchParams();
      if (force) {
        params.set('force', 'true');
        params.set('days', String(d));
      }
      const url = `/report/generate?${params.toString()}`;
      const data = await fetchWithAuth(url);
      setReport(data.report);
      setGeneratedAt(data.generated_at);
    } catch (err) {
      if (err instanceof AuthError) return;
      addToast('Failed to generate report. Please try again.', 'error');
      console.error('[Report] Error:', err);
    } finally {
      setLoading(false);
    }
  }, [addToast, days]);

  // Auto-load cached report on mount (no days param = backend default)
  useEffect(() => {
    generate(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTimeframeSelect = (selectedDays) => {
    setDays(selectedDays);
    setShowTimeframePicker(false);
    generate(true, selectedDays);
  };

  const blocks = report ? parseReport(report) : [];

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 refractive-edge border-t-0 border-l-0 border-r-0 mb-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-emerald-900 italic">AI Report</h2>
          <p className="text-slate-500 text-[0.6875rem] uppercase tracking-[0.1em] mt-2 font-bold">
            {days}-Day Freeform Financial Analysis
          </p>
        </div>
        <div className="flex items-center gap-4 mr-4 md:mr-8">
          {generatedAt && (
            <div className="flex items-center gap-1.5 text-[0.6875rem] text-slate-400">
              <Calendar className="w-3 h-3" />
              Generated {new Date(generatedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
          )}
          <div className="relative">
            <button
              onClick={() => setShowTimeframePicker(prev => !prev)}
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-900 text-white text-[0.6875rem] uppercase font-bold tracking-[0.1em] hover:bg-emerald-800 transition-all disabled:opacity-50 rounded-none"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {report ? 'Regenerating...' : 'Generating...'}
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerate
                </>
              )}
            </button>

            {/* Timeframe picker dropdown */}
            {showTimeframePicker && !loading && (
              <div className="absolute right-0 top-full mt-2 z-50 bg-white border border-slate-200 shadow-lg p-2 flex gap-1.5">
                {TIMEFRAME_OPTIONS.map((opt) => (
                  <button
                    key={opt.days}
                    onClick={() => handleTimeframeSelect(opt.days)}
                    className={`px-4 py-2 text-[0.6875rem] uppercase font-bold tracking-[0.05em] transition-all whitespace-nowrap ${
                      days === opt.days
                        ? 'bg-emerald-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      {loading && !report && (
        <div className="flex flex-col items-center justify-center py-32 gap-6">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-emerald-200 rounded-full" />
            <div className="w-16 h-16 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin absolute inset-0" />
          </div>
          <div className="text-center">
            <p className="text-emerald-900 font-display text-lg italic">Analyzing your spending...</p>
            <p className="text-slate-500 text-[0.6875rem] uppercase tracking-[0.1em] mt-2 font-bold">
              AI is crunching {days} days of transaction data
            </p>
          </div>
        </div>
      )}

      {!loading && !report && (
        <div className="flex flex-col items-center justify-center py-32 gap-6">
          <div className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center">
            <Sparkles className="w-10 h-10 text-emerald-600" />
          </div>
          <div className="text-center max-w-md">
            <h3 className="text-xl font-display font-semibold text-emerald-900 italic mb-2">
              No Report Available
            </h3>
            <p className="text-slate-500 text-sm leading-relaxed">
              Add some transactions first, then your AI report will be generated automatically.
            </p>
          </div>
        </div>
      )}

      {report && (
        <div className={`max-w-4xl mx-auto ${loading ? 'opacity-50 pointer-events-none' : ''}`}>
          {blocks.map((block, i) => (
            <Fragment key={i}>
              {block.type === 'markdown' && <MarkdownBlock content={block.content} />}
              {block.type === 'chart' && <RenderChart spec={block.spec} />}
            </Fragment>
          ))}

          {/* Footer */}
          <div className="mt-12 mb-8 pt-6 border-t border-slate-200">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest text-center">
              AI-generated report · Data from last {days} days · Powered by KharchAI Intelligence
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
