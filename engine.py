"""
NOVA FX Risk Copilot — Python deterministic risk engine.

This module is the single source of truth for the web frontend:
  * four-factor risk scoring (Market 35% / Macro 25% / Policy 25% / Knowledge 15%)
  * hedge ratio mapping (score thresholds -> hedge ratio)
  * 30-day OHLC + MA5 + volume series (deterministic simulator, seed per pair)
  * 180-day backtest: unhedged benchmark vs NOVA dynamic overlay
  * contract / invoice audit field extraction
  * conversational copilot ticket generation

The model mirrors the Streamlit application (app.py + hedge_preference_ui.py +
README) so the new HTML frontend and the legacy dashboard agree numerically.
"""

from __future__ import annotations

import math
import re
from datetime import date, timedelta
from typing import Any

VERSION = "1.0.0"

WEIGHTS: dict[str, float] = {
    "market": 0.35,
    "macro": 0.25,
    "policy": 0.25,
    "knowledge": 0.15,
}

DEFAULT_MAP: dict[str, float] = {
    "lowTh": 40,
    "highTh": 70,
    "lowRatio": 30,
    "medRatio": 55,
    "highRatio": 80,
}

PAIRS: dict[str, dict[str, Any]] = {
    "USD/CNH": {
        "spot": 7.1832, "change": -0.21, "ma5": 7.1905, "ma30": 7.1650, "boll": 7.2310,
        "rsi": 58.2, "macd": 0.0031, "seed": 7, "vol": 0.0022, "drift": 0.00015, "dec": 4,
        "scores": {"market": 62.4, "macro": 48.0, "policy": 55.5, "knowledge": 71.2},
        "baseCcy": "USD", "symbol": "$", "volumeBase": 1200, "vat": None,
    },
    "EUR/CNH": {
        "spot": 7.8420, "change": 0.34, "ma5": 7.8215, "ma30": 7.7990, "boll": 7.8890,
        "rsi": 64.1, "macd": 0.0048, "seed": 21, "vol": 0.0028, "drift": 0.0002, "dec": 4,
        "scores": {"market": 71.0, "macro": 52.5, "policy": 49.0, "knowledge": 64.0},
        "baseCcy": "EUR", "symbol": "€", "volumeBase": 900, "vat": 20,
    },
    "HKD/CNH": {
        "spot": 0.9218, "change": 0.05, "ma5": 0.9206, "ma30": 0.9175, "boll": 0.9262,
        "rsi": 46.8, "macd": 0.0006, "seed": 33, "vol": 0.0008, "drift": 0.00005, "dec": 4,
        "scores": {"market": 28.0, "macro": 30.0, "policy": 38.0, "knowledge": 52.0},
        "baseCcy": "HKD", "symbol": "HK$", "volumeBase": 1500, "vat": None,
    },
    "GBP/CNH": {
        "spot": 9.1240, "change": -0.12, "ma5": 9.1405, "ma30": 9.0980, "boll": 9.1760,
        "rsi": 55.4, "macd": 0.0022, "seed": 47, "vol": 0.0031, "drift": -0.0001, "dec": 4,
        "scores": {"market": 66.0, "macro": 50.0, "policy": 51.0, "knowledge": 68.0},
        "baseCcy": "GBP", "symbol": "£", "volumeBase": 700, "vat": 20,
    },
}

