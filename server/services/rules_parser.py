"""
Rule-based parser for Indian bank / UPI / card transaction alerts (email or SMS text).

Python port of mobile/src/lib/parser (same rules, same category names). Used by the
email pipeline *before* Gemini: alerts the rules read confidently never reach the LLM,
and mails with no money amount at all are skipped without an LLM call.
Keep the two implementations in step; both have tests on the same samples.
"""

from __future__ import annotations

import html
import re
from dataclasses import dataclass
from datetime import date, datetime

# ── Categories (match server/ai/prompts.py + "Transfers") ──────────────────────

_RULES: list[tuple[str, re.Pattern]] = [
    ("Subscriptions", r"netflix|spotify|hotstar|jiocinema|jio ?hotstar|prime ?video|youtube ?premium|youtubepremium|sonyliv|zee5|apple\.com|apple services|google ?play|audible|gaana|wynk"),
    ("Software", r"github|openai|chatgpt|anthropic|claude\.ai|\baws\b|amazon web services|google ?cloud|\bgcp\b|microsoft|azure|adobe|notion|figma|canva|vercel|digitalocean|hostinger|godaddy|jetbrains|cursor"),
    ("Dining", r"swiggy(?!.*instamart)|zomato|domino|mcdonald|kfc|starbucks|burger|pizza|cafe|coffee|restaurant|dhaba|eatsure|barbeque|haldiram|\bchai\b|bakery|subway|faasos|box8|biryani"),
    ("Groceries", r"blinkit|zepto|bigbasket|big basket|instamart|dmart|d-mart|jiomart|grofers|reliance fresh|smart bazaar|more retail|nature.?s basket|dunzo|kirana|supermarket|grocer"),
    ("Shopping", r"amazon|amzn|flipkart|myntra|ajio|meesho|nykaa|tata ?cliq|croma|reliance digital|decathlon|ikea|lenskart|snapdeal|firstcry|shoppers stop|lifestyle|westside|pantaloons|zudio|h&m|uniqlo"),
    ("Fuel", r"petrol|diesel|\bfuel\b|hpcl|bpcl|iocl|indian ?oil|bharat petroleum|hindustan petroleum|\bshell\b|nayara|hp pay"),
    ("Transport", r"\buber\b|\bola(?:cabs| cabs|money)?\b|rapido|namma yatri|blusmart|\bmetro\b|fastag|parking|\btoll\b|auto ?rickshaw|bmtc|best bus"),
    ("Travel", r"irctc|makemytrip|make my trip|goibibo|indigo|air ?india|vistara|akasa|spicejet|cleartrip|yatra|\boyo\b|airbnb|redbus|ixigo|agoda|booking\.com|treebo|fabhotel|hotel"),
    ("Entertainment", r"bookmyshow|\bpvr\b|inox|cinepolis|district|paytm insider|steam|playstation|xbox|dream11|gaming"),
    ("Bills & Recharges", r"recharge|airtel|\bjio\b|reliance jio|vodafone|\bvi\b|bsnl|\bdth\b|tata ?play|tatasky|broadband|act fibernet|hathway|postpaid|prepaid"),
    ("Utilities", r"electricity|bescom|tneb|msedcl|mseb|tata power|adani electricity|bses|torrent power|cesc|water bill|jal board|mahanagar gas|\bigl\b|indane|bharat ?gas|hp gas|gas bill|bbps"),
    ("Healthcare", r"pharmeasy|1mg|netmeds|apollo|hospital|clinic|medplus|practo|diagnostic|pathlab|lal path|thyrocare|pharmacy|chemist|medical"),
    ("Insurance", r"\blic\b|insurance|policybazaar|acko|ergo|lombard|star health|max life|bajaj allianz|digit insurance|niva bupa|care health"),
    ("Investments", r"zerodha|groww|upstox|kuvera|mutual ?fund|\bsip\b|\bnps\b|indmoney|smallcase|angel ?one|paytm money|5paisa|coin by|etmoney|bse ?star|nse clearing|iccl|indian clearing"),
    ("Education", r"udemy|coursera|byju|unacademy|school|college|university|tuition|\bfees\b|vedantu|physics ?wallah|upgrad|simplilearn"),
    ("Rent & Housing", r"\brent\b|nobroker|housing\.com|maintenance|society|nestaway|stanza|zolo|cred rentpay"),
    ("Personal Care", r"salon|urban ?company|urbanclap|\bspa\b|barber|lakme|naturals|looks salon|\bgym\b|cult\.?fit|cultfit"),
]
_RULES = [(c, re.compile(p, re.I)) for c, p in _RULES]  # type: ignore[assignment]

