import * as SQLite from 'expo-sqlite';
import type { ParsedTxn } from './parser';
import { bump } from './store';

export type Source = 'sms' | 'notification' | 'manual' | 'paste';

export type Txn = {
  id: number;
  dedup_key: string;
  amount: number;
  type: 'debit' | 'credit';
  merchant: string | null;
  vpa: string | null;
  account: string | null;
  bank: string | null;
  method: string;
  reference: string | null;
  date: number;
  balance: number | null;
  category: string;
  note: string | null;
  source: Source;
  raw_body: string | null;
  sender: string | null;
  confidence: number;
  user_edited: number;
  created_at: number;
  synced_at: number | null;
  deleted: number;
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('kharchai.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS transactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          dedup_key TEXT NOT NULL UNIQUE,
          amount REAL NOT NULL,
          type TEXT NOT NULL,
          merchant TEXT,
          vpa TEXT,
          account TEXT,
          bank TEXT,
          method TEXT NOT NULL DEFAULT 'other',
          reference TEXT,
          date INTEGER NOT NULL,
          balance REAL,
          category TEXT NOT NULL,
          note TEXT,
          source TEXT NOT NULL,
          raw_body TEXT,
          sender TEXT,
          confidence REAL NOT NULL DEFAULT 1,
          user_edited INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL,
          synced_at INTEGER,
          deleted INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_txn_date ON transactions(date);
        CREATE TABLE IF NOT EXISTS merchant_rules (merchant TEXT PRIMARY KEY, category TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT);
      `);
      return db;
    })();
  }
  return dbPromise;
}

// ---------- key/value ----------
export async function kvGet(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [key]);
  return row?.value ?? null;
}
export async function kvSet(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}

// ---------- writes ----------
export type InsertInput = ParsedTxn & {
  dedupKey: string;
  source: Source;
  rawBody: string | null;
  sender: string | null;
  note?: string | null;
};

/**
 * Inserts unless it's a duplicate. Duplicate = same dedup key, OR same amount+type within
 * 3 minutes on a compatible account (same payment seen as bank SMS and as UPI-app notification).
 */
export async function insertTxn(t: InsertInput, opts: { notify?: boolean } = {}): Promise<boolean> {
  const db = await getDb();
  const near = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM transactions
     WHERE dedup_key = ?
        OR (amount = ? AND type = ? AND ABS(date - ?) < 180000
            AND (account IS NULL OR ? IS NULL OR account = ?))
     LIMIT 1`,
    [t.dedupKey, t.amount, t.type, t.date, t.account, t.account],
  );
  if (near) return false;

  let category: string = t.category;
  if (t.merchant) {
    const rule = await db.getFirstAsync<{ category: string }>('SELECT category FROM merchant_rules WHERE merchant = ?', [
      t.merchant.toLowerCase(),
    ]);
    if (rule) category = rule.category;
  }

  await db.runAsync(
    `INSERT INTO transactions
      (dedup_key, amount, type, merchant, vpa, account, bank, method, reference, date, balance, category, note,
       source, raw_body, sender, confidence, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      t.dedupKey, t.amount, t.type, t.merchant, t.vpa, t.account, t.bank, t.method, t.reference, t.date,
      t.balance, category, t.note ?? null, t.source, t.rawBody, t.sender, t.confidence, Date.now(),
    ],
  );
  if (opts.notify !== false) bump();
  return true;
}

export async function updateTxn(
  id: number,
  patch: Partial<Pick<Txn, 'merchant' | 'category' | 'note' | 'amount' | 'type' | 'date'>>,
  opts: { learn?: boolean } = { learn: true },
): Promise<void> {
  const db = await getDb();
  const keys = Object.keys(patch) as (keyof typeof patch)[];
  if (keys.length === 0) return;
  const sets = keys.map((k) => `${k} = ?`).join(', ');
  const values = keys.map((k) => patch[k] as SQLite.SQLiteBindValue);
  await db.runAsync(`UPDATE transactions SET ${sets}, user_edited = 1, synced_at = NULL WHERE id = ?`, [...values, id]);

  // Learn: future transactions from this merchant get the chosen category.
  if (opts.learn && patch.category) {
    const row = await db.getFirstAsync<{ merchant: string | null }>('SELECT merchant FROM transactions WHERE id = ?', [id]);
    if (row?.merchant) {
      await db.runAsync(
        'INSERT INTO merchant_rules (merchant, category) VALUES (?, ?) ON CONFLICT(merchant) DO UPDATE SET category = excluded.category',
        [row.merchant.toLowerCase(), patch.category],
      );
    }
  }
  bump();
}

/** Soft delete so a re-import of the same SMS doesn't bring it back. */
export async function deleteTxn(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE transactions SET deleted = 1, synced_at = NULL WHERE id = ?', [id]);
  bump();
}

export async function deleteAllData(): Promise<void> {
  const db = await getDb();
  await db.execAsync('DELETE FROM transactions; DELETE FROM merchant_rules; DELETE FROM kv;');
  bump();
}

// ---------- reads ----------
export type TxnFilter = {
  search?: string;
  category?: string | null;
  type?: 'debit' | 'credit' | null;
  from?: number;
  to?: number;
  limit?: number;
};

export async function listTxns(f: TxnFilter = {}): Promise<Txn[]> {
  const db = await getDb();
  const where: string[] = ['deleted = 0'];
  const args: SQLite.SQLiteBindValue[] = [];
  if (f.search) {
    where.push('(merchant LIKE ? OR note LIKE ? OR bank LIKE ? OR vpa LIKE ? OR CAST(amount AS TEXT) LIKE ?)');
    const s = `%${f.search}%`;
    args.push(s, s, s, s, s);
  }
  if (f.category) {
    where.push('category = ?');
    args.push(f.category);
  }
  if (f.type) {
    where.push('type = ?');
    args.push(f.type);
  }
  if (f.from != null) {
    where.push('date >= ?');
    args.push(f.from);
  }
  if (f.to != null) {
    where.push('date < ?');
    args.push(f.to);
  }
  args.push(f.limit ?? 500);
  return db.getAllAsync<Txn>(`SELECT * FROM transactions WHERE ${where.join(' AND ')} ORDER BY date DESC LIMIT ?`, args);
}

export async function getTxn(id: number): Promise<Txn | null> {
  const db = await getDb();
  return db.getFirstAsync<Txn>('SELECT * FROM transactions WHERE id = ?', [id]);
}

export function monthRange(year: number, month: number): { from: number; to: number } {
  return { from: new Date(year, month, 1).getTime(), to: new Date(year, month + 1, 1).getTime() };
}

export type MonthSummary = {
  spent: number;
  received: number;
  count: number;
  byCategory: { category: string; total: number; count: number }[];
  byDay: { day: number; total: number }[];
  topMerchants: { merchant: string; total: number; count: number }[];
};

/** Spending excludes Transfers (own-account moves, card bill payments) so totals aren't double counted. */
export async function monthSummary(year: number, month: number): Promise<MonthSummary> {
  const db = await getDb();
  const { from, to } = monthRange(year, month);
  const base = 'FROM transactions WHERE deleted = 0 AND date >= ? AND date < ?';
  const totals = await db.getFirstAsync<{ spent: number | null; received: number | null; count: number }>(
    `SELECT SUM(CASE WHEN type='debit' AND category <> 'Transfers' THEN amount END) AS spent,
            SUM(CASE WHEN type='credit' THEN amount END) AS received,
            COUNT(*) AS count ${base}`,
    [from, to],
  );
  const byCategory = await db.getAllAsync<{ category: string; total: number; count: number }>(
    `SELECT category, SUM(amount) AS total, COUNT(*) AS count ${base} AND type='debit'
     GROUP BY category ORDER BY total DESC`,
    [from, to],
  );
  const byDayRaw = await db.getAllAsync<{ day: string; total: number }>(
    `SELECT strftime('%d', date / 1000, 'unixepoch', 'localtime') AS day, SUM(amount) AS total ${base}
     AND type='debit' AND category <> 'Transfers' GROUP BY day`,
    [from, to],
  );
  const topMerchants = await db.getAllAsync<{ merchant: string; total: number; count: number }>(
    `SELECT merchant, SUM(amount) AS total, COUNT(*) AS count ${base}
     AND type='debit' AND merchant IS NOT NULL AND category <> 'Transfers'
     GROUP BY LOWER(merchant) ORDER BY total DESC LIMIT 8`,
    [from, to],
  );
  return {
    spent: totals?.spent ?? 0,
    received: totals?.received ?? 0,
    count: totals?.count ?? 0,
    byCategory,
    byDay: byDayRaw.map((r) => ({ day: Number(r.day), total: r.total })),
    topMerchants,
  };
}

export async function txnCount(): Promise<number> {
  const db = await getDb();
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM transactions WHERE deleted = 0');
  return r?.n ?? 0;
}

export async function exportCsv(): Promise<string> {
  const rows = await listTxns({ limit: 100000 });
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['date', 'type', 'amount', 'merchant', 'category', 'method', 'bank', 'account', 'reference', 'note', 'source'];
  const lines = rows.map((r) =>
    [new Date(r.date).toISOString(), r.type, r.amount, r.merchant, r.category, r.method, r.bank, r.account, r.reference, r.note, r.source]
      .map(esc)
      .join(','),
  );
  return [header.join(','), ...lines].join('\n');
}
