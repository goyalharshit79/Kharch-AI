import { useEffect, useState } from 'react';
import { listTxns, monthRange, monthSummary, type MonthSummary, type Txn } from './db';
import { useDataVersion } from './store';

export function useMonthCursor() {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const isCurrent = cursor.year === now.getFullYear() && cursor.month === now.getMonth();
  const shift = (delta: number) => {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };
  return { ...cursor, isCurrent, prev: () => shift(-1), next: () => (isCurrent ? undefined : shift(1)) };
}

export function useMonthData(year: number, month: number) {
  const version = useDataVersion();
  const [summary, setSummary] = useState<MonthSummary | null>(null);
  const [prevSummary, setPrevSummary] = useState<MonthSummary | null>(null);
  const [recent, setRecent] = useState<Txn[]>([]);

  useEffect(() => {
    let alive = true;
    const p = new Date(year, month - 1, 1);
    const { from, to } = monthRange(year, month);
    Promise.all([monthSummary(year, month), monthSummary(p.getFullYear(), p.getMonth()), listTxns({ from, to, limit: 6 })]).then(
      ([s, ps, r]) => {
        if (!alive) return;
        setSummary(s);
        setPrevSummary(ps);
        setRecent(r);
      },
    );
    return () => {
      alive = false;
    };
  }, [year, month, version]);

  return { summary, prevSummary, recent };
}
