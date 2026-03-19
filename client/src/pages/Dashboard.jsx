import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Area, AreaChart,
} from 'recharts';
import { ArrowUpRight, ArrowDownRight, Minus, RefreshCw, Sparkles } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useEmailSync } from '../contexts/EmailSyncContext';

const FALLBACK_COLORS = [
  '#0ed89f', '#6366f1', '#f43f5e', '#f59e0b', '#3b82f6',
  '#ec4899', '#14b8a6', '#8b5cf6', '#ef4444', '#10b981',
  '#f97316', '#06b6d4', '#a855f7', '#84cc16', '#e11d48',
];

const TIME_FILTERS = [
  { label: '7D', value: 7 },
  { label: '15D', value: 15 },
  { label: '30D', value: 30 },
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);
  const [allProjections, setAllProjections] = useState(null); // { projections_7d, projections_15d, projections_30d }
  const [projLoading, setProjLoading] = useState(false);
  const { onSyncComplete } = useEmailSync();

  const loadData = async (d = days) => {
    setLoading(true);
    try {
      const response = await fetchWithAuth(`/dashboard?days=${d}`);
      setData(response);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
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
      console.error('Failed to load stored projections:', error);
      setAllProjections(null);
    } finally {
      setProjLoading(false);
    }
  };

  useEffect(() => {
    loadData(days);
  }, [days]);

  // Load stored projections once on mount
  useEffect(() => {
    loadProjections();
  }, []);

  // Reload dashboard when email sync completes
  useEffect(() => {
    return onSyncComplete(() => {
      loadData();
      loadProjections();
    });
  }, [onSyncComplete]);

  const handleFilterChange = (newDays) => {
    setDays(newDays);
  };

  // Get projections for the currently selected timeframe
  const projections = useMemo(() => {
    if (!allProjections) return [];
    const key = `projections_${days}d`;
    return allProjections[key] || [];
  }, [allProjections, days]);

  // Merge spending data + AI projections for the projection chart
  const projectionChartData = useMemo(() => {
    if (!data) return [];
    const actual = (data.spending_data || []).map(p => ({
      label: p.label,
      actual: p.actual,
      projected: null,
    }));
    const projected = (projections || []).map(p => ({
      label: p.label,
      actual: null,
      projected: p.projected,
    }));
    // Bridge: last actual point also gets projected value for continuity
    if (actual.length > 0 && projected.length > 0) {
      actual[actual.length - 1].projected = actual[actual.length - 1].actual;
    }
    return [...actual, ...projected];
  }, [data, projections]);

  if (loading && !data) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const {
    total_expenses = 0,
    expense_trend = null,
    primary_currency = 'INR',
    spending_data = [],
    daily_trend = [],
    distribution = [],
  } = data || {};

  const locale = primary_currency === 'INR' ? 'en-IN' : 'en-US';
  const formatCurrency = (val) =>
    val.toLocaleString(locale, { style: 'currency', currency: primary_currency, maximumFractionDigits: 0 });

  // Determine trend display — null means no previous data
  const hasTrend = expense_trend != null;
  const trendLabel = hasTrend ? `${expense_trend >= 0 ? '+' : ''}${expense_trend}%` : null;
  const trendType = hasTrend ? (expense_trend > 0 ? 'up' : expense_trend < 0 ? 'down' : 'neutral') : null;

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-2 border-pure-black pb-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-pure-black tracking-tight italic">
            Expense Overview
          </h2>
          <p className="text-text-muted text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 font-medium">
            Last Synchronized: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Time filter buttons */}
          <div className="flex items-center gap-2">
            <div className="flex items-center border-2 border-pure-black">
              {TIME_FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => handleFilterChange(f.value)}
                  className={`px-4 py-2 text-[10px] uppercase font-bold tracking-widest transition-all ${
                    days === f.value
                      ? 'bg-pure-black text-surface'
                      : 'bg-surface text-pure-black hover:bg-background-light'
                  } ${f.value !== 7 ? 'border-l-2 border-pure-black' : ''}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => { loadData(); loadProjections(); }}
            disabled={loading}
            className={`flex items-center gap-2 px-4 py-2 border-2 border-pure-black text-[10px] uppercase font-bold tracking-widest transition-all ${
              loading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-pure-black hover:text-surface'
            }`}
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        <KpiCard
          title={`Total Expenses (${days}d)`}
          value={formatCurrency(total_expenses)}
          trend={trendLabel}
          type={trendType}
          subtitle={hasTrend ? 'vs previous period' : 'not enough prior data to compare'}
        />
        <KpiCard
          title="Daily Average"
          value={formatCurrency(days > 0 ? total_expenses / days : 0)}
          trend={null}
          type={null}
          subtitle={`over ${days} days`}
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
        {/* Expense Projection (AI-powered) */}
        <div className="bg-surface border-2 border-pure-black p-6 flex flex-col h-[350px] md:h-[400px]">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <h3 className="text-xs uppercase tracking-widest font-bold">Expense Projection</h3>
              {projLoading && (
                <div className="animate-spin w-3 h-3 border-2 border-primary border-t-transparent rounded-full" />
              )}
              {!projLoading && projections.length > 0 && (
                <span className="flex items-center gap-1 text-[9px] px-2 py-0.5 bg-primary/10 text-primary font-bold rounded-full">
                  <Sparkles className="w-3 h-3" /> AI
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 text-[9px] font-bold uppercase">
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-pure-black inline-block" /> Actual</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-primary inline-block opacity-60" style={{ borderTop: '2px dashed' }} /> Projected</span>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            {projectionChartData.length === 0 && !projLoading ? (
              <div className="h-full flex items-center justify-center text-text-muted text-xs font-mono">
                Visit Intelligence to generate projections
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={projectionChartData}>
                  <defs>
                    <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#000000" stopOpacity={0.1} />
                      <stop offset="95%" stopColor="#000000" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="projGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ed89f" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#0ed89f" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 9, fill: '#999' }}
                    dy={10}
                    interval={days <= 7 ? 0 : days <= 15 ? 1 : 3}
                  />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#999' }} dx={-10} />
                  <Tooltip
                    contentStyle={{ borderRadius: '0', border: '2px solid #000', fontSize: '10px' }}
                    formatter={(value, name) => [
                      value != null ? formatCurrency(value) : '—',
                      name === 'actual' ? 'Actual' : 'Projected',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    stroke="#000"
                    strokeWidth={2}
                    fill="url(#actualGrad)"
                    dot={false}
                    connectNulls={false}
                    name="actual"
                  />
                  <Area
                    type="monotone"
                    dataKey="projected"
                    stroke="#0ed89f"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    fill="url(#projGrad)"
                    dot={false}
                    connectNulls={false}
                    name="projected"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Spending Trend (line chart) */}
        <div className="bg-surface border-2 border-pure-black p-6 flex flex-col h-[350px] md:h-[400px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xs uppercase tracking-widest font-bold">Spending Trend</h3>
            <span className="text-[10px] text-text-muted font-mono">Last {days} days</span>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily_trend}>
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ed89f" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0ed89f" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: '#999' }}
                  dy={10}
                  interval={days <= 7 ? 0 : days <= 15 ? 1 : 3}
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#999' }} dx={-10} />
                <Tooltip
                  contentStyle={{ borderRadius: '0', border: '2px solid #000', fontSize: '10px' }}
                  formatter={(value) => [formatCurrency(value), 'Spent']}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="#0ed89f"
                  strokeWidth={2.5}
                  fill="url(#trendGrad)"
                  dot={false}
                  activeDot={{ r: 4, fill: '#0ed89f', stroke: '#000', strokeWidth: 1 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        {/* Expense Breakdown Pie Chart */}
        <div className="lg:col-span-2 bg-surface border-2 border-pure-black p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xs uppercase tracking-widest font-bold">Expense Breakdown</h3>
          </div>
          {/* Legend */}
          <div className="flex flex-wrap gap-x-4 gap-y-2 mb-4">
            {distribution.map((item, index) => (
              <div key={item.name} className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: item.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length] }}
                />
                <span className="text-[9px] uppercase font-bold">{item.name}</span>
                <span className="text-[9px] text-text-muted font-mono">{formatCurrency(item.value)}</span>
              </div>
            ))}
          </div>
          <div className="h-[250px] md:h-[300px] flex items-center justify-center">
            {distribution.length === 0 ? (
              <p className="text-text-muted text-xs font-mono">No expense data for this period</p>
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
                    contentStyle={{ borderRadius: '0', border: '2px solid #000', fontSize: '11px' }}
                    formatter={(value) => formatCurrency(value)}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* AI Insight Card */}
        <div className="bg-pure-black p-8 flex flex-col justify-between text-surface">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-primary" />
              <h3 className="text-xl font-display italic">AI Insight</h3>
            </div>
            {projections.length > 0 ? (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed opacity-90">
                  Based on your last {days} days of spending, AI projects your expenses for the next {days <= 15 ? 7 : 14} days.
                </p>
                <div className="border-t border-surface/20 pt-3">
                  <p className="text-[10px] uppercase tracking-widest text-text-muted mb-1">Projected Total</p>
                  <p className="text-2xl font-display font-medium text-primary">
                    {formatCurrency(projections.reduce((sum, p) => sum + p.projected, 0))}
                  </p>
                </div>
                <div className="border-t border-surface/20 pt-3">
                  <p className="text-[10px] uppercase tracking-widest text-text-muted mb-1">Projected Daily Avg</p>
                  <p className="text-lg font-display font-medium text-primary">
                    {formatCurrency(projections.reduce((sum, p) => sum + p.projected, 0) / (projections.length || 1))}
                  </p>
                </div>
              </div>
            ) : projLoading ? (
              <div className="flex items-center gap-2 text-sm opacity-70">
                <div className="animate-spin w-4 h-4 border-2 border-primary border-t-transparent rounded-full" />
                Loading projections...
              </div>
            ) : (
              <p className="text-sm leading-relaxed opacity-70">
                Visit the Intelligence page to generate AI-powered projections. They'll appear here once ready.
              </p>
            )}
          </div>
          <button
            onClick={() => window.location.href = '/intelligence'}
            className="mt-6 w-full py-3 border border-surface/20 text-[10px] uppercase font-bold tracking-widest hover:bg-primary hover:border-primary hover:text-pure-black transition-all"
          >
            View Full Analysis
          </button>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, trend, type, subtitle }) {
  return (
    <div className="bg-surface border-2 border-pure-black p-6 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all cursor-default group">
      <p className="text-[10px] uppercase tracking-widest font-bold text-text-muted mb-4 group-hover:text-primary transition-colors">
        {title}
      </p>
      <div className="flex items-end justify-between">
        <div>
          <h4 className="text-2xl md:text-3xl font-display font-medium text-pure-black">{value}</h4>
          {subtitle && <p className="text-[9px] text-text-muted font-mono mt-1">{subtitle}</p>}
        </div>
        {trend != null && type != null && (
          <div className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full ${
            type === 'up' ? 'bg-red-100 text-red-700' :
            type === 'down' ? 'bg-green-100 text-green-700' :
            'bg-gray-100 text-gray-700'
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
