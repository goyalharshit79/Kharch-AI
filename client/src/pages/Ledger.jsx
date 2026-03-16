import { useState } from 'react';
import { Search, Filter, ChevronDown, Sparkles, Trash2 } from 'lucide-react';

const transactions = [
  { id: 1, date: '2026-03-15', merchant: 'Grand Hyatt Tokyo', category: 'Travel', amount: -1240.50 },
  { id: 2, date: '2026-03-14', merchant: 'Apple Store Ginza', category: 'Shopping', amount: -2499.00 },
  { id: 3, date: '2026-03-14', merchant: 'Stripe Payout', category: 'Income', amount: 15400.00 },
  { id: 4, date: '2026-03-13', merchant: 'AWS Services', category: 'Utilities', amount: -842.20 },
  { id: 5, date: '2026-03-12', merchant: 'Uber Technologies', category: 'Travel', amount: -45.80 },
  { id: 6, date: '2026-03-12', merchant: 'Blue Bottle Coffee', category: 'Dining', amount: -12.50 },
  { id: 7, date: '2026-03-11', merchant: 'Sushisho Masa', category: 'Dining', amount: -450.00 },
  { id: 8, date: '2026-03-10', merchant: 'Adobe Creative Cloud', category: 'Utilities', amount: -52.99 },
];

export default function Ledger() {
  const [activeTab, setActiveTab] = useState('All');
  const tabs = ['All', 'Travel', 'Dining', 'Shopping', 'Utilities'];

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-pure-black italic">The Ledger</h2>
          <p className="text-text-muted text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 font-medium">Detailed Transaction History</p>
        </div>
      </div>

      {/* AI Insight Card */}
      <div className="bg-background-light border-2 border-pure-black p-4 md:p-6 flex flex-col md:flex-row items-start md:items-center gap-4 md:gap-6">
        <div className="bg-primary p-3 rounded-full text-surface shrink-0">
          <Sparkles className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-xs uppercase tracking-widest font-bold mb-1">AI Insight: Dining Patterns</h3>
          <p className="text-xs text-text-main leading-relaxed">
            You've visited <span className="font-bold">Sushisho Masa</span> 3 times this month. High-end dining is up 24% vs. last month.
          </p>
        </div>
        <button className="text-[10px] uppercase font-bold tracking-widest text-primary hover:underline shrink-0">
          Adjust Budget
        </button>
      </div>

      {/* Filters & Tabs */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2 md:gap-4 border-b border-border-color">
          {tabs.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-3 text-[10px] uppercase font-bold tracking-widest transition-all relative ${
                activeTab === tab ? 'text-pure-black' : 'text-text-muted hover:text-pure-black'
              }`}
            >
              {tab}
              {activeTab === tab && <div className="absolute bottom-0 left-0 right-0 h-1 bg-pure-black" />}
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row items-center gap-4">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input 
              type="text" 
              placeholder="Search transactions, merchants, or amounts..."
              className="w-full bg-surface border-2 border-pure-black pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <button className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 border-2 border-pure-black text-[10px] uppercase font-bold tracking-widest">
              <Filter className="w-3 h-3" />
              Filters
            </button>
            <button className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 border-2 border-pure-black text-[10px] uppercase font-bold tracking-widest">
              Date
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="border-2 border-pure-black bg-surface overflow-hidden">
        <div className="overflow-x-auto scrollbar-hide">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="bg-background-light border-b-2 border-pure-black">
                <th className="px-6 py-4 text-[10px] uppercase tracking-widest font-bold">Date</th>
                <th className="px-6 py-4 text-[10px] uppercase tracking-widest font-bold">Merchant</th>
                <th className="px-6 py-4 text-[10px] uppercase tracking-widest font-bold">Category</th>
                <th className="px-6 py-4 text-[10px] uppercase tracking-widest font-bold text-right">Amount</th>
                <th className="px-6 py-4 text-[10px] uppercase tracking-widest font-bold text-right"></th>
              </tr>
            </thead>
            <tbody>
              {transactions.map(tx => (
                <tr key={tx.id} className="border-b border-border-color hover:bg-background-light/50 transition-colors group">
                  <td className="px-6 py-4 text-xs font-mono text-text-muted">{tx.date}</td>
                  <td className="px-6 py-4 text-xs font-medium text-pure-black">{tx.merchant}</td>
                  <td className="px-6 py-4">
                    <span className="text-[9px] uppercase font-bold px-2 py-1 bg-background-light border border-border-color rounded">
                      {tx.category}
                    </span>
                  </td>
                  <td className={`px-6 py-4 text-xs font-bold text-right ${tx.amount > 0 ? 'text-green-600' : 'text-pure-black'}`}>
                    {tx.amount > 0 ? '+' : ''}{tx.amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="text-text-muted hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