_CARD_BILL = re.compile(r"credit ?card.*(payment|bill)|card ?bill|cc ?bill|towards your .*card", re.I)


def categorize(text: str, is_person_transfer: bool = False) -> str:
    """Rule-based category for a merchant/description. Returns 'Other' when unsure."""
    if _CARD_BILL.search(text):
        return "Transfers"
    for cat, rx in _RULES:
        if rx.search(text):
            return cat
    return "Transfers" if is_person_transfer else "Other"


# ── Banks ──────────────────────────────────────────────────────────────────────

_BODY_TO_BANK = [
    (r"\bhdfc\b", "HDFC"), (r"\bicici\b", "ICICI"), (r"\bsbi\b|state bank", "SBI"), (r"\baxis\b", "Axis"),
    (r"\bkotak\b", "Kotak"), (r"\byes bank\b", "Yes Bank"), (r"\bidfc\b", "IDFC First"),
    (r"\bpnb\b|punjab national", "PNB"), (r"bank of baroda|\bbob\b", "Bank of Baroda"), (r"canara", "Canara"),
    (r"union bank", "Union Bank"), (r"indusind", "IndusInd"), (r"federal bank", "Federal Bank"),
    (r"\bau (small finance )?bank", "AU Bank"), (r"\brbl\b", "RBL"), (r"\bamex\b|american express", "Amex"),
    (r"paytm", "PayTM"), (r"phonepe", "PhonePe"), (r"onecard", "OneCard"), (r"\bslice\b", "slice"),
]
_BODY_TO_BANK = [(re.compile(p, re.I), n) for p, n in _BODY_TO_BANK]  # type: ignore[assignment]


def bank_from_text(text: str) -> str | None:
    for rx, name in _BODY_TO_BANK:
        if rx.search(text):
            return name
    return None


# ── Parser ─────────────────────────────────────────────────────────────────────

_AMOUNT = r"(?:rs\.?|inr|₹|rupees)\s*:?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)"
_AMOUNT_AFTER = r"([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr|₹)(?![a-z])"
_ANY_AMOUNT = re.compile(f"{_AMOUNT}|{_AMOUNT_AFTER}", re.I)

_SKIP = [re.compile(p, re.I) for p in (
    r"\b(otp|one[\s-]?time[\s-]?password|verification code)\b",
    r"\b(failed|declined|unsuccessful|could not be processed|has been rejected|insufficient (funds|balance))\b",
    r"\b(is due|due on|due date|due by|will be debited|will be auto[\s-]?debited|scheduled for|payment reminder|min(imum)? amount due|total amount due)\b",
    r"\b(has requested|requested money|collect request|request of rs|is requesting)\b",
    r"\b(pre-?approved|eligible for|apply now|offer|cashback up to|win|lucky|congratulations|loan of up to|limit enhanced)\b",
    r"\bmandate\b.*\b(created|registered|set ?up)\b",
)]

_DEBIT = re.compile(r"\b(debited|debit|spent|paid|sent|withdrawn|withdrawal|deducted|charged|purchase|purchased|payment of|transferred to|txn of|used for|dr\.?)\b", re.I)
_CREDIT = re.compile(r"\b(credited|credit(?!\s*card)|received|deposited|refund(ed)?|reversed|reversal|cashback of|added to your|cr\.?)\b", re.I)

_STOP = r"(?=\s+(?:on|ref\w*|utr|rrn|upi|via|using|thru|through|avl|avbl|bal|dated|info|from|for|is|was|has|not|txn|if|call|sms|-)\b|\s*[.,;(]|\s+\d{1,2}[-/]|\s*$)"
_NAME = r"([a-z0-9][a-z0-9 &._'\-*/]{1,48}?)"

