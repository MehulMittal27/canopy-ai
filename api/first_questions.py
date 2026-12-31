"""What the five first questions offer (docs/design/pages/first-questions-1.html to 5).

The labels are in web/words, and the names of the countries come from the browser. A real backend reads the currencies from its rates.
"""
from __future__ import annotations

COUNTRIES = ("BI", "KE", "NP", "PE", "DE")  # the page shows these first, all the others open with one press
THEMES = ("schools", "health", "water", "animals", "food", "climate", "women", "refugees")
FORMS = {"german_ev": "EUR", "austrian": "EUR", "swiss": "CHF", "french": "EUR", "local": None}  # a local NGO has the currency of its country
MIN_DAYS = (7, 14, 28, 56)
_STEPS = (10_000, 50_000, 100_000)  # in euros

# How many zeros the steps get more than in euros, so that every button names an amount a project can need: 0 for a currency close to the euro,
# 2 where a euro is some hundred. Then the currencies with their countries.
_CURRENCIES = {
    0: {
        "EUR": "AD AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA XK", "USD": "EC FM MH PW SV TL US", "GBP": "GB", "CHF": "CH LI",
        "AUD": "AU KI NR TV", "AZN": "AZ", "BAM": "BA", "BBD": "BB", "BHD": "BH", "BND": "BN", "BSD": "BS", "BZD": "BZ", "CAD": "CA", "FJD": "FJ", "GEL": "GE",
        "JOD": "JO", "KWD": "KW", "NZD": "NZ", "OMR": "OM", "PAB": "PA", "SGD": "SG", "TOP": "TO", "XCD": "AG DM GD KN LC VC",
    },
    1: {
        "AED": "AE", "BOB": "BO", "BRL": "BR", "BWP": "BW", "BYN": "BY", "CNY": "CN", "CUP": "CU", "CZK": "CZ", "DKK": "DK", "ERN": "ER", "GHS": "GH", "GTQ": "GT",
        "HNL": "HN", "ILS": "IL PS", "LSL": "LS", "LYD": "LY", "MAD": "MA", "MDL": "MD", "MVR": "MV", "MXN": "MX", "MYR": "MY", "NAD": "NA", "NOK": "NO", "PEN": "PE",
        "PGK": "PG", "PLN": "PL", "QAR": "QA", "RON": "RO", "SAR": "SA", "SBD": "SB", "SCR": "SC", "SEK": "SE", "SLE": "SL", "STN": "ST", "SZL": "SZ", "TJS": "TJ",
        "TMT": "TM", "TND": "TN", "TTD": "TT", "WST": "WS", "ZAR": "ZA", "ZMW": "ZM", "ZWG": "ZW",
    },
    2: {
        "AFN": "AF", "ALL": "AL", "BDT": "BD", "BTN": "BT", "CVE": "CV", "DJF": "DJ", "DOP": "DO", "DZD": "DZ", "EGP": "EG", "ETB": "ET", "GMD": "GM", "GYD": "GY",
        "HTG": "HT", "INR": "IN", "ISK": "IS", "JMD": "JM", "JPY": "JP", "KES": "KE", "KGS": "KG", "LRD": "LR", "MKD": "MK", "MRU": "MR", "MUR": "MU", "MZN": "MZ",
        "NIO": "NI", "NPR": "NP", "PHP": "PH", "RSD": "RS", "RUB": "RU", "SRD": "SR", "THB": "TH", "TRY": "TR", "TWD": "TW", "UAH": "UA", "UYU": "UY", "VUV": "VU", "YER": "YE",
    },
    3: {
        "AMD": "AM", "AOA": "AO", "ARS": "AR", "BIF": "BI", "CDF": "CD", "CLP": "CL", "COP": "CO", "CRC": "CR", "HUF": "HU", "IQD": "IQ", "KHR": "KH", "KMF": "KM",
        "KPW": "KP", "KRW": "KR", "KZT": "KZ", "LKR": "LK", "MGA": "MG", "MMK": "MM", "MNT": "MN", "MWK": "MW", "NGN": "NG", "PKR": "PK", "RWF": "RW", "SDG": "SD",
        "SOS": "SO", "SSP": "SS", "SYP": "SY", "TZS": "TZ", "UGX": "UG", "VES": "VE", "XAF": "CF CG CM GA GQ TD", "XOF": "BF BJ CI GW ML NE SN TG",
    },
    4: {"GNF": "GN", "IDR": "ID", "LAK": "LA", "LBP": "LB", "PYG": "PY", "UZS": "UZ", "VND": "VN"},
    5: {"IRR": "IR"},
}


def offer() -> dict:
    return {
        "countries": COUNTRIES,
        "themes": THEMES,
        "currency": "EUR",
        "currencies": [{"code": code, "countries": used.split(), "steps": [step * 10**zeros for step in _STEPS]} for zeros, group in _CURRENCIES.items() for code, used in group.items()],
        "forms": [{"key": key, "currency": currency} for key, currency in FORMS.items()],
        "min_days": MIN_DAYS,
    }
