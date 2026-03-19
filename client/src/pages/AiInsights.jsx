import { useState, useEffect, useCallback } from 'react';
import { BrainCircuit, TrendingUp, TrendingDown, AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { fetchWithAuth } from '../lib/api';

export default function AiInsights() {
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [insight, setInsight] = useState(null);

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

  // Markdown renderers for inline text (key driver / recommendation cards)
  const inlineMarkdown = {
    p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
    strong: ({node, ...props}) => <strong className="font-bold text-pure-black" {...props} />,
    em: ({node, ...props}) => <em className="italic" {...props} />,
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
              Executive Summary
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

          {/* Detailed Breakdown Placeholder */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-background-light border-2 border-pure-black p-6">
              <h4 className="text-[10px] uppercase tracking-widest font-bold mb-4">Key Driver</h4>
              {loading ? (
                <div className="h-16 flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin text-text-muted/50" /></div>
              ) : (
                <>
                  <p className="text-sm font-medium mb-2">{summaryData.keyDriverName}</p>
                  <div className="text-[11px] text-text-muted leading-relaxed">
                    <ReactMarkdown components={inlineMarkdown}>
                      {summaryData.keyDriverDesc}
                    </ReactMarkdown>
                  </div>
                </>
              )}
            </div>
            <div className="bg-background-light border-2 border-pure-black p-6">
              <h4 className="text-[10px] uppercase tracking-widest font-bold mb-4">Recommendation</h4>
              {loading ? (
                <div className="h-16 flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin text-text-muted/50" /></div>
              ) : (
                <>
                  <p className="text-sm font-medium mb-2">{summaryData.recommendationName}</p>
                  <div className="text-[11px] text-text-muted leading-relaxed">
                    <ReactMarkdown components={inlineMarkdown}>
                      {summaryData.recommendationDesc}
                    </ReactMarkdown>
                  </div>
                </>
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
              This summary is generated by the Intelligence Core. Real-time data synchronization is active.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