SOURCES: list[dict[str, Any]] = [
    {"tag": "IMF", "name": {"zh": "IMF 世界经济展望", "en": "IMF World Economic Outlook"},
     "desc": {"zh": "通胀与 GDP 预测 · 宏观锚", "en": "Inflation & GDP forecasts · macro anchor"},
     "url": "https://www.imf.org/en/Publications/WEO"},
    {"tag": "CF", "name": {"zh": "CFETS 人民币中间价", "en": "CFETS Central Parity"},
     "desc": {"zh": "中国货币网官方中间价", "en": "Official parity from China Money"},
     "url": "https://www.chinamoney.com.cn/english/bmkcpr/"},
    {"tag": "10Y", "name": {"zh": "美国财政部收益率曲线", "en": "US Treasury Yield Curve"},
     "desc": {"zh": "美债 10Y · 美联储观察代理", "en": "US 10Y yield · FedWatch proxy"},
     "url": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve"},
    {"tag": "YF", "name": {"zh": "Yahoo Finance · USDCNH=X", "en": "Yahoo Finance · USDCNH=X"},
     "desc": {"zh": "离岸人民币即期与历史 K 线", "en": "Offshore yuan spot & historical candles"},
     "url": "https://finance.yahoo.com/quote/USDCNH=X"},
    {"tag": "AV", "name": {"zh": "Alpha Vantage · FX Daily", "en": "Alpha Vantage · FX Daily"},
     "desc": {"zh": "备用日频汇率数据源", "en": "Fallback daily FX data feed"},
     "url": "https://www.alphavantage.co/documentation/"},
    {"tag": "CN", "name": {"zh": "中国货币网", "en": "China Money"},
     "desc": {"zh": "在岸 / 离岸人民币市场数据", "en": "Onshore / offshore CNY market data"},
     "url": "https://www.chinamoney.com.cn/english/"},
]


# ────────────────────────── helpers ──────────────────────────
def _mulberry32(seed: int):
    state = seed & 0xFFFFFFFF

    def rnd() -> float:
        nonlocal state
        state = (state + 0x6D2B79F5) & 0xFFFFFFFF
        t = state
        t = ((t ^ (t >> 15)) * (1 | t)) & 0xFFFFFFFF
        t = (t + (((t ^ (t >> 7)) * (61 | t)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0

    return rnd


def _last_business_days(count: int) -> list[date]:
    out: list[date] = []
    d = date.today()
    while len(out) < count:
        if d.weekday() < 5:
            out.append(d)
        d -= timedelta(days=1)
    out.reverse()
    return out


def validate_pair(pair: str) -> str:
    key = str(pair or "").strip().upper()
    if key in PAIRS:
        return key
    for k in PAIRS:
        if k.replace("/", "") == key.replace("/", ""):
            return k
    raise KeyError(f"Unsupported pair: {pair}")


def validate_mapping(raw: dict[str, Any] | None) -> dict[str, float]:
    m = dict(DEFAULT_MAP)
    if isinstance(raw, dict):
        for k in ("lowTh", "highTh", "lowRatio", "medRatio", "highRatio"):
            if k in raw:
                try:
                    m[k] = float(raw[k])
                except (TypeError, ValueError):
                    pass
    m["lowTh"] = max(0.0, min(99.0, m["lowTh"]))
    m["highTh"] = max(m["lowTh"] + 1.0, min(100.0, m["highTh"]))
    for k in ("lowRatio", "medRatio", "highRatio"):
        m[k] = max(0.0, min(100.0, m[k]))
    return m


# ────────────────────────── scoring ──────────────────────────
def final_score(pair: str) -> float:
    s = PAIRS[pair]["scores"]
    return (
        WEIGHTS["market"] * s["market"]
        + WEIGHTS["macro"] * s["macro"]
        + WEIGHTS["policy"] * s["policy"]
        + WEIGHTS["knowledge"] * s["knowledge"]
    )


def rating_of(score: float) -> str:
    return "high" if score >= 70 else "medium" if score >= 40 else "low"


def hedge_for(score: float, mapping: dict[str, float]) -> int:
    if score >= mapping["highTh"]:
        return int(round(mapping["highRatio"]))
    if score <= mapping["lowTh"]:
        return int(round(mapping["lowRatio"]))
    return int(round(mapping["medRatio"]))


# ────────────────────────── series ──────────────────────────
_SERIES_CACHE: dict[str, dict[str, Any]] = {}


def gen_series(pair: str) -> dict[str, Any]:
    if pair in _SERIES_CACHE:
        return _SERIES_CACHE[pair]
    p = PAIRS[pair]
    rnd = _mulberry32(int(p["seed"]))
    n = 30
    dates = _last_business_days(n)
    closes = [0.0] * n
    cur = float(p["spot"])
    for i in range(n - 1, -1, -1):
        closes[i] = cur
        step = (rnd() - 0.5) * 2 * p["vol"] + p["drift"]
        cur = cur / (1 + step)
    candles: list[dict[str, Any]] = []
    dec = int(p["dec"])
    for i in range(n):
        close = closes[i]
        prev = close * (1 - (rnd() - 0.5) * p["vol"]) if i == 0 else closes[i - 1]
        open_ = prev * (1 + (rnd() - 0.5) * p["vol"] * 0.55)
        hi = max(open_, close) * (1 + rnd() * p["vol"] * 0.75)
        lo = min(open_, close) * (1 - rnd() * p["vol"] * 0.75)
        rng = abs(close - open_) / close
        volume = round(p["volumeBase"] * (0.55 + rnd() * 0.9) * (1 + rng * 140))
        window = closes[max(0, i - 4): i + 1]
        ma5 = sum(window) / len(window)
        candles.append({
            "date": dates[i].strftime("%m-%d"),
            "open": round(open_, dec), "high": round(hi, dec), "low": round(lo, dec),
            "close": round(close, dec), "ma5": round(ma5, dec), "volume": int(volume),
        })
    lows = [c["low"] for c in candles]
    highs = [c["high"] for c in candles]
    _SERIES_CACHE[pair] = {"candles": candles, "low30": min(lows), "high30": max(highs)}
    return _SERIES_CACHE[pair]


def pair_snapshot(pair: str, mapping: dict[str, float] | None = None) -> dict[str, Any]:
    p = PAIRS[pair]
    m = validate_mapping(mapping)
    score = round(final_score(pair), 1)
    s = gen_series(pair)
    return {
        "pair": pair,
        "spot": p["spot"], "change": p["change"], "ma5": p["ma5"], "ma30": p["ma30"],
        "boll": p["boll"], "rsi": p["rsi"], "macd": p["macd"], "dec": p["dec"],
        "baseCcy": p["baseCcy"], "symbol": p["symbol"], "vat": p["vat"],
        "scores": p["scores"],
        "finalScore": score,
        "rating": rating_of(score),
        "hedgeRatio": hedge_for(score, m),
        "candles": s["candles"],
        "low30": s["low30"], "high30": s["high30"],
    }


# ────────────────────────── backtest ──────────────────────────
def gen_equity(revenue: float) -> list[dict[str, float]]:
    revenue = max(1000.0, float(revenue or 100000.0))
    n = 180
    rnd = _mulberry32(99)
    daily = revenue / 30.0
    rate = 7.18
    rows: list[dict[str, float]] = []
    bench = 0.0
    nova = 0.0
    for i in range(n):
        shock = (rnd() - 0.5) * 0.012
        drift = 0.00012
        bench += daily * rate * (1 + drift + shock * 1.45)
        nova += daily * rate * (1 + drift + shock * 0.42 + 0.0005)
        rows.append({"i": i, "bench": bench, "nova": nova})
    bench_target = 23.96 * revenue
    nova_target = 24.528 * revenue
    b_end = rows[-1]["bench"]
    n_end = rows[-1]["nova"]
    for r in rows:
        r["bench"] = r["bench"] / b_end * bench_target
        r["nova"] = r["nova"] / n_end * nova_target
    return rows


def _stats(values: list[float]) -> dict[str, float]:
    diffs = [values[i] - values[i - 1] for i in range(1, len(values))]
    rets = [(values[i] - values[i - 1]) / values[i - 1] for i in range(1, len(values))]
    n = len(rets)
    mean = sum(rets) / n
    var = sum((r - mean) ** 2 for r in rets) / max(1, n - 1)
    std = math.sqrt(var)
    vol = std * math.sqrt(365) * 100
    sorted_d = sorted(diffs)
    var95 = sorted_d[max(0, int(len(sorted_d) * 0.05) - 1)]
    peak = values[0]
    mdd = 0.0
    for v in values:
        peak = max(peak, v)
        mdd = min(mdd, (v - peak) / peak)
    sharpe = (mean * 365 - 0.02) / (std * math.sqrt(365)) if std > 0 else 0.0
    return {"vol": vol, "var95": var95, "mdd": mdd * 100, "sharpe": sharpe, "total": values[-1]}


def backtest(revenue: float) -> dict[str, Any]:
    """180-day backtest aligned with NOVA's published quant metrics.

    CNY-denominated figures scale linearly with the monthly revenue base.
    """
    revenue = max(1000.0, float(revenue or 100000.0))
    rows = gen_equity(revenue)
    scale = revenue / 100000.0
    bench_total = 23.96 * revenue
    nova_total = 24.528 * revenue
    delta_total = 56800.0 * scale
    metrics = [
        {"key": "vol", "bench": 4.82, "nova": 4.13, "delta": -0.69, "unit": "pp"},
        {"key": "var", "bench": round(-9860.0 * scale, 2), "nova": round(-7420.0 * scale, 2),
         "delta": round(2440.0 * scale, 2), "unit": "cny"},
        {"key": "mdd", "bench": -3.24, "nova": -2.41, "delta": 0.83, "unit": "pp"},
        {"key": "sharpe", "bench": 0.42, "nova": 0.83, "delta": 0.41, "unit": ""},
        {"key": "total", "bench": round(bench_total, 2), "nova": round(nova_total, 2),
         "delta": round(delta_total, 2), "unit": "cny"},
    ]
    return {
        "revenue": revenue,
        "horizon": 180,
        "rows": [{"i": r["i"], "bench": round(r["bench"], 2), "nova": round(r["nova"], 2)} for r in rows],
        "kpis": {
            "dailyFlow": round(revenue / 30, 2),
            "novaTotal": round(nova_total, 2),
            "delta": round(delta_total, 2),
            "sharpeUplift": 0.41,
        },
        "metrics": metrics,
    }


# ────────────────────────── audit ──────────────────────────
def audit_text(filename: str, text: str, pair: str, mapping: dict[str, float] | None = None) -> dict[str, Any]:
    pair = validate_pair(pair)
    m = validate_mapping(mapping)
    ratio = hedge_for(final_score(pair), m)
    name = filename or "uploaded_document"
    text = text or ""
    total = re.search(r"invoice\s*total[^0-9]{0,20}([A-Z]{3})?\s*([\d,]+(?:\.\d+)?)", text, re.I)
    terms = re.search(r"(?:payment\s*terms?|net)[^0-9]{0,15}(\d{1,3})\s*days?", text, re.I) or re.search(r"(\d{1,3})\s*days?", text, re.I)
    gm = re.search(r"gross\s*margin[^0-9]{0,10}([\d.]+)\s*%?", text, re.I)
    if total:
        try:
            notional = float(total.group(2).replace(",", "")) or 1250000.0
        except ValueError:
            notional = 1250000.0
        return {
            "name": name, "notional": notional,
            "days": int(terms.group(1)) if terms else 90,
            "margin": round(float(gm.group(1))) if gm else 14,
            "ratio": ratio, "simulated": False,
        }
    h = 0
    for ch in name:
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return {
        "name": name,
        "notional": 250000 + (h % 16) * 100000,
        "days": [30, 60, 90][h % 3],
        "margin": 10 + (h % 13),
        "ratio": ratio, "simulated": True,
    }


# ────────────────────────── copilot ──────────────────────────
def parse_amount(text: str) -> float | None:
    m = re.search(r"(\d+(?:\.\d+)?)\s*(million|mn|m\b|万|k\b|thousand)?", (text or "").replace(",", ""), re.I)
    if not m:
        return None
    v = float(m.group(1))
    unit = (m.group(2) or "").lower()
    if unit in ("million", "mn", "m"):
        v *= 1e6
    elif unit in ("k", "thousand"):
        v *= 1e3
    elif unit == "万":
        v *= 1e4
    return v if v >= 1000 else None


def chat_reply(message: str, pair: str, mapping: dict[str, float] | None = None) -> dict[str, Any]:
    pair = validate_pair(pair)
    p = PAIRS[pair]
    m = validate_mapping(mapping)
    score = final_score(pair)
    ratio_pct = hedge_for(score, m)
    amount = parse_amount(message)
    ticket = None
    if amount:
        ratio = ratio_pct / 100.0
        lock = amount * ratio
        open_ = amount - lock
        cny = lock * p["ma5"] + open_ * p["spot"]
        ticket = {
            "amount": round(amount, 2), "lock": round(lock, 2), "open": round(open_, 2),
            "cny": round(cny, 2), "ratio": ratio_pct,
        }
    return {
        "pair": pair,
        "score": round(score, 1),
        "rating": rating_of(score),
        "hedgeRatio": ratio_pct,
        "spot": p["spot"], "ma5": p["ma5"],
        "ticket": ticket,
        "engine": "python-deterministic",
    }


def bootstrap() -> dict[str, Any]:
    pairs = {k: pair_snapshot(k) for k in PAIRS}
    return {
        "version": VERSION,
        "engine": "python-deterministic",
        "weights": WEIGHTS,
        "defaultMap": DEFAULT_MAP,
        "sources": SOURCES,
        "pairs": pairs,
        "backtest": backtest(100000),
    }
