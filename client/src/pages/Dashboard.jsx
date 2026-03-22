import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Area, AreaChart,
  ScatterChart, Scatter, ZAxis, ReferenceLine,
} from 'recharts';
import { ArrowUpRight, ArrowDownRight, Minus, RefreshCw, Sparkles } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { fetchWithAuth, AuthError, PlanError } from '../lib/api';
import { useEmailSync } from '../contexts/EmailSyncContext';
import { useToast } from '../contexts/ToastContext';
import { useSubscription } from '../contexts/SubscriptionContext';

const FALLBACK_COLORS = [
  '#059669', '#6366f1', '#f43f5e', '#f59e0b', '#3b82f6',
  '#ec4899', '#14b8a6', '#8b5cf6', '#ef4444', '#10b981',
  '#f97316', '#06b6d4', '#a855f7', '#84cc16', '#e11d48',
];

const getThisMonthDays = () => {
  const today = new Date();
  return today.getDate(); // days elapsed this month (1st = 1, etc.)
};

const TIME_FILTERS = [
  { label: '7D', value: 7 },
  { label: '15D', value: 15 },
  { label: '30D', value: 30 },
  { label: 'This Month', value: 'month' },
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);
  const [allProjections, setAllProjections] = useState(null); // { projections_7d, projections_15d, projections_30d }
  const [projLoading, setProjLoading] = useState(false);
  const { onSyncComplete } = useEmailSync();
  const { isPro } = useSubscription();
  const { addToast } = useToast();

  const loadData = async (d) => {
    setLoading(true);
    const apiDays = d === 'month' ? getThisMonthDays() : (d || effectiveDays);
    try {
      const response = await fetchWithAuth(`/dashboard?days=${apiDays}`);
      setData(response);
    } catch (error) {
      if (error instanceof AuthError) return; // redirect already handled
      addToast('Could not load dashboard data. Please try refreshing.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadProjections = async () => {
    setProjLoading(true);
    try {
      const response = await fetchWithAuth('/dashboard/projections');
      setAllProjections(response);
    } catch (error) {
      if (error instanceof AuthError) return;
      // Projections are optional — don't alarm the user
      setAllProjections(null);
    } finally {
      setProjLoading(false);
    }
  };

  useEffect(() => {
    loadData(days);
  }, [days]);

  // Load stored projections once on mount (Pro only)
  useEffect(() => {
    if (isPro) loadProjections();
  }, []);

  // Reload dashboard when email sync completes
  useEffect(() => {
    return onSyncComplete(() => {
      loadData();
      loadProjections();
    });
  }, [onSyncComplete]);

  const handleFilterChange = (value) => {
    setDays(value);
  };

  // Resolve 'month' to actual number of days for API calls
  const effectiveDays = days === 'month' ? getThisMonthDays() : days;

    const {
    total_expenses = 0,
    expense_trend = null,
    primary_currency = 'INR',
    spending_data = [],
    daily_trend = [],
    distribution = [],
    transaction_points = [],
  } = data || {};


  // Get projections for the currently selected timeframe
  const projections = useMemo(() => {
    if (!allProjections) return [];
    const key = `projections_${effectiveDays}d`;
    return allProjections[key] || [];
  }, [allProjections, days]);

  const combinedChartData = useMemo(() => {
    const actuals = (daily_trend || []).map(d => ({
      ...d,
      projected: null
    }));
    const futures = (projections || []).map(p => ({
      label: p.label,
      amount: null,
      projected: p.projected
    }));
    // Connect lines seamlessly so the projection line starts exactly where actual line ends
    if (actuals.length > 0 && futures.length > 0) {
      actuals[actuals.length - 1].projected = actuals[actuals.length - 1].amount;
    }
    return [...actuals, ...futures];
  }, [daily_trend, projections]);

  const locale = primary_currency === 'INR' ? 'en-IN' : 'en-US';
  const formatCurrency = (val) =>
    val.toLocaleString(locale, { style: 'currency', currency: primary_currency, maximumFractionDigits: 0 });

  // Scatter chart data — individual transactions plotted by date & amount
  const scatterData = useMemo(() => {
    if (!transaction_points || transaction_points.length === 0) return [];
    return transaction_points.map((tx, i) => ({
      id: i,
      dateLabel: new Date(tx.date).toLocaleDateString(locale, { month: 'short', day: 'numeric' }),
      timestamp: new Date(tx.date).getTime(),
      amount: tx.amount,
      merchant: tx.merchant,
      category: tx.category,
    }));
  }, [transaction_points, locale]);

  const avgSpend = useMemo(() => {
    if (scatterData.length === 0) return 0;
    return scatterData.reduce((sum, tx) => sum + tx.amount, 0) / scatterData.length;
  }, [scatterData]);

  if (loading && !data) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-none" />
      </div>
    );
  }

  // Determine trend display — null means no previous data
  const hasTrend = expense_trend != null;
  const trendLabel = hasTrend ? `${expense_trend >= 0 ? '+' : ''}${expense_trend}%` : null;
  const trendType = hasTrend ? (expense_trend > 0 ? 'up' : expense_trend < 0 ? 'down' : 'neutral') : null;

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-emerald-900 tracking-tight italic">
            Expense Overview
          </h2>
          <p className="uppercase tracking-[0.1em] text-[0.6875rem] text-slate-500 font-bold mt-2">
            Last Synchronized: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Time filter buttons */}
          <div className="flex items-center gap-0">
            <div className="flex items-center glass-panel refractive-edge">
              {TIME_FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => handleFilterChange(f.value)}
                  className={`px-4 py-2 uppercase text-[0.6875rem] font-bold tracking-[0.1em] transition-all ${
                    days === f.value
                      ? 'text-emerald-700 border-b-2 border-emerald-600/50 bg-white/60'
                      : 'text-slate-500 hover:text-emerald-900 hover:bg-white/30'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => { loadData(); loadProjections(); }}
            disabled={loading}
            className={`flex items-center gap-2 px-4 py-2 glass-panel refractive-edge uppercase text-[0.6875rem] font-bold tracking-[0.1em] text-slate-500 transition-all ${
              loading ? 'opacity-50 cursor-not-allowed' : 'hover:text-emerald-700 hover:bg-white/60'
            }`}
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="refractive-divider" />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        <KpiCard
          title={`Total Expenses (${days === 'month' ? 'This Month' : days + 'd'})`}
          value={formatCurrency(total_expenses)}
          trend={trendLabel}
          type={trendType}
          subtitle={hasTrend ? 'vs previous period' : 'not enough prior data to compare'}
        />
        <KpiCard
          title="Daily Average"
          value={formatCurrency(effectiveDays > 0 ? total_expenses / effectiveDays : 0)}
          trend={null}
          type={null}
          subtitle={`over ${effectiveDays} days`}
        />
        <KpiCard
          title="Categories"
          value={distribution.length}
          trend={null}
          type={null}
          subtitle="active this period"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-8">
        {/* Spending Trend (line chart) */}
        <div className="glass-panel refractive-edge p-8 md:p-10 flex flex-col h-[350px] md:h-[400px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="uppercase tracking-[0.1em] text-[0.6875rem] text-slate-500 font-bold">Spending Trend</h3>
            <span className="text-[0.6875rem] text-slate-400 font-mono">{days === 'month' ? 'This Month' : `Last ${days} days`}</span>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={combinedChartData}>
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="projGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: '#94a3b8' }}
                  dy={10}
                  minTickGap={20}
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} dx={-10} />
                <Tooltip
                  contentStyle={{ borderRadius: '0', border: '1px solid rgba(5,150,105,0.3)', background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(20px)', fontSize: '10px' }}
                  formatter={(value, name) => [formatCurrency(value), name === 'amount' ? 'Spent' : 'Projected']}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#trendGrad)"
                  dot={false}
                  activeDot={{ r: 4, fill: '#059669', stroke: '#064e3b', strokeWidth: 1 }}
                />
                {isPro && (
                  <Area
                    type="monotone"
                    dataKey="projected"
                    stroke="#94a3b8"
                    strokeWidth={2.5}
                    strokeDasharray="5 5"
                    fill="url(#projGrad)"
                    dot={false}
                    activeDot={{ r: 4, fill: '#94a3b8', stroke: '#f8fafc', strokeWidth: 1 }}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Transaction Outliers (scatter chart) */}
        <div className="glass-panel refractive-edge p-8 md:p-10 flex flex-col h-[350px] md:h-[400px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="uppercase tracking-[0.1em] text-[0.6875rem] text-slate-500 font-bold">Transaction Outliers</h3>
            <span className="text-[0.6875rem] text-slate-400 font-mono">{scatterData.length} transactions</span>
          </div>
          <div className="flex-1 min-h-0">
            {scatterData.length === 0 ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                <p className="text-xs font-mono">No transaction data for this period</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="timestamp"
                    type="number"
                    domain={['dataMin', 'dataMax']}
                    tickFormatter={(ts) => new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 9, fill: '#94a3b8' }}
                    minTickGap={30}
                    dy={10}
                  />
                  <YAxis
                    dataKey="amount"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    dx={-10}
                    tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}
                  />
                  <ZAxis dataKey="amount" range={[30, 120]} />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload;
                      return (
                        <div className="bg-white/90 backdrop-blur-md border border-emerald-600/30 px-4 py-3 shadow-lg rounded-none">
                          <p className="text-[9px] uppercase tracking-widest font-bold text-slate-400 mb-1">{pt.dateLabel}</p>
                          <p className="text-sm font-semibold text-emerald-900 leading-tight">{pt.merchant}</p>
                          <p className="text-[10px] text-slate-500 mb-2">{pt.category}</p>
                          <p className="text-lg font-mono font-bold text-emerald-900">
                            {formatCurrency(pt.amount)}
                          </p>
                        </div>
                      );
                    }}
                  />
                  {avgSpend > 0 && (
                    <ReferenceLine
                      y={avgSpend}
                      stroke="#f59e0b"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      label={{ position: 'insideTopLeft', value: `Avg: ${formatCurrency(avgSpend)}`, fill: '#f59e0b', fontSize: 10, fontWeight: 700 }}
                    />
                  )}
                  <Scatter data={scatterData} fill="#059669" fillOpacity={0.7} />
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        {/* Expense Breakdown Pie Chart */}
        <div className="lg:col-span-2 glass-panel refractive-edge p-8 md:p-10">
          <div className="flex items-center justify-between mb-6">
            <h3 className="uppercase tracking-[0.1em] text-[0.6875rem] text-slate-500 font-bold">Expense Breakdown</h3>
          </div>
          {/* Legend */}
          <div className="flex flex-wrap gap-x-4 gap-y-2 mb-4">
            {distribution.map((item, index) => (
              <div key={item.name} className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5"
                  style={{ backgroundColor: item.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length] }}
                />
                <span className="uppercase tracking-[0.1em] text-[0.6875rem] font-bold text-slate-500">{item.name}</span>
                <span className="text-[0.6875rem] text-slate-400 font-mono">{formatCurrency(item.value)}</span>
              </div>
            ))}
          </div>
          <div className="h-[250px] md:h-[300px] flex items-center justify-center">
            {distribution.length === 0 ? (
              <p className="text-slate-400 text-xs font-mono">No expense data for this period</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={110}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                  >
                    {distribution.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ borderRadius: '0', border: '1px solid rgba(5,150,105,0.3)', background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(20px)', fontSize: '11px' }}
                    formatter={(value) => formatCurrency(value)}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* AI Insight Card */}
        <div className="bg-emerald-900 p-8 flex flex-col justify-between text-white">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-emerald-300" />
              <h3 className="text-xl font-display italic text-white">AI Insight</h3>
            </div>
            {!isPro ? (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-emerald-100/70">
                  Upgrade to Pro to unlock AI-powered spending projections, weekly insights, and a chat assistant.
                </p>
              </div>
            ) : projections.length > 0 ? (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-emerald-100/90">
                  Based on your last {effectiveDays} days of spending, AI projects your expenses for the next {effectiveDays <= 15 ? 7 : 14} days.
                </p>
                <div className="border-t border-white/20 pt-3">
                  <p className="uppercase tracking-[0.1em] text-[0.6875rem] text-emerald-300/70 font-bold mb-1">Projected Total</p>
                  <p className="text-2xl font-display font-medium text-emerald-300">
                    {formatCurrency(projections.reduce((sum, p) => sum + p.projected, 0))}
                  </p>
                </div>
                <div className="border-t border-white/20 pt-3">
                  <p className="uppercase tracking-[0.1em] text-[0.6875rem] text-emerald-300/70 font-bold mb-1">Projected Daily Avg</p>
                  <p className="text-lg font-display font-medium text-emerald-300">
                    {formatCurrency(projections.reduce((sum, p) => sum + p.projected, 0) / (projections.length || 1))}
                  </p>
                </div>
              </div>
            ) : projLoading ? (
              <div className="flex items-center gap-2 text-sm text-emerald-100/70">
                <div className="animate-spin w-4 h-4 border-2 border-emerald-300 border-t-transparent rounded-none" />
                Loading projections...
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-emerald-100/70">
                Visit the Intelligence page to generate AI-powered projections. They'll appear here once ready.
              </p>
            )}
          </div>
          <button
            onClick={() => window.location.href = '/intelligence'}
            className="mt-6 w-full py-3 border border-white/20 uppercase text-[0.6875rem] font-bold tracking-[0.1em] text-white hover:bg-emerald-600 hover:border-emerald-600 transition-all"
          >
            {isPro ? 'View Full Analysis' : 'Upgrade to Pro'}
          </button>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, trend, type, subtitle }) {
  return (
    <div className="glass-panel refractive-edge p-6 hover:bg-white/60 transition-all cursor-default group">
      <p className="uppercase tracking-[0.1em] text-[0.6875rem] text-slate-500 font-bold mb-4 group-hover:text-emerald-700 transition-colors">
        {title}
      </p>
      <div className="flex items-end justify-between">
        <div>
          <h4 className="font-display text-[2.5rem] leading-tight text-emerald-900 font-medium">{value}</h4>
          {subtitle && <p className="text-[0.6875rem] text-slate-400 font-mono mt-1">{subtitle}</p>}
        </div>
        {trend != null && type != null && (
          <div className={`flex items-center gap-1 text-[0.6875rem] font-bold px-2 py-1 ${
            type === 'up' ? 'bg-red-50 text-[#ba1a1a]' :
            type === 'down' ? 'bg-emerald-50 text-emerald-600' :
            'bg-slate-50 text-slate-500'
          }`}>
            {type === 'up' && <ArrowUpRight className="w-3 h-3" />}
            {type === 'down' && <ArrowDownRight className="w-3 h-3" />}
            {type === 'neutral' && <Minus className="w-3 h-3" />}
            {trend}
          </div>
        )}
      </div>
    </div>
  );
}
