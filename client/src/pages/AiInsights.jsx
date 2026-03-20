import { useState, useEffect, useCallback } from 'react';
import { BrainCircuit, TrendingUp, TrendingDown, AlertCircle, Loader2, RefreshCw, Zap, Lightbulb, BarChart3 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import ReactMarkdown from 'react-markdown';
import { fetchWithAuth } from '../lib/api';

const PROJECTION_TABS = [
  { key: '7d', label: '7 Day' },
  { key: '15d', label: '15 Day' },
  { key: '30d', label: '30 Day' },
];

function ProjectionTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-pure-black text-surface px-4 py-2.5 border border-primary/30 text-xs">
      <p className="font-bold mb-1">{label}</p>
      <p className="font-mono text-primary">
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

  const fetchInsight = useCallback(async (force = false) => {
    try {
      const url = force ? '/intelligence?force=true' : '/intelligence';
      const data = await fetchWithAuth(url);
      setInsight(data);
    } catch (err) {
      console.error("Failed to load insights:", err);
    }
  }, []);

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
    strong: ({node, ...props}) => <strong className="font-semibold text-pure-black" {...props} />,
    em: ({node, ...props}) => <em className="italic text-primary" {...props} />,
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-2 border-pure-black pb-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-pure-black italic">Intelligence Core</h2>
          <p className="text-text-muted text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 font-medium">Automated Financial Analysis</p>
        </div>
        <button
          onClick={handleRegenerate}
          disabled={regenerating || loading}
          className="flex items-center gap-2 px-4 py-2 border-2 border-pure-black text-[10px] uppercase font-bold tracking-widest hover:bg-pure-black hover:text-surface transition-all disabled:opacity-50 w-fit"
        >
          <RefreshCw className={`w-3 h-3 ${regenerating ? 'animate-spin' : ''}`} />
          {regenerating ? 'Regenerating...' : 'Regenerate'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Summary Card */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface border-2 border-pure-black p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <BrainCircuit className="w-24 h-24" />
            </div>

            <h3 className="text-xs uppercase tracking-widest font-bold mb-6 flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-primary" />
              AI Summary
            </h3>

            <div className="space-y-6 relative z-10">
              {loading ? (
                <div className="py-12 flex flex-col items-center justify-center text-text-muted gap-4">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  <p className="text-xs uppercase tracking-widest font-bold animate-pulse">Running AI Analysis...</p>
                </div>
              ) : (
                <>
                  <div className="text-sm md:text-base font-medium leading-relaxed text-pure-black">
                    <ReactMarkdown
                      components={{
                        h3: ({node, ...props}) => <h3 className="text-lg font-display font-bold mt-8 mb-3 text-primary" {...props} />,
                        h4: ({node, ...props}) => <h4 className="text-md font-display font-bold mt-6 mb-2" {...props} />,
                        strong: ({node, ...props}) => <strong className="font-bold text-primary italic" {...props} />,
                        p: ({node, ...props}) => <p className="mb-4" {...props} />,
                        ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-4 space-y-1" {...props} />,
                        li: ({node, ...props}) => <li {...props} />
                      }}
                    >
                      {summaryData.summaryText}
                    </ReactMarkdown>
                  </div>

                  <div className="pt-6 border-t border-border-color flex flex-wrap gap-8">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-text-muted mb-1">Analysis Period</p>
                      <p className="text-sm font-medium">{analysisPeriod}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-text-muted mb-1">Confidence Score</p>
                      <p className="text-sm font-medium">{insight ? 'High (AI Verified)' : '—'}</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Key Driver & Recommendation — Full-width stacked cards */}
          <div className="space-y-6">
            {/* Key Driver */}
            <div className="bg-surface border-2 border-pure-black relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-primary" />
              <div className="p-8 md:p-10 pl-10 md:pl-12">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 flex items-center justify-center bg-primary text-surface">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-[10px] uppercase tracking-[0.2em] font-bold text-text-muted">Key Driver</h4>
                    <p className="text-[9px] uppercase tracking-wider text-text-muted/60">What drove your spending this week</p>
                  </div>
                </div>
                {loading ? (
                  <div className="py-10 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                ) : (
                  <>
                    <h3 className="text-xl md:text-2xl font-display font-bold text-pure-black mb-5 leading-tight">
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
            <div className="bg-pure-black text-surface relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-primary" />
              <div className="p-8 md:p-10 pl-10 md:pl-12">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 flex items-center justify-center bg-primary text-pure-black">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-[10px] uppercase tracking-[0.2em] font-bold text-surface/60">Recommendation</h4>
                    <p className="text-[9px] uppercase tracking-wider text-surface/40">AI-generated action item for next week</p>
                  </div>
                </div>
                {loading ? (
                  <div className="py-10 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                ) : (
                  <>
                    <h3 className="text-xl md:text-2xl font-display font-bold text-surface mb-5 leading-tight">
                      {summaryData.recommendationName}
                    </h3>
                    <div className="text-sm text-surface/80 leading-[1.9] max-w-2xl">
                      <ReactMarkdown components={{
                        p: ({node, ...props}) => <p className="mb-3 last:mb-0" {...props} />,
                        strong: ({node, ...props}) => <strong className="font-semibold text-primary" {...props} />,
                        em: ({node, ...props}) => <em className="italic text-primary" {...props} />,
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
          <div className="bg-surface border-2 border-pure-black">
            {/* Header + Tabs */}
            <div className="p-8 pb-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 flex items-center justify-center bg-pure-black text-primary">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-[10px] uppercase tracking-[0.2em] font-bold text-text-muted">Expense Projection</h4>
                    <p className="text-[9px] uppercase tracking-wider text-text-muted/60">AI-predicted spending for upcoming days</p>
                  </div>
                </div>

                {/* Timeframe tabs */}
                <div className="flex border-2 border-pure-black">
                  {PROJECTION_TABS.map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => setProjTab(tab.key)}
                      className={`px-4 py-1.5 text-[10px] uppercase font-bold tracking-widest transition-all ${
                        projTab === tab.key
                          ? 'bg-pure-black text-surface'
                          : 'bg-surface text-text-main hover:bg-background-light'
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
                    <p className="text-[10px] uppercase font-bold text-text-muted mb-0.5">Projected Total</p>
                    <p className="text-lg font-mono font-bold text-pure-black">
                      {projTotal.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-text-muted mb-0.5">Daily Average</p>
                    <p className="text-lg font-mono font-bold text-text-main">
                      {projAvg.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-text-muted mb-0.5">Peak Day</p>
                    <p className="text-lg font-mono font-bold text-red-600">
                      {projMax.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Chart */}
            <div className="px-4 pb-6">
              {loading ? (
                <div className="h-[280px] flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : projectionData.length === 0 ? (
                <div className="h-[280px] flex flex-col items-center justify-center text-text-muted gap-2">
                  <BarChart3 className="w-8 h-8 opacity-30" />
                  <p className="text-xs">No projection data available. Regenerate insights to generate forecasts.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={projectionData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="projGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0ed89f" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#0ed89f" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#8D939C', fontFamily: 'IBM Plex Mono' }}
                      axisLine={{ stroke: '#E5E7EB' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#8D939C', fontFamily: 'IBM Plex Mono' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(1)}k` : v}
                    />
                    <Tooltip content={<ProjectionTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="projected"
                      stroke="#0ed89f"
                      strokeWidth={2.5}
                      fill="url(#projGradient)"
                      dot={{ r: 4, fill: '#0ed89f', stroke: '#fff', strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: '#0ed89f', stroke: '#0B0C10', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Trend Sidebar */}
        <div className="space-y-6">
          <div className={`p-8 border-2 border-pure-black flex flex-col justify-between h-full ${summaryData.isUp === true ? 'bg-red-50' : summaryData.isUp === false ? 'bg-green-50' : 'bg-background-light'}`}>
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xs uppercase tracking-widest font-bold">Weekly Trend</h3>
                {summaryData.isUp === true && <TrendingUp className="w-6 h-6 text-red-600" />}
                {summaryData.isUp === false && <TrendingDown className="w-6 h-6 text-green-600" />}
                {summaryData.isUp === null && <TrendingUp className="w-6 h-6 text-text-muted opacity-50" />}
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-text-muted uppercase tracking-wider">Expenses are</p>
                <div className="flex items-baseline gap-2">
                  <span className={`text-4xl font-display font-bold ${summaryData.isUp === true ? 'text-red-600' : summaryData.isUp === false ? 'text-green-600' : 'text-text-muted'}`}>
                    {summaryData.percentageChange}
                  </span>
                  <span className="text-xl font-display italic">{summaryData.isUp === true ? 'UP' : summaryData.isUp === false ? 'DOWN' : ''}</span>
                </div>
                <p className="text-[10px] text-text-muted uppercase font-bold tracking-widest mt-2">Vs. Previous Week</p>
              </div>
            </div>

            <div className="mt-12 pt-6 border-t border-pure-black/10">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-[10px] uppercase font-bold text-text-muted">Current</p>
                  <p className="text-lg font-bold">{summaryData.totalExpenses}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase font-bold text-text-muted">Previous</p>
                  <p className="text-sm font-medium opacity-60">{summaryData.previousWeekExpenses}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-pure-black p-6 text-surface">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="w-4 h-4 text-primary" />
              <h4 className="text-[10px] uppercase tracking-widest font-bold">System Note</h4>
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
