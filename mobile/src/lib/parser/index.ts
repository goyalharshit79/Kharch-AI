// On-device parser for Indian bank / UPI / card transaction alerts.
// Pure TypeScript, no React Native imports, so it runs under `node --test`.
import { bankFromBody, bankFromSender } from './banks.ts';
import { categorize, type Category } from './categories.ts';

export type TxnType = 'debit' | 'credit';
export type PayMethod = 'upi' | 'card' | 'netbanking' | 'atm' | 'wallet' | 'other';

export type ParsedTxn = {
  amount: number;
  type: TxnType;
  merchant: string | null;
  vpa: string | null;
  account: string | null; // last digits only
  bank: string | null;
  method: PayMethod;
  reference: string | null;
  date: number; // epoch ms
  balance: number | null;
  category: Category;
  confidence: number; // 0..1
};

export type ParseInput = { body: string; sender?: string | null; timestamp?: number };

const AMOUNT = String.raw`(?:rs\.?|inr|₹|rupees)\s*:?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)`;
const AMOUNT_AFTER = String.raw`([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr|₹)(?![a-z])`;

const SKIP = [
  /\b(otp|one[\s-]?time[\s-]?password|verification code)\b/i,
  /\b(failed|declined|unsuccessful|could not be processed|has been rejected|insufficient (funds|balance))\b/i,
  /\b(is due|due on|due date|due by|will be debited|will be auto[\s-]?debited|scheduled for|payment reminder|min(imum)? amount due|total amount due)\b/i,
  /\b(has requested|requested money|collect request|request of rs|is requesting)\b/i,
  /\b(pre-?approved|eligible for|apply now|offer|cashback up to|win|lucky|congratulations|loan of up to|limit enhanced)\b/i,
  /\bmandate\b.*\b(created|registered|set ?up)\b/i,
];

const DEBIT_WORDS =
  /\b(debited|debit|spent|paid|sent|withdrawn|withdrawal|deducted|charged|purchase|purchased|payment of|transferred to|txn of|used for|dr\.?)\b/i;
const CREDIT_WORDS =
  /\b(credited|credit(?!\s*card)|received|deposited|refund(ed)?|reversed|reversal|cashback of|added to your|cr\.?)\b/i;

function toNumber(s: string): number {
  return Number(s.replace(/,/g, ''));
}

function findAmount(body: string): number | null {
  const re = new RegExp(`${AMOUNT}|${AMOUNT_AFTER}`, 'gi');
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const before = body.slice(Math.max(0, m.index - 28), m.index).toLowerCase();
    // Skip balances and limits ("Avl Bal Rs 5,000", "available limit INR 20,000").
    if (/(bal|balance|limit|lmt|avl|available|outstanding)[^0-9]*$/.test(before)) continue;
    const n = toNumber(m[1] ?? m[2]);
    if (Number.isFinite(n) && n > 0 && n < 1e8) return n;
  }
  return null;
}

function findBalance(body: string): number | null {
  const m = body.match(
    new RegExp(String.raw`(?:avl\.?|available|avbl\.?|closing|clr)\s*(?:bal(?:ance)?|lmt|limit)?\.?\s*(?:is|:|-)?\s*${AMOUNT}`, 'i'),
  );
  return m ? toNumber(m[1]) : null;
}

function findType(body: string): TxnType | null {
  const d = body.search(DEBIT_WORDS);
  const c = body.search(CREDIT_WORDS);
  if (d < 0 && c < 0) return null;
  if (d < 0) return 'credit';
  if (c < 0) return 'debit';
  // "credited to your a/c" phrasing is a credit even if "debited" appears later (e.g. "debited from sender").
  if (/credited to (your|ur) (a\/?c|account)/i.test(body) && c < d) return 'credit';
  return d <= c ? 'debit' : 'credit';
}

function findAccount(body: string): string | null {
  const m = body.match(
    /(?:a\/c|acct|account|ac|card|a\/c\s*no\.?)\s*(?:no\.?|number)?\s*(?:ending\s*(?:with|in)?\s*)?[:.]?\s*(?:[x*]+|xx)?\s*-?\s*([0-9]{3,6})\b/i,
  );
  return m ? m[1].slice(-4) : null;
}

