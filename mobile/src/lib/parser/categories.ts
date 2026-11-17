// Category names match the server (server/ai/prompts.py + migration 008 "Transfers"),
// so synced transactions map 1:1. "Income" is mobile-only for credits.

export const CATEGORIES = [
  'Dining',
  'Groceries',
  'Shopping',
  'Transport',
  'Fuel',
  'Travel',
  'Entertainment',
  'Subscriptions',
  'Software',
  'Bills & Recharges',
  'Utilities',
  'Healthcare',
  'Insurance',
  'Investments',
  'Education',
  'Rent & Housing',
  'Personal Care',
  'Transfers',
  'Income',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];

// Order matters: first match wins. Keep specific brands above generic words.
const RULES: [Category, RegExp][] = [
  ['Subscriptions', /netflix|spotify|hotstar|jiocinema|jio ?hotstar|prime ?video|youtube ?premium|youtubepremium|sonyliv|zee5|apple\.com|apple services|google ?play|audible|gaana|wynk/],
  ['Software', /github|openai|chatgpt|anthropic|claude\.ai|aws|amazon web services|google ?cloud|gcp|microsoft|azure|adobe|notion|figma|canva|vercel|digitalocean|hostinger|godaddy|jetbrains|cursor/],
  ['Dining', /swiggy(?!.*instamart)|zomato|domino|mcdonald|kfc|starbucks|burger|pizza|cafe|coffee|restaurant|dhaba|eatsure|barbeque|haldiram|chai|bakery|subway|faasos|box8|biryani/],
  ['Groceries', /blinkit|zepto|bigbasket|big basket|instamart|dmart|d-mart|jiomart|grofers|reliance fresh|smart bazaar|more retail|nature.?s basket|dunzo|swiggy instamart|kirana|supermarket|grocer/],
  ['Shopping', /amazon|amzn|flipkart|myntra|ajio|meesho|nykaa|tata ?cliq|croma|reliance digital|decathlon|ikea|lenskart|snapdeal|firstcry|shoppers stop|lifestyle|westside|pantaloons|zudio|h&m|uniqlo/],
  ['Fuel', /petrol|diesel|fuel|hpcl|bpcl|iocl|indian ?oil|bharat petroleum|hindustan petroleum|shell|nayara|hp pay/],
  ['Transport', /uber|ola(?:cabs| cabs|money)?\b|rapido|namma yatri|blusmart|metro|fastag|parking|toll|auto ?rickshaw|bmtc|best bus/],
  ['Travel', /irctc|makemytrip|make my trip|goibibo|indigo|air ?india|vistara|akasa|spicejet|cleartrip|yatra|oyo|airbnb|redbus|ixigo|agoda|booking\.com|treebo|fabhotel|hotel/],
  ['Entertainment', /bookmyshow|pvr|inox|cinepolis|district|paytm insider|steam|playstation|xbox|dream11|gaming/],
  ['Bills & Recharges', /recharge|airtel|jio\b|reliance jio|vodafone|\bvi\b|bsnl|dth|tata ?play|tatasky|broadband|act fibernet|hathway|postpaid|prepaid/],
  ['Utilities', /electricity|bescom|tneb|msedcl|mseb|tata power|adani electricity|bses|torrent power|cesc|water bill|jal board|mahanagar gas|igl|indane|bharat ?gas|hp gas|gas bill|bbps/],
  ['Healthcare', /pharmeasy|1mg|tata 1mg|netmeds|apollo|hospital|clinic|medplus|practo|diagnostic|pathlab|lal path|thyrocare|pharmacy|chemist|medical/],
  ['Insurance', /\blic\b|insurance|policybazaar|acko|ergo|lombard|star health|max life|bajaj allianz|digit insurance|niva bupa|care health/],
  ['Investments', /zerodha|groww|upstox|kuvera|mutual ?fund|\bsip\b|\bnps\b|indmoney|smallcase|angel ?one|paytm money|5paisa|coin by|etmoney|bse ?star|nse clearing|iccl|indian clearing/],
  ['Education', /udemy|coursera|byju|unacademy|school|college|university|tuition|fees|vedantu|physics ?wallah|upgrad|simplilearn/],
  ['Rent & Housing', /\brent\b|nobroker|housing\.com|maintenance|society|nestaway|stanza|zolo|cred rentpay/],
  ['Personal Care', /salon|urban ?company|urbanclap|spa\b|barber|lakme|naturals|looks salon|gym|cult\.?fit|cultfit/],
];

export function categorize(text: string, opts: { isCredit?: boolean; isPersonTransfer?: boolean } = {}): Category {
  if (opts.isCredit) return 'Income';
  const t = text.toLowerCase();
  if (/credit ?card.*(payment|bill)|card ?bill|cc ?bill|towards your .*card/.test(t)) return 'Transfers';
  for (const [cat, re] of RULES) {
    if (re.test(t)) return cat;
  }
  if (opts.isPersonTransfer) return 'Transfers';
  return 'Other';
}
