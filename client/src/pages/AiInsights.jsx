import { BrainCircuit, TrendingUp, TrendingDown, AlertCircle } from 'lucide-react';

export default function AiInsights() {
  // Placeholder data for the summary
  const summaryData = {
    totalExpenses: "$12,450.00",
    previousWeekExpenses: "$10,200.00",
    isUp: true,
    percentageChange: "22.1%",
    summaryText: "Based on the current week's ledger entries, your overall expenditure has seen a notable increase. This is primarily driven by a surge in 'Travel' and 'High-End Dining' categories. While your 'Utilities' remain stable, the discretionary spending in the hospitality sector is currently exceeding the projected Q1 benchmarks. We recommend a review of the upcoming weekend's scheduled events to mitigate further variance from the budget."
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-2 border-pure-black pb-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-pure-black italic">Intelligence Core</h2>
          <p className="text-text-muted text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 font-medium">Automated Financial Analysis</p>
        </div>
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
              <p className="text-lg md:text-xl font-display leading-relaxed text-pure-black italic">
                "{summaryData.summaryText}"
              </p>
              
              <div className="pt-6 border-t border-border-color flex flex-wrap gap-8">
                <div>
                  <p className="text-[10px] uppercase font-bold text-text-muted mb-1">Analysis Period</p>
                  <p className="text-sm font-medium">Mar 09 — Mar 16, 2026</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-text-muted mb-1">Confidence Score</p>
                  <p className="text-sm font-medium">94% Accurate</p>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Breakdown Placeholder */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-background-light border-2 border-pure-black p-6">
              <h4 className="text-[10px] uppercase tracking-widest font-bold mb-4">Key Driver</h4>
              <p className="text-sm font-medium mb-2">Hospitality & Travel</p>
              <p className="text-[11px] text-text-muted leading-relaxed">
                The primary contributor to this week's variance is the 'Grand Hyatt Tokyo' transaction, which accounts for 40% of the total weekly outflow.
              </p>
            </div>
            <div className="bg-background-light border-2 border-pure-black p-6">
              <h4 className="text-[10px] uppercase tracking-widest font-bold mb-4">Recommendation</h4>
              <p className="text-sm font-medium mb-2">Budget Reallocation</p>
              <p className="text-[11px] text-text-muted leading-relaxed">
                Consider shifting $2,000 from the 'Miscellaneous' buffer to cover the hospitality overage without impacting the primary operational funds.
              </p>
            </div>
          </div>
        </div>

        {/* Trend Sidebar */}
        <div className="space-y-6">
          <div className={`p-8 border-2 border-pure-black flex flex-col justify-between h-full ${summaryData.isUp ? 'bg-red-50' : 'bg-green-50'}`}>
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xs uppercase tracking-widest font-bold">Weekly Trend</h3>
                {summaryData.isUp ? (
                  <TrendingUp className="w-6 h-6 text-red-600" />
                ) : (
                  <TrendingDown className="w-6 h-6 text-green-600" />
                )}
              </div>
              
              <div className="space-y-2">
                <p className="text-sm font-medium text-text-muted uppercase tracking-wider">Expenses are</p>
                <div className="flex items-baseline gap-2">
                  <span className={`text-4xl font-display font-bold ${summaryData.isUp ? 'text-red-600' : 'text-green-600'}`}>
                    {summaryData.percentageChange}
                  </span>
                  <span className="text-xl font-display italic">{summaryData.isUp ? 'UP' : 'DOWN'}</span>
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