function findMethod(body: string): PayMethod {
  const t = body.toLowerCase();
  if (/\batm\b|cash withdrawal|withdrawn at/.test(t)) return 'atm';
  if (/\bupi\b|\bvpa\b|@[a-z]{2,}\b/.test(t)) return 'upi';
  if (/\b(card|pos|ecom|e-com)\b/.test(t)) return 'card';
  if (/\b(neft|imps|rtgs|net ?banking|ib)\b/.test(t)) return 'netbanking';
  if (/wallet|paytm balance|amazon pay balance/.test(t)) return 'wallet';
  return 'other';
}

function findReference(body: string): string | null {
  const m = body.match(
    /(?:upi\s*ref(?:erence)?|ref(?:erence)?|utr|rrn|txn\s*(?:id|no)?|transaction\s*id)\s*(?:no\.?|number|#|id)?\s*[:.\-]?\s*([a-z0-9]{6,22})\b/i,
  );
  if (!m) return null;
  return /[0-9]/.test(m[1]) ? m[1].toUpperCase() : null;
}

function findVpa(body: string): string | null {
  const m = body.match(/\b([a-z0-9][a-z0-9.\-_]{1,60}@[a-z][a-z0-9]{1,20})\b/i);
  return m ? m[1].toLowerCase() : null;
}

const STOP =
  String.raw`(?=\s+(?:on|ref\w*|utr|rrn|upi|via|using|thru|through|avl|avbl|bal|dated|info|from|for|is|was|has|not|txn|if|call|sms|-)\b|\s*[.,;(]|\s+\d{1,2}[-/]|\s*$)`;
const NAME = String.raw`([a-z0-9][a-z0-9 &._'\-*/]{1,48}?)`;

function cleanMerchant(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let s = raw.replace(/\s+/g, ' ').replace(/[*_]+/g, ' ').trim();
  s = s.replace(/^(m\/s|ms\.?|mr\.?|mrs\.?|vpa)\s+/i, '');
  s = s.replace(/\s+(pvt|private|ltd|limited|llp|india|technologies|tech|retail|services)\.?$/i, '').trim();
  if (s.length < 2) return null;
  if (/^(your|ur|a\/?c|account|card|bank|the|you|beneficiary|upi|xx\d+|x+\d+)$/i.test(s)) return null;
  if (/^(your|ur)\b|a\/?c\s*(no|x)|\bbank a\/?c\b/i.test(s)) return null;
  if (/^[0-9\s]+$/.test(s)) return null;
  // Title-case shouting names: "SWIGGY LIMITED" -> "Swiggy"
  if (s === s.toUpperCase()) {
    s = s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
  }
  return s;
}

function merchantFromVpa(vpa: string): string | null {
  const local = vpa.split('@')[0];
  if (/^[0-9]{8,}$/.test(local)) return null; // phone-number VPA, no name
  const name = local
    .replace(/[.\-_]+/g, ' ')
    .replace(/\b(paytm|pay|upi|ybl|ibl|axl|okicici|okhdfcbank|oksbi|okaxis|q[0-9]+|[0-9]{4,})\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return name.length >= 2 ? cleanMerchant(name) : null;
}

function findMerchant(body: string, type: TxnType): string | null {
  const patterns: RegExp[] =
    type === 'debit'
      ? [
          new RegExp(String.raw`\bInfo\s*[:\-]?\s*(?:upi|imps|neft|pos|ecom)?[/\-]?(?:p2[am]|[0-9]+)?[/\-]?(?:[0-9]+[/\-])?${NAME}${STOP}`, 'i'),
          new RegExp(String.raw`\bat\s+${NAME}${STOP}`, 'i'),
          new RegExp(String.raw`\b(?:to|towards|trf to|transfer to|paid to|sent to)\s+(?:vpa\s+)?${NAME}${STOP}`, 'i'),
          new RegExp(String.raw`;\s*${NAME}\s+credited`, 'i'),
          new RegExp(String.raw`\bfor\s+${NAME}${STOP}`, 'i'),
        ]
      : [
          new RegExp(String.raw`\b(?:from|by)\s+(?:vpa\s+)?${NAME}${STOP}`, 'i'),
          new RegExp(String.raw`\bInfo\s*[:\-]?\s*${NAME}${STOP}`, 'i'),
        ];
  for (const re of patterns) {
    const m = body.match(re);
    if (!m) continue;
    let cand = m[1];
    if (/@/.test(cand)) {
      const fromVpa = merchantFromVpa(cand);
      if (fromVpa) return fromVpa;
      continue;
    }
    // "Info: UPI/123456/SWIGGY" style: keep the last meaningful segment.
    if (cand.includes('/')) {
      const segs = cand.split('/').map((x) => x.trim()).filter((x) => x && !/^[0-9]+$/.test(x) && !/^(upi|p2a|p2m|dr|cr)$/i.test(x));
      cand = segs[segs.length - 1] ?? '';
    }
    const cleaned = cleanMerchant(cand);
    if (cleaned && !/^(a\/?c|account|card)/i.test(cleaned) && !/\b(bank|a\/c)\b.*\d{3}/i.test(cleaned)) return cleaned;
  }
  return null;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function year(y: string): number {
  const n = Number(y);
  return n < 100 ? 2000 + n : n;
}

/** Date written in the message body, if any (local midday to avoid TZ edge cases). */
export function findBodyDate(body: string): number | null {
  let m = body.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m) {
    const d = Number(m[1]), mo = Number(m[2]) - 1, y = year(m[3]);
    if (d >= 1 && d <= 31 && mo >= 0 && mo <= 11) return new Date(y, mo, d, 12).getTime();
  }
  m = body.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime();
  m = body.match(/\b(\d{1,2})[-\s]?([a-z]{3})[a-z]*[-\s,]?\s?(\d{2,4})\b/i);
  if (m && MONTHS[m[2].toLowerCase()] !== undefined) {
    return new Date(year(m[3]), MONTHS[m[2].toLowerCase()], Number(m[1]), 12).getTime();
  }
  return null;
}

export function shouldSkip(body: string): boolean {
  return SKIP.some((re) => re.test(body));
}

export function parseMessage(input: ParseInput): ParsedTxn | null {
  const body = (input.body ?? '').replace(/\s+/g, ' ').trim();
  if (body.length < 10 || shouldSkip(body)) return null;

  const amount = findAmount(body);
  if (amount == null) return null;
  const type = findType(body);
  if (type == null) return null;

  const vpa = findVpa(body);
  const method = findMethod(body);
  let merchant = findMerchant(body, type);
  if (!merchant && vpa) merchant = merchantFromVpa(vpa);
  if (!merchant && method === 'atm') merchant = 'ATM withdrawal';

  const now = input.timestamp ?? Date.now();
  const bodyDate = findBodyDate(body);
  // Prefer the precise receive time; use the body date only for back-dated alerts.
  const date = bodyDate != null && Math.abs(bodyDate - now) > 36 * 3600 * 1000 && bodyDate < now ? bodyDate : now;

  const account = findAccount(body);
  const bank = bankFromSender(input.sender) ?? bankFromBody(body);
  const isPersonTransfer =
    method === 'upi' && (vpa ? /^[0-9]{8,}@/.test(vpa) || !/(pay|merchant|store|shop|\.rzp|razorpay|bharatpe|paytmqr|ezetap|pinelabs)/i.test(vpa) : true) &&
    !!merchant && /^[A-Za-z]+( [A-Za-z]+){0,3}$/.test(merchant);

  const category = categorize(`${merchant ?? ''} ${vpa ?? ''} ${body}`, {
    isCredit: type === 'credit',
    isPersonTransfer,
  });

  let confidence = 0.55;
  if (merchant) confidence += 0.2;
  if (account) confidence += 0.1;
  if (bank) confidence += 0.05;
  if (findReference(body)) confidence += 0.05;
  if (category !== 'Other') confidence += 0.05;

  return {
    amount,
    type,
    merchant,
    vpa,
    account,
    bank,
    method,
    reference: findReference(body),
    date,
    balance: findBalance(body),
    category,
    confidence: Math.min(1, Number(confidence.toFixed(2))),
  };
}

/** FNV-1a; stable id for dedup without storing the raw text twice. */
export function hashString(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function dedupKey(t: ParsedTxn, body: string): string {
  if (t.reference) return `ref:${t.reference}:${t.amount}`;
  return `b:${hashString(body.replace(/\s+/g, ' ').trim().toLowerCase())}`;
}

export { CATEGORIES, categorize, type Category } from './categories.ts';
