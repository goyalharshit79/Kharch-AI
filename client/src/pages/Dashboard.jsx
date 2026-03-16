import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { ArrowUpRight, ArrowDownRight, Minus, RefreshCw } from 'lucide-react';

const cashflowData = [
  { name: 'Jan', value: 4000 },
  { name: 'Feb', value: 3000 },
  { name: 'Mar', value: 2000 },
  { name: 'Apr', value: 2780 },
  { name: 'May', value: 1890 },
  { name: 'Jun', value: 2390 },
  { name: 'Jul', value: 3490 },
];

const weeklyTrend = [
  { name: 'Mon', value: 400 },
  { name: 'Tue', value: 300 },
  { name: 'Wed', value: 600 },
  { name: 'Thu', value: 800 },
  { name: 'Fri', value: 500 },
  { name: 'Sat', value: 200 },
  { name: 'Sun', value: 300 },
];

const expenseDistribution = [
  { name: 'Travel', value: 400 },
  { name: 'Dining', value: 300 },
  { name: 'Shopping', value: 300 },
  { name: 'Utilities', value: 200 },
];

const COLORS = ['#000000', '#1A1A1A', '#333333', '#4D4D4D'];

export default function Dashboard() {
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Digest Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-2 border-pure-black pb-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-pure-black tracking-tight italic">The Morning Digest</h2>
          <p className="text-text-muted text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 font-medium">Last Synchronized: Today, 08:42 AM</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 border-2 border-pure-black text-[10px] uppercase font-bold tracking-widest hover:bg-pure-black hover:text-surface transition-all w-fit">
          <RefreshCw className="w-3 h-3" />
          Refresh Core
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 md:gap-6">
        <KpiCard title="Total Outflow" value="$82,400.00" trend="+4.2%" type="down" />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-8">
        {/* Cashflow Projection */}
        <div className="bg-surface border-2 border-pure-black p-6 flex flex-col h-[350px] md:h-[400px]">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xs uppercase tracking-widest font-bold">Cashflow Projection</h3>
            <span className="text-[10px] text-text-muted font-mono">Q1-Q3 2026</span>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cashflowData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#999' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#999' }} dx={-10} />
                <Tooltip contentStyle={{ borderRadius: '0', border: '2px solid #000', fontSize: '10px' }} />
                <Line type="monotone" dataKey="value" stroke="#000" strokeWidth={3} dot={{ r: 4, fill: '#000' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weekly Trend */}
        <div className="bg-surface border-2 border-pure-black p-6 flex flex-col h-[350px] md:h-[400px]">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xs uppercase tracking-widest font-bold">Weekly Trend</h3>
            <span className="text-[10px] text-text-muted font-mono">Current Week</span>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#999' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#999' }} dx={-10} />
                <Tooltip contentStyle={{ borderRadius: '0', border: '2px solid #000', fontSize: '10px' }} />
                <Line type="stepAfter" dataKey="value" stroke="#000" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        <div className="lg:col-span-2 bg-surface border-2 border-pure-black p-6">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xs uppercase tracking-widest font-bold">Expense Distribution</h3>
            <div className="flex gap-4">
              {expenseDistribution.map((item, index) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div className="w-2 h-2" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-[9px] uppercase font-bold">{item.name}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="h-[250px] md:h-[300px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={expenseDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {expenseDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-primary p-8 flex flex-col justify-between text-surface">
          <div>
            <h3 className="text-2xl font-display italic mb-4">AI Insight</h3>
            <p className="text-sm leading-relaxed opacity-90">
              Your travel expenses are down 15% this month compared to last. Consider reallocating the surplus to the Q3 marketing budget.
            </p>
          </div>
          <button className="mt-8 w-full py-3 border border-surface/30 text-[10px] uppercase font-bold tracking-widest hover:bg-surface hover:text-primary transition-all">
            View Analysis
          </button>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, trend, type }) {
  return (
    <div className="bg-surface border-2 border-pure-black p-6 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all cursor-default group">
      <p className="text-[10px] uppercase tracking-widest font-bold text-text-muted mb-4 group-hover:text-primary transition-colors">{title}</p>
      <div className="flex items-end justify-between">
        <h4 className="text-2xl md:text-3xl font-display font-medium text-pure-black">{value}</h4>
        <div className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full ${
          type === 'up' ? 'bg-green-100 text-green-700' : 
          type === 'down' ? 'bg-red-100 text-red-700' : 
          'bg-gray-100 text-gray-700'
        }`}>
          {type === 'up' && <ArrowUpRight className="w-3 h-3" />}
          {type === 'down' && <ArrowDownRight className="w-3 h-3" />}
          {type === 'neutral' && <Minus className="w-3 h-3" />}
          {trend}
        </div>
      </div>
    </div>
  );
}
