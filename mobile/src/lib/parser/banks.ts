// Sender IDs look like "VM-HDFCBK", "AX-ICICIT-S", "JD-SBIUPI". The 6-char header after the
// 2-char operator prefix identifies the bank. Keys are matched as prefixes of that header.
const SENDER_TO_BANK: [RegExp, string][] = [
  [/^HDFC/, 'HDFC Bank'],
  [/^ICICI|^ICICIT|^ICIBNK/, 'ICICI Bank'],
  [/^SBI|^ATMSBI|^CBSSBI|^SBIINB|^SBIUPI|^SBICRD|^SBMSMS/, 'SBI'],
  [/^AXIS|^AXISBK/, 'Axis Bank'],
  [/^KOTAK|^KOTAKB|^KMBL/, 'Kotak Bank'],
  [/^YESBNK|^YESBK/, 'Yes Bank'],
  [/^IDFC/, 'IDFC First'],
  [/^PNB|^PUNBNK/, 'PNB'],
  [/^BOB|^BARODA/, 'Bank of Baroda'],
  [/^CANBNK|^CANARA/, 'Canara Bank'],
  [/^UNION|^UBI/, 'Union Bank'],
  [/^INDUS|^INDUSB/, 'IndusInd Bank'],
  [/^FEDBNK|^FEDERA/, 'Federal Bank'],
  [/^AUBANK|^AUSFB/, 'AU Bank'],
  [/^RBL/, 'RBL Bank'],
  [/^IDBI/, 'IDBI Bank'],
  [/^BOI|^BOIIND/, 'Bank of India'],
  [/^IOB/, 'Indian Overseas Bank'],
  [/^CENTBK/, 'Central Bank'],
  [/^SCBANK|^STANCB/, 'Standard Chartered'],
  [/^CITI/, 'Citibank'],
  [/^HSBC/, 'HSBC'],
  [/^AMEX/, 'Amex'],
  [/^PAYTM|^PYTM/, 'Paytm'],
  [/^AIRBNK|^AIRTEL/, 'Airtel Payments Bank'],
  [/^JUPITR|^JUPITER/, 'Jupiter'],
  [/^SLICE/, 'slice'],
  [/^ONECRD|^ONECARD/, 'OneCard'],
  [/^PHONPE|^PHONEPE/, 'PhonePe'],
  [/^GPAY|^GOOGLE/, 'Google Pay'],
];

const BODY_TO_BANK: [RegExp, string][] = [
  [/\bhdfc\b/i, 'HDFC Bank'],
  [/\bicici\b/i, 'ICICI Bank'],
  [/\bsbi\b|state bank/i, 'SBI'],
  [/\baxis\b/i, 'Axis Bank'],
  [/\bkotak\b/i, 'Kotak Bank'],
  [/\byes bank\b/i, 'Yes Bank'],
  [/\bidfc\b/i, 'IDFC First'],
  [/\bpnb\b|punjab national/i, 'PNB'],
  [/bank of baroda|\bbob\b/i, 'Bank of Baroda'],
  [/canara/i, 'Canara Bank'],
  [/union bank/i, 'Union Bank'],
  [/indusind/i, 'IndusInd Bank'],
  [/federal bank/i, 'Federal Bank'],
  [/\bau (small finance )?bank/i, 'AU Bank'],
  [/\brbl\b/i, 'RBL Bank'],
  [/paytm payments? bank/i, 'Paytm'],
  [/airtel payments bank/i, 'Airtel Payments Bank'],
];

export function bankFromSender(sender: string | null | undefined): string | null {
  if (!sender) return null;
  const s = sender.toUpperCase().replace(/\s/g, '');
  // Strip operator prefix ("VM-", "AD-") and category suffix ("-S", "-T", "-P", "-G").
  const parts = s.split('-');
  const header = parts.length >= 2 ? parts[1] : parts[0];
  for (const [re, name] of SENDER_TO_BANK) if (re.test(header)) return name;
  return null;
}

export function bankFromBody(body: string): string | null {
  for (const [re, name] of BODY_TO_BANK) if (re.test(body)) return name;
  return null;
}

/** Looks like a DLT sender header (not a phone number / contact name). */
export function isBusinessSender(sender: string | null | undefined): boolean {
  if (!sender) return false;
  return /^[A-Z]{2}-[A-Z0-9]{3,8}(-[A-Z])?$/i.test(sender.trim()) || /^[A-Z]{6}$/i.test(sender.trim());
}
