import type { RawPaymentMessage } from '../../modules/kharch-sms/src';
import { ingestRaw } from './ingest';

// Realistic sample alerts so the app can be explored before any real SMS is captured
// (and on emulators / iOS, where there is no SMS source yet).
const TEMPLATES: [string, (amt: number, d: string, ref: string) => string][] = [
  ['VM-HDFCBK', (a, d, r) => `Sent Rs.${a}.00 From HDFC Bank A/C *1234 To SWIGGY On ${d} Ref ${r} Not You? Call 18002586161`],
  ['VM-HDFCBK', (a, d, r) => `Sent Rs.${a}.00 From HDFC Bank A/C *1234 To ZEPTO MARKETPLACE On ${d} Ref ${r}`],
  ['AX-ICICIT', (a, d) => `INR ${a}.00 spent using ICICI Bank Card XX4321 on ${d} on AMAZON PAY INDIA. Avl Limit: INR 1,10,000.00`],
  ['VK-AXISBK', (a, d) => `Spent INR ${a} Axis Bank Card no. XX9876 ${d} at UBER INDIA Avl Lmt INR 45000`],
  ['JD-SBIUPI', (a, d, r) => `Dear UPI user A/C X5678 debited by Rs${a}.0 on date ${d} trf to RAHUL KUMAR Refno ${r}. -SBI`],
  ['VM-HDFCBK', (a, d, r) => `Sent Rs.${a}.00 From HDFC Bank A/C *1234 To BLINKIT On ${d} Ref ${r}`],
  ['VK-AXISBK', (a, d) => `INR ${a}.00 spent on Axis Bank Card XX9876 at HPCL PETROL PUMP on ${d}. Avl Lmt INR 43,000.`],
  ['VM-HDFCBK', (a, d, r) => `Sent Rs.${a}.00 From HDFC Bank A/C *1234 To BOOKMYSHOW On ${d} Ref ${r}`],
  ['AX-ICICIT', (a, d) => `INR ${a}.00 spent using ICICI Bank Card XX4321 on ${d} on MYNTRA DESIGNS. Avl Limit: INR 1,05,000.00`],
  ['VM-HDFCBK', (a, d, r) => `Sent Rs.${a}.00 From HDFC Bank A/C *1234 To ZOMATO LTD On ${d} Ref ${r}`],
];

const MONTHLY: [string, (d: string) => string][] = [
  ['VM-HDFCBK', (d) => `Update! INR 85,000.00 deposited in HDFC Bank A/c XX1234 on ${d} for NEFT Cr-ACME TECHNOLOGIES PVT LTD. Avl bal INR 1,02,345.00`],
  ['VM-YESBNK', (d) => `Your A/c XX7788 is debited with INR 22,000.00 on ${d}. Info: IMPS/P2A/631200001111/NOBROKER RENT. Avl Bal INR 20,000.00`],
  ['VM-HDFCBK', (d) => `Rs.649.00 debited from HDFC Bank Credit Card ending 1234 towards NETFLIX on ${d} via e-mandate.`],
  ['VM-HDFCBK', (d) => `Rs.399.00 debited from HDFC Bank A/c XX1234 on ${d} towards AIRTEL PREPAID RECHARGE. UPI Ref 631200005555`],
  ['VM-AXISBK', (d) => `Rs.5000.00 debited from A/c XX9876 on ${d} towards ZERODHA BROKING SIP. Ref 631200006666`],
];

function fmt(d: Date): string {
  const p = (n: number) => n.toString().padStart(2, '0');
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${String(d.getFullYear()).slice(2)}`;
}

export async function loadDemoData(days = 75) {
  const msgs: RawPaymentMessage[] = [];
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const now = Date.now();
  for (let i = days; i >= 0; i--) {
    const day = new Date(now - i * 86400000);
    const perDay = Math.floor(rnd() * 3) + (rnd() > 0.4 ? 1 : 0);
    for (let k = 0; k < perDay; k++) {
      const [sender, make] = TEMPLATES[Math.floor(rnd() * TEMPLATES.length)];
      const amt = Math.round(80 + rnd() * rnd() * 2400);
      const ts = new Date(day);
      ts.setHours(9 + Math.floor(rnd() * 13), Math.floor(rnd() * 60));
      if (ts.getTime() > now) continue;
      const ref = String(631200000000 + Math.floor(rnd() * 99999999));
      msgs.push({ id: `demo:${i}:${k}`, sender, body: make(amt, fmt(ts), ref), timestamp: ts.getTime(), source: 'sms', app: null });
    }
    if (day.getDate() === 1 || day.getDate() === 5) {
      for (const [sender, make] of day.getDate() === 1 ? MONTHLY.slice(0, 2) : MONTHLY.slice(2)) {
        const ts = new Date(day);
        ts.setHours(8, 15);
        msgs.push({ id: `demo:m:${i}:${sender}`, sender, body: make(fmt(ts)), timestamp: ts.getTime(), source: 'sms', app: null });
      }
    }
  }
  return ingestRaw(msgs);
}
