import { useState, useEffect, useCallback } from 'react';
import { BrainCircuit, TrendingUp, TrendingDown, AlertCircle, Loader2, RefreshCw, Zap, Lightbulb, BarChart3 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import ReactMarkdown from 'react-markdown';
import { fetchWithAuth, AuthError } from '../lib/api';
import { useToast } from '../contexts/ToastContext';

const PROJECTION_TABS = [
  { key: '7d', label: '7 Day' },
  { key: '15d', label: '15 Day' },
  { key: '30d', label: '30 Day' },
];

function ProjectionTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-emerald-900 text-white px-4 py-2.5 refractive-edge text-xs rounded-none">
      <p className="font-bold mb-1">{label}</p>
      <p className="font-mono text-primary-fixed">
        {payload[0].value.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
      </p>
    </div>
  );
}

export default function AiInsights() {
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [insight, setInsight] = useState(null);
  const [projTab, setProjTab] = useState('7d');
  const { addToast } = useToast();

  const fetchInsight = useCallback(async (force = false) => {
    try {
      const url = force ? '/intelligence?force=true' : '/intelligence';
      const data = await fetchWithAuth(url);
      setInsight(data);
    } catch (err) {
      if (err instanceof AuthError) return;
      addToast(force ? 'Could not regenerate insights. Please try again.' : 'Could not load AI insights.', 'error');
    }
  }, [addToast]);

  useEffect(() => {
    fetchInsight().finally(() => setLoading(false));
  }, [fetchInsight]);

  const handleRegenerate = async () => {
    setRegenerating(true);
    await fetchInsight(true);
    setRegenerating(false);
  };

  // Markdown renderers for card body text
  const cardMarkdown = {
    p: ({node, ...props}) => <p className="mb-3 last:mb-0" {...props} />,
    strong: ({node, ...props}) => <strong className="font-semibold text-emerald-900" {...props} />,
    em: ({node, ...props}) => <em className="italic text-emerald-700" {...props} />,
    ul: ({node, ...props}) => <ul className="list-disc pl-4 mb-3 space-y-1" {...props} />,
    li: ({node, ...props}) => <li {...props} />,
  };

  // Map API response or use fallbacks
  const summaryData = {
    totalExpenses: insight?.total_expenses != null ? insight.total_expenses.toLocaleString('en-IN', { style: 'currency', currency: 'INR' }) : "—",
    previousWeekExpenses: insight?.previous_week_expenses != null ? insight.previous_week_expenses.toLocaleString('en-IN', { style: 'currency', currency: 'INR' }) : "—",
    isUp: insight?.is_up,
    percentageChange: insight?.percentage_change || "—",
    summaryText: insight?.summary_text || "Not enough data to analyze current spending patterns. Keep syncing your transactions to unlock AI-powered executive financial summaries.",
    keyDriverName: insight?.key_driver_name || "—",
    keyDriverDesc: insight?.key_driver_desc || "Waiting for sufficient transaction data to identify primary spending drivers.",
    recommendationName: insight?.recommendation_name || "—",
    recommendationDesc: insight?.recommendation_desc || "AI recommendations will appear here once enough spending history is established."
  };

  // Projection data for active tab
  const projectionData = insight?.[`projections_${projTab}`] || [];
  const projTotal = projectionData.reduce((s, p) => s + (p.projected || 0), 0);
  const projAvg = projectionData.length > 0 ? projTotal / projectionData.length : 0;
  const projMax = projectionData.length > 0 ? Math.max(...projectionData.map(p => p.projected || 0)) : 0;

  // Format analysis period based on week_start_date
  let analysisPeriod = "—";
  if (insight?.week_start_date) {
    const start = new Date(insight.week_start_date);
    const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
    const options = { month: 'short', day: 'numeric' };
    analysisPeriod = `${start.toLocaleDateString('en-US', options)} — ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 refractive-edge border-t-0 border-l-0 border-r-0">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-emerald-900 italic">Intelligence Core</h2>
          <p className="text-slate-500 text-[0.6875rem] uppercase tracking-[0.1em] mt-2 font-bold">Automated Financial Analysis</p>
        </div>
        <button
          onClick={handleRegenerate}
          disabled={regenerating || loading}
          className="flex items-center gap-2 px-4 py-2 text-[0.6875rem] uppercase font-bold tracking-[0.1em] text-slate-500 hover:text-emerald-900 transition-all disabled:opacity-50 w-fit rounded-none"
        >
          <RefreshCw className={`w-3 h-3 ${regenerating ? 'animate-spin' : ''}`} />
          {regenerating ? 'Regenerating...' : 'Regenerate'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Summary Card */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel refractive-edge p-8 md:p-10 relative overflow-hidden rounded-none">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <BrainCircuit className="w-24 h-24 text-emerald-900" />
            </div>

            <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500 mb-6 flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-emerald-700" />
              AI Summary
            </h3>

            <div className="space-y-6 relative z-10">
              {loading ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-4">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-700" />
                  <p className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold animate-pulse">Running AI Analysis...</p>
                </div>
              ) : (
                <>
                  <div className="font-display text-xl leading-relaxed text-emerald-900">
                    <ReactMarkdown
                      components={{
                        h3: ({node, ...props}) => <h3 className="text-lg font-display font-bold mt-8 mb-3 text-emerald-700" {...props} />,
                        h4: ({node, ...props}) => <h4 className="text-md font-display font-bold mt-6 mb-2 text-emerald-900" {...props} />,
                        strong: ({node, ...props}) => <strong className="font-bold text-emerald-700 italic" {...props} />,
                        p: ({node, ...props}) => <p className="mb-4" {...props} />,
                        ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-4 space-y-1" {...props} />,
                        li: ({node, ...props}) => <li {...props} />
                      }}
                    >
                      {summaryData.summaryText}
                    </ReactMarkdown>
                  </div>

                  <div className="pt-6 refractive-divider mt-6"></div>
                  <div className="flex flex-wrap gap-8">
                    <div>
                      <p className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em] mb-1">Analysis Period</p>
                      <p className="text-sm font-medium text-emerald-900">{analysisPeriod}</p>
                    </div>
                    <div>
                      <p className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em] mb-1">Confidence Score</p>
                      <p className="text-sm font-medium text-emerald-900">{insight ? 'High (AI Verified)' : '—'}</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Key Driver & Recommendation — Full-width stacked cards */}
          <div className="space-y-6">
            {/* Key Driver */}
            <div className="glass-panel refractive-edge relative overflow-hidden rounded-none">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-700" />
              <div className="p-8 md:p-10 pl-10 md:pl-12">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 flex items-center justify-center bg-emerald-700 text-white rounded-none">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500">Key Driver</h4>
                    <p className="text-[9px] uppercase tracking-wider text-slate-500/60">What drove your spending this week</p>
                  </div>
                </div>
                {loading ? (
                  <div className="py-10 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-emerald-700" /></div>
                ) : (
                  <>
                    <h3 className="text-xl md:text-2xl font-display font-bold text-emerald-900 mb-5 leading-tight">
                      {summaryData.keyDriverName}
                    </h3>
                    <div className="text-sm text-text-main leading-[1.9] max-w-2xl">
                      <ReactMarkdown components={cardMarkdown}>
                        {summaryData.keyDriverDesc}
                      </ReactMarkdown>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Recommendation */}
            <div className="bg-emerald-900 text-white relative overflow-hidden rounded-none">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-primary" />
              <div className="p-8 md:p-10 pl-10 md:pl-12">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 flex items-center justify-center bg-primary text-white rounded-none">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-white/60">Recommendation</h4>
                    <p className="text-[9px] uppercase tracking-wider text-white/40">AI-generated action item for next week</p>
                  </div>
                </div>
                {loading ? (
                  <div className="py-10 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                ) : (
                  <>
                    <h3 className="text-xl md:text-2xl font-display font-bold text-white mb-5 leading-tight">
                      {summaryData.recommendationName}
                    </h3>
                    <div className="text-sm text-white/80 leading-[1.9] max-w-2xl">
                      <ReactMarkdown components={{
                        p: ({node, ...props}) => <p className="mb-3 last:mb-0" {...props} />,
                        strong: ({node, ...props}) => <strong className="font-semibold text-primary-fixed" {...props} />,
                        em: ({node, ...props}) => <em className="italic text-primary-fixed" {...props} />,
                        ul: ({node, ...props}) => <ul className="list-disc pl-4 mb-3 space-y-1" {...props} />,
                        li: ({node, ...props}) => <li {...props} />,
                      }}>
                        {summaryData.recommendationDesc}
                      </ReactMarkdown>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Expense Projections */}
          <div className="glass-panel refractive-edge rounded-none">
            {/* Header + Tabs */}
            <div className="p-8 pb-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 flex items-center justify-center bg-emerald-900 text-primary-fixed rounded-none">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500">Expense Projection</h4>
                    <p className="text-[9px] uppercase tracking-wider text-slate-500/60">AI-predicted spending for upcoming days</p>
                  </div>
                </div>

                {/* Timeframe tabs */}
                <div className="flex refractive-edge rounded-none">
                  {PROJECTION_TABS.map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => setProjTab(tab.key)}
                      className={`px-4 py-1.5 text-[0.6875rem] uppercase font-bold tracking-[0.1em] transition-all rounded-none ${
                        projTab === tab.key
                          ? 'bg-emerald-900 text-white'
                          : 'bg-white/40 text-text-main hover:bg-white/60'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary stats */}
              {!loading && projectionData.length > 0 && (
                <div className="flex flex-wrap gap-6 mb-6">
                  <div>
                    <p className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em] mb-0.5">Projected Total</p>
                    <p className="text-lg font-mono font-bold text-emerald-900">
                      {projTotal.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em] mb-0.5">Daily Average</p>
                    <p className="text-lg font-mono font-bold text-text-main">
                      {projAvg.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em] mb-0.5">Peak Day</p>
                    <p className="text-lg font-mono font-bold text-red-600">
                      {projMax.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Chart */}
            <div className="px-4 pb-6">
              {/* Chart removed per user request. Only numbers are retained above. */}
            </div>
          </div>
        </div>

        {/* Trend Sidebar */}
        <div className="space-y-6">
          <div className={`glass-panel refractive-edge p-8 flex flex-col justify-between h-full rounded-none ${summaryData.isUp === true ? 'bg-red-50/40' : summaryData.isUp === false ? 'bg-emerald-50/40' : ''}`}>
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500">Weekly Trend</h3>
                {summaryData.isUp === true && <TrendingUp className="w-6 h-6 text-red-600" />}
                {summaryData.isUp === false && <TrendingDown className="w-6 h-6 text-emerald-700" />}
                {summaryData.isUp === null && <TrendingUp className="w-6 h-6 text-slate-500 opacity-50" />}
              </div>

              <div className="space-y-2">
                <p className="text-[0.6875rem] font-bold text-slate-500 uppercase tracking-[0.1em]">Expenses are</p>
                <div className="flex items-baseline gap-2">
                  <span className={`text-4xl font-display font-bold ${summaryData.isUp === true ? 'text-red-600' : summaryData.isUp === false ? 'text-emerald-700' : 'text-slate-500'}`}>
                    {summaryData.percentageChange}
                  </span>
                  <span className="text-xl font-display italic text-emerald-900">{summaryData.isUp === true ? 'UP' : summaryData.isUp === false ? 'DOWN' : ''}</span>
                </div>
                <p className="text-[0.6875rem] text-slate-500 uppercase font-bold tracking-[0.1em] mt-2">Vs. Previous Week</p>
              </div>
            </div>

            <div className="mt-12 pt-6">
              <div className="refractive-divider mb-6"></div>
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Current</p>
                  <p className="text-lg font-bold text-emerald-900">{summaryData.totalExpenses}</p>
                </div>
                <div className="text-right">
                  <p className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Previous</p>
                  <p className="text-sm font-medium opacity-60">{summaryData.previousWeekExpenses}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-emerald-900 p-6 text-white rounded-none">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="w-4 h-4 text-primary-fixed" />
              <h4 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold">System Note</h4>
            </div>
            <p className="text-[11px] leading-relaxed opacity-80">
              Projections are AI-generated based on your historical spending patterns. Actual expenses may vary.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
