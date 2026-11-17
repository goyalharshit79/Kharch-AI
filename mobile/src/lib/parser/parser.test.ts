// Run: npm test   (node --test, Node >= 22.18 strips TS types natively)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMessage, findBodyDate } from './index.ts';

const TS = new Date(2026, 10, 17, 10, 30).getTime();

type Case = {
  name: string;
  sender: string;
  body: string;
  expect: null | Partial<{
    amount: number;
    type: 'debit' | 'credit';
    merchant: string | null;
    account: string | null;
    bank: string | null;
    method: string;
    category: string;
    balance: number | null;
    reference: string | null;
  }>;
};

const cases: Case[] = [
  {
    name: 'HDFC UPI sent',
    sender: 'VM-HDFCBK-S',
    body: 'Sent Rs.250.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY\nOn 17/11/26\nRef 631245789012\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808',
    expect: { amount: 250, type: 'debit', merchant: 'Swiggy', account: '1234', bank: 'HDFC Bank', method: 'upi', category: 'Dining', reference: '631245789012' },
  },
  {
    name: 'SBI UPI debit with trf to',
    sender: 'JD-SBIUPI-S',
    body: 'Dear UPI user A/C X5678 debited by 120.0 on date 16Nov26 trf to RAHUL KUMAR Refno 431234567890. If not u? call 1800111109. -SBI',
    expect: null, // amount without currency word: intentionally ignored (too ambiguous)
  },
  {
    name: 'SBI UPI debit with Rs',
    sender: 'JD-SBIUPI-S',
    body: 'Dear UPI user A/C X5678 debited by Rs120.0 on date 16Nov26 trf to RAHUL KUMAR Refno 431234567890. If not u? call 1800111109. -SBI',
    expect: { amount: 120, type: 'debit', merchant: 'Rahul Kumar', account: '5678', bank: 'SBI', category: 'Transfers' },
  },
  {
    name: 'ICICI card spend',
    sender: 'AX-ICICIT-S',
    body: 'INR 1,499.00 spent using ICICI Bank Card XX4321 on 15-Nov-26 on AMAZON PAY INDIA. Avl Limit: INR 1,23,456.78. If not you, call 1800 2662/SMS BLOCK 4321 to 9215676766.',
    expect: { amount: 1499, type: 'debit', account: '4321', bank: 'ICICI Bank', method: 'card', category: 'Shopping', balance: 123456.78 },
  },
  {
    name: 'Axis card at merchant',
    sender: 'VK-AXISBK',
    body: 'Spent INR 649 Axis Bank Card no. XX9876 17-11-26 10:21:33 at ZOMATO Avl Lmt INR 45000 SMS BLOCK 9876 to 919951860002',
    expect: { amount: 649, type: 'debit', merchant: 'Zomato', account: '9876', bank: 'Axis Bank', category: 'Dining' },
  },
  {
    name: 'Kotak credit by VPA',
    sender: 'BZ-KOTAKB',
    body: 'Received Rs.5000.00 in your Kotak Bank A/c X3344 from priya.sharma@okaxis on 17-11-26.UPI Ref:631299990001.',
    expect: { amount: 5000, type: 'credit', account: '3344', bank: 'Kotak Bank', category: 'Income', method: 'upi' },
  },
  {
    name: 'Salary NEFT credit',
    sender: 'VM-HDFCBK',
    body: 'Update! INR 85,000.00 deposited in HDFC Bank A/c XX1234 on 01-NOV-26 for NEFT Cr-CITI0000001-ACME TECHNOLOGIES PVT LTD. Avl bal INR 1,02,345.00. Cheque deposits in A/C are subject to clearing',
    expect: { amount: 85000, type: 'credit', account: '1234', category: 'Income', balance: 102345 },
  },
  {
    name: 'ATM withdrawal',
    sender: 'AD-SBIINB',
    body: 'Rs 2000 withdrawn at SBI ATM S1NW000123 from A/c X5678 on 17Nov26 Txn# 1234. Avl Bal Rs 15000. If not done by you call 1800111109',
    expect: { amount: 2000, type: 'debit', method: 'atm', account: '5678', balance: 15000 },
  },
  {
    name: 'OTP is skipped',
    sender: 'VM-HDFCBK',
    body: 'OTP is 123456 for txn of INR 2,500.00 at AMAZON on HDFC Bank card ending 1234. Valid till 10:35. Do not share OTP',
    expect: null,
  },
  {
    name: 'Bill due reminder is skipped',
    sender: 'VM-ICICIT',
    body: 'Your ICICI Bank Credit Card XX4321 statement: Total Amount Due Rs 12,450.00, Min Amount Due Rs 625.00, due by 05-Dec-26.',
    expect: null,
  },
  {
    name: 'Failed txn is skipped',
    sender: 'VM-HDFCBK',
    body: 'Txn of Rs.500.00 on HDFC Bank A/c XX1234 to merchant@ybl has failed due to insufficient balance.',
    expect: null,
  },
  {
    name: 'Collect request is skipped',
    sender: 'VM-PHONPE',
    body: 'rahul@ybl has requested money of Rs 300 from you on PhonePe. Pay or decline in the app.',
    expect: null,
  },
  {
    name: 'Promo is skipped',
    sender: 'VM-HDFCBK',
    body: 'Congratulations! You are pre-approved for a Personal Loan of up to Rs 5,00,000. Apply now.',
    expect: null,
  },
  {
    name: 'Refund is a credit',
    sender: 'VM-HDFCBK',
    body: 'Refund of Rs 799.00 credited to your HDFC Bank Card XX1234 from MYNTRA on 16-11-26.',
    expect: { amount: 799, type: 'credit', category: 'Income' },
  },
  {
    name: 'IMPS debit with Info',
    sender: 'VM-YESBNK',
    body: 'Your A/c XX7788 is debited with INR 3,200.00 on 14-11-2026. Info: IMPS/P2A/631200001111/NOBROKER. Avl Bal INR 20,000.00',
    expect: { amount: 3200, type: 'debit', account: '7788', bank: 'Yes Bank', category: 'Rent & Housing' },
  },
  {
    name: 'Netflix autopay on card',
    sender: 'VM-HDFCBK',
    body: 'Rs.649.00 debited from HDFC Bank Credit Card ending 1234 towards NETFLIX on 17-11-26 via e-mandate.',
    expect: { amount: 649, type: 'debit', category: 'Subscriptions' },
  },
  {
    name: 'Fuel at HPCL',
    sender: 'VM-AXISBK',
    body: 'INR 2,000.00 spent on Axis Bank Card XX9876 at HPCL PETROL PUMP on 17-11-26. Avl Lmt INR 43,000.',
    expect: { amount: 2000, type: 'debit', category: 'Fuel', merchant: 'Hpcl Petrol Pump' },
  },
];

