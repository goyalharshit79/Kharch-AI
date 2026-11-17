"""Run: cd server && python -m pytest tests -q   (same samples as mobile/src/lib/parser/parser.test.ts)"""

import sys
from datetime import datetime
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from services.rules_parser import categorize, has_money_amount, html_to_text, parse_alert  # noqa: E402

NOW = datetime(2026, 11, 17, 10, 30)

CASES = [
    ("HDFC UPI sent",
     "Sent Rs.250.00 From HDFC Bank A/C *1234 To SWIGGY On 17/11/26 Ref 631245789012 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808",
     dict(amount=250, type="debit", merchant="Swiggy", account="1234", bank_name="HDFC", payment_method="UPI",
          category="Dining", transaction_date="2026-11-17", confident=True)),
    ("SBI UPI trf to person",
     "Dear UPI user A/C X5678 debited by Rs120.0 on date 16Nov26 trf to RAHUL KUMAR Refno 431234567890. -SBI",
     dict(amount=120, type="debit", merchant="Rahul Kumar", category="Transfers", transaction_date="2026-11-16")),
    ("ICICI card spend",
     "INR 1,499.00 spent using ICICI Bank Card XX4321 on 15-Nov-26 on AMAZON PAY INDIA. Avl Limit: INR 1,23,456.78.",
     dict(amount=1499, type="debit", account="4321", category="Shopping", transaction_date="2026-11-15")),
    ("Axis card at merchant",
     "Spent INR 649 Axis Bank Card no. XX9876 17-11-26 10:21:33 at ZOMATO Avl Lmt INR 45000",
     dict(amount=649, merchant="Zomato", category="Dining")),
    ("IMPS with Info",
     "Your A/c XX7788 is debited with INR 3,200.00 on 14-11-2026. Info: IMPS/P2A/631200001111/NOBROKER. Avl Bal INR 20,000.00",
     dict(amount=3200, category="Rent & Housing", payment_method="Net Banking")),
    ("Netflix autopay",
     "Rs.649.00 debited from HDFC Bank Credit Card ending 1234 towards NETFLIX on 17-11-26 via e-mandate.",
     dict(amount=649, category="Subscriptions", payment_method="Credit Card")),
    ("Salary credit", "INR 85,000.00 deposited in HDFC Bank A/c XX1234 on 01-NOV-26 for NEFT Cr-ACME. Avl bal INR 1,02,345.00",
     dict(amount=85000, type="credit")),
]

SKIPS = [
    "OTP is 123456 for txn of INR 2,500.00 at AMAZON on HDFC Bank card ending 1234.",
    "Your ICICI Bank Credit Card XX4321 statement: Total Amount Due Rs 12,450.00, Min Amount Due Rs 625.00, due by 05-Dec-26.",
    "Txn of Rs.500.00 on HDFC Bank A/c XX1234 to merchant@ybl has failed due to insufficient balance.",
    "rahul@ybl has requested money of Rs 300 from you on PhonePe.",
    "Congratulations! You are pre-approved for a Personal Loan of up to Rs 5,00,000. Apply now.",
]


@pytest.mark.parametrize("name,text,expect", CASES, ids=[c[0] for c in CASES])
def test_parse(name, text, expect):
    r = parse_alert(text, received=NOW)
    assert r is not None
    for k, v in expect.items():
        assert getattr(r, k) == v, f"{k}: {getattr(r, k)!r}"


@pytest.mark.parametrize("text", SKIPS)
def test_skips(text):
    assert parse_alert(text, received=NOW) is None


def test_html_and_amount_detection():
    t = html_to_text("<p>Dear Customer,</p><p>Rs.250.00 has been debited&nbsp;from account **1234</p>")
    assert "Rs.250.00 has been debited from account **1234" in t
    assert has_money_amount(t)
    assert not has_money_amount("Your weekly newsletter is here")


def test_categorize():
    assert categorize("BLINKIT COMMERCE") == "Groceries"
    assert categorize("Uber India Systems") == "Transport"
    assert categorize("Random Shop") == "Other"