_MERCHANT_DEBIT = [re.compile(p, re.I) for p in (
    rf"\bInfo\s*[:\-]?\s*(?:upi|imps|neft|pos|ecom)?[/\-]?(?:p2[am]|[0-9]+)?[/\-]?(?:[0-9]+[/\-])?{_NAME}{_STOP}",
    rf"\bat\s+{_NAME}{_STOP}",
    rf"\b(?:to|towards|trf to|transfer to|paid to|sent to)\s+(?:vpa\s+)?{_NAME}{_STOP}",
    rf";\s*{_NAME}\s+credited",
    rf"\bfor\s+{_NAME}{_STOP}",
)]

_VPA = re.compile(r"\b([a-z0-9][a-z0-9.\-_]{1,60}@[a-z][a-z0-9]{1,20})\b", re.I)
_ACCOUNT = re.compile(r"(?:a/c|acct|account|ac|card|a/c\s*no\.?)\s*(?:no\.?|number)?\s*(?:ending\s*(?:with|in)?\s*)?[:.]?\s*(?:[x*]+|xx)?\s*-?\s*([0-9]{3,6})\b", re.I)
_MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


@dataclass
class RuleTxn:
    amount: float
    type: str  # 'debit' | 'credit'
    merchant: str | None
    transaction_date: str  # YYYY-MM-DD
    payment_method: str  # values used by the email prompt: UPI, Credit Card, Debit Card, Net Banking, ...
    bank_name: str | None
    category: str
    account: str | None
    confident: bool  # amount + type + merchant + date all found


def _num(s: str) -> float:
    return float(s.replace(",", ""))


def _find_amount(text: str) -> float | None:
    for m in _ANY_AMOUNT.finditer(text):
        before = text[max(0, m.start() - 28):m.start()].lower()
        if re.search(r"(bal|balance|limit|lmt|avl|available|outstanding)[^0-9]*$", before):
            continue
        n = _num(m.group(1) or m.group(2))
        if 0 < n < 1e8:
            return n
    return None


def _find_type(text: str) -> str | None:
    d, c = _DEBIT.search(text), _CREDIT.search(text)
    if not d and not c:
        return None
    if not d:
        return "credit"
    if not c:
        return "debit"
    if re.search(r"credited to (your|ur) (a/?c|account)", text, re.I) and c.start() < d.start():
        return "credit"
    return "debit" if d.start() <= c.start() else "credit"


def _method(text: str) -> str:
    t = text.lower()
    if re.search(r"\bupi\b|\bvpa\b|@[a-z]{2,}\b", t):
        return "UPI"
    if "credit card" in t:
        return "Credit Card"
    if re.search(r"\bdebit card\b|\batm\b", t):
        return "Debit Card"
    if re.search(r"\b(card|pos)\b", t):
        return "Credit Card" if "credit" in t else "Debit Card"
    if re.search(r"\b(neft|imps|rtgs|net ?banking)\b", t):
        return "Net Banking"
    if re.search(r"e-?mandate|auto[\s-]?debit|nach|si\b", t):
        return "Auto-Debit"
    if "wallet" in t:
        return "Wallet"
    return "Other"


def _clean_merchant(raw: str | None) -> str | None:
    if not raw:
        return None
    s = re.sub(r"[*_]+", " ", re.sub(r"\s+", " ", raw)).strip()
    s = re.sub(r"^(m/s|ms\.?|mr\.?|mrs\.?|vpa)\s+", "", s, flags=re.I)
    s = re.sub(r"\s+(pvt|private|ltd|limited|llp|india|technologies|tech|retail|services)\.?$", "", s, flags=re.I).strip()
    if len(s) < 2 or re.fullmatch(r"[0-9\s]+", s):
        return None
    if re.fullmatch(r"(your|ur|a/?c|account|card|bank|the|you|beneficiary|upi|xx\d+|x+\d+)", s, re.I):
        return None
    if re.match(r"(your|ur)\b", s, re.I) or re.search(r"a/?c\s*(no|x)|\bbank a/?c\b", s, re.I):
        return None
    if s == s.upper():
        s = s.title()
    return s