for (const c of cases) {
  test(c.name, () => {
    const r = parseMessage({ body: c.body, sender: c.sender, timestamp: TS });
    if (c.expect === null) {
      assert.equal(r, null, `expected skip, got ${JSON.stringify(r)}`);
      return;
    }
    assert.ok(r, 'expected a transaction');
    for (const [k, v] of Object.entries(c.expect)) {
      assert.deepEqual((r as Record<string, unknown>)[k], v, `${k}: got ${JSON.stringify((r as Record<string, unknown>)[k])}`);
    }
  });
}

test('back-dated alert uses body date', () => {
  const r = parseMessage({
    sender: 'VM-HDFCBK',
    body: 'Rs.300.00 debited from A/c XX1234 on 10-11-26 to VPA blinkit@ybl. UPI Ref 631200002222',
    timestamp: TS,
  });
  assert.ok(r);
  assert.equal(new Date(r.date).getDate(), 10);
  assert.equal(r.category, 'Groceries');
});

test('body date formats', () => {
  assert.equal(new Date(findBodyDate('on 16Nov26')!).getMonth(), 10);
  assert.equal(new Date(findBodyDate('on 2026-11-05')!).getDate(), 5);
  assert.equal(new Date(findBodyDate('on 05/11/2026')!).getMonth(), 10);
});