def _merchant_from_vpa(vpa: str) -> str | None:
    local = vpa.split("@")[0]
    if re.fullmatch(r"[0-9]{8,}", local):
        return None
    name = re.sub(r"[.\-_]+", " ", local)
    name = re.sub(r"\b(paytm|pay|upi|ybl|ibl|axl|okicici|okhdfcbank|oksbi|okaxis|q[0-9]+|[0-9]{4,})\b", " ", name, flags=re.I)
    name = re.sub(r"\s+", " ", name).strip()
    return _clean_merchant(name) if len(name) >= 2 else None


def _find_merchant(text: str) -> str | None:
    for rx in _MERCHANT_DEBIT:
        m = rx.search(text)
        if not m:
            continue
        cand = m.group(1)
        if "@" in cand:
            v = _merchant_from_vpa(cand)
            if v:
                return v
            continue
        if "/" in cand:
            segs = [x.strip() for x in cand.split("/") if x.strip() and not x.strip().isdigit()
                    and x.strip().lower() not in ("upi", "p2a", "p2m", "dr", "cr")]
            cand = segs[-1] if segs else ""
        cleaned = _clean_merchant(cand)
        if cleaned and not re.match(r"(a/?c|account|card)", cleaned, re.I) and not re.search(r"\b(bank|a/c)\b.*\d{3}", cleaned, re.I):
            return cleaned
    return None


def _year(y: str) -> int:
    n = int(y)
    return 2000 + n if n < 100 else n


def find_date(text: str) -> date | None:
    m = re.search(r"\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b", text)
    if m:
        d, mo, y = int(m.group(1)), int(m.group(2)), _year(m.group(3))
        try:
            return date(y, mo, d)
        except ValueError:
            pass
    m = re.search(r"\b(\d{4})-(\d{2})-(\d{2})\b", text)
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            pass
    m = re.search(r"\b(\d{1,2})[-\s]?([a-z]{3})[a-z]*[-\s,]?\s?(\d{2,4})\b", text, re.I)
    if m and m.group(2).lower() in _MONTHS:
        try:
            return date(_year(m.group(3)), _MONTHS[m.group(2).lower()], int(m.group(1)))
        except ValueError:
            pass
    return None


def html_to_text(body: str) -> str:
    body = re.sub(r"(?is)<(script|style).*?</\1>", " ", body)
    body = re.sub(r"(?s)<[^>]+>", " ", body)
    return re.sub(r"\s+", " ", html.unescape(body)).strip()


def has_money_amount(text: str) -> bool:
    return _ANY_AMOUNT.search(text) is not None


def should_skip(text: str) -> bool:
    return any(rx.search(text) for rx in _SKIP)


def parse_alert(text: str, received: datetime | None = None, sender: str = "") -> RuleTxn | None:
    """Parse one alert. Returns None if it isn't a completed transaction the rules understand."""
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) < 10 or should_skip(text):
        return None
    amount = _find_amount(text)
    ttype = _find_type(text) if amount else None
    if amount is None or ttype is None:
        return None

    vpa_m = _VPA.search(text)
    vpa = vpa_m.group(1).lower() if vpa_m else None
    merchant = _find_merchant(text) if ttype == "debit" else None
    if not merchant and vpa:
        merchant = _merchant_from_vpa(vpa)
    method = _method(text)
    if not merchant and re.search(r"\batm\b|cash withdrawal", text, re.I):
        merchant = "ATM withdrawal"

    d = find_date(text)
    today = (received or datetime.now()).date()
    if d is None or d > today or (today - d).days > 400:
        d_final, date_ok = today, d is None and received is not None
    else:
        d_final, date_ok = d, True

    acct = _ACCOUNT.search(text)
    is_person = bool(
        method == "UPI" and merchant and re.fullmatch(r"[A-Za-z]+( [A-Za-z]+){0,3}", merchant)
        and (not vpa or re.match(r"[0-9]{8,}@", vpa) or not re.search(r"pay|merchant|store|shop|rzp|razorpay|bharatpe|paytmqr|ezetap|pinelabs", vpa))
    )
    category = categorize(f"{merchant or ''} {vpa or ''} {text}", is_person_transfer=is_person)

    return RuleTxn(
        amount=amount,
        type=ttype,
        merchant=merchant,
        transaction_date=d_final.isoformat(),
        payment_method=method,
        bank_name=bank_from_text(f"{sender} {text}"),
        category=category,
        account=acct.group(1)[-4:] if acct else None,
        confident=bool(merchant) and date_ok,
    )
