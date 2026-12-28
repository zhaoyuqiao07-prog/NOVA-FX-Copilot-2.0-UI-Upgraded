"""
NOVA FX Risk Copilot - real backend adapter.

This module is the single source of truth for the HTML frontend's JSON API.
It calls the ORIGINAL NOVA backend package (backend/) copied verbatim from
nova_project-main.zip, so every score, candle, metric, backtest, audit and
RAG answer is produced by the exact same functions as the Streamlit app
(app.py + backend/* + risk_constants.py).

The adapter only translates between the real backend's Python/pandas objects
and the compact JSON shape consumed by app.js; it never replaces any model,
formula, threshold or data feed with a simulation of its own.
"""

from __future__ import annotations

import base64
import os
import time
from typing import Any

import backend as B
import risk_constants as RC
from llm_service import set_session_llm_provider
from nova_response import (
    build_contract_audit_llm_context,
    build_copilot_llm_context,
    build_risk_explanation_llm_context,
    generate_nova_response,
    is_ai_enhanced_mode,
)
from query_router import build_routed_answer, classify_user_query

VERSION = "2.0.0-real-backend"
WEIGHTS = dict(B.NOVA_RISK_WEIGHTS)

# Frontend-facing mapping defaults mirror risk_constants.DEFAULT_MAPPING exactly.
DEFAULT_MAP: dict[str, float] = {
    "lowTh": float(RC.DEFAULT_MAPPING["low_threshold"]),
    "highTh": float(RC.DEFAULT_MAPPING["high_threshold"]),
    "lowRatio": round(RC.DEFAULT_MAPPING["low_ratio"] * 100, 1),
    "medRatio": round(RC.DEFAULT_MAPPING["medium_ratio"] * 100, 1),
    "highRatio": round(RC.DEFAULT_MAPPING["high_ratio"] * 100, 1),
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

# Neutral enterprise scenario used to populate the four-factor risk scores on
# the live desk before the user submits a question (mirrors app.py's
# enterprise_assessment_by_pair state after a copilot turn).
_DEFAULT_SCENARIO = (
    "Cross-border export receivable 1,000,000 USD with 90-day payment terms; "
    "evaluate FX exposure and hedging strategy for {pair}."
)


# ────────────────────────── small TTL cache ──────────────────────────
class _TTL:
    def __init__(self, ttl: float):
        self.ttl = ttl
        self.data: dict[Any, tuple[float, Any]] = {}

    def get(self, key: Any):
        hit = self.data.get(key)
        if hit and (time.time() - hit[0]) < self.ttl:
            return hit[1]
        return None

    def set(self, key: Any, value: Any) -> Any:
        self.data[key] = (time.time(), value)
        return value


_KLINE_CACHE = _TTL(180.0)
_DESK_CACHE = _TTL(180.0)
_ENTERPRISE_CACHE = _TTL(300.0)
_HISTORY_CACHE = _TTL(600.0)
_BACKTEST_CACHE = _TTL(300.0)


# ────────────────────────── validation & mapping ──────────────────────────
def validate_pair(pair: str) -> str:
    key = str(pair or "").strip().upper()
    if key in B.SUPPORTED_PAIRS:
        return key
    for k in B.SUPPORTED_PAIRS:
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


def _to_real_mapping(mapping: dict[str, float]) -> dict[str, float]:
    """Frontend mapping -> risk_constants.RiskPreferenceMapping."""
    return {
        "low_threshold": int(round(mapping["lowTh"])),
        "high_threshold": int(round(mapping["highTh"])),
        "low_ratio": mapping["lowRatio"] / 100.0,
        "medium_ratio": mapping["medRatio"] / 100.0,
        "high_ratio": mapping["highRatio"] / 100.0,
    }


def hedge_for(score: float, mapping: dict[str, float]) -> int:
    """Hedge ratio (percent) using the real risk_constants.hedge_ratio_from_score."""
    ratio = RC.hedge_ratio_from_score(score, _to_real_mapping(mapping))
    return int(round(float(ratio) * 100))


def rating_of(score: float) -> str:
    """Rating aligned with risk_constants / risk_engine._risk_rating_from_score."""
    m = RC.DEFAULT_MAPPING
    if score >= m["high_threshold"]:
        return "high"
    if score > m["low_threshold"]:
        return "medium"
    return "low"


def resolve_api_key(api_key: str | None = None, provider: str | None = None) -> str:
    """Prefer the UI session key; fall back to environment secrets."""
    key = str(api_key or "").strip()
    if key:
        return key
    prov = str(provider or "openai").strip().lower()
    if prov == "deepseek":
        env_key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
        if env_key:
            return env_key
    return str(B.get_secure_openai_key() or "").strip()


def configure_llm(provider: str | None = None) -> str:
    prov = str(provider or "openai").strip().lower() or "openai"
    if prov not in ("openai", "deepseek"):
        prov = "openai"
    set_session_llm_provider(prov)
    return prov


def _desk_cache_key(pair: str, gross_sales: float, vat_rate: float | None) -> tuple[Any, ...]:
    return (pair, round(float(gross_sales), 4), None if vat_rate is None else round(float(vat_rate), 4))


def _normalize_gross_sales(raw: Any) -> float:
    try:
        value = float(raw)
    except (TypeError, ValueError):
        value = 10000.0
    return max(0.0, value)


def _normalize_vat_rate(pair: str, raw: Any) -> float | None:
    if pair != "EUR/CNH":
        return None
    if raw is None or raw == "":
        return 0.20
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return 0.20
    if value > 1.0:
        value = value / 100.0
    return max(0.0, min(1.0, value))


def _playbook_payload(docs: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for doc in docs or []:
        out.append({
            "id": doc.get("id", ""),
            "title": doc.get("title", ""),
            "domain": doc.get("domain", ""),
            "score": doc.get("score"),
            "similarity": doc.get("similarity"),
        })
    return out


def _decode_upload_bytes(text: str, file_base64: str | None) -> bytes | None:
    raw_b64 = str(file_base64 or "").strip()
    if raw_b64:
        if "," in raw_b64 and raw_b64.lower().startswith("data:"):
            raw_b64 = raw_b64.split(",", 1)[1]
        try:
            return base64.b64decode(raw_b64, validate=False)
        except (ValueError, TypeError):
            return None
    if text:
        return text.encode("utf-8")
    return None


# ────────────────────────── real backend calls ──────────────────────────
def _kline(pair: str, *, force: bool = False):
    if not force:
        hit = _KLINE_CACHE.get(pair)
        if hit is not None:
            return hit
    df = B.fetch_fx_kline(pair=pair, days=30)
    return _KLINE_CACHE.set(pair, df)


def _desk_metrics(
    pair: str,
    *,
    force: bool = False,
    gross_sales: float | None = None,
    vat_rate: float | None = None,
) -> dict[str, Any]:
    gross = _normalize_gross_sales(10000.0 if gross_sales is None else gross_sales)
    vat = _normalize_vat_rate(pair, vat_rate)
    cache_key = _desk_cache_key(pair, gross, vat)
    if not force:
        hit = _DESK_CACHE.get(cache_key)
        if hit is not None:
            return hit
    df = _kline(pair, force=force)
    metrics = B.get_live_desk_multi_factor_metrics(
        df,
        pair=pair,
        gross_sales_base=gross,
        custom_vat_rate=vat,
    )
    if not df.empty:
        low_30d, high_30d = B.resolve_30d_range_from_kline(df)
        metrics["low_30d"] = low_30d
        metrics["high_30d"] = high_30d
    return _DESK_CACHE.set(cache_key, metrics)


def _enterprise_metrics(
    pair: str,
    scenario: str | None = None,
    *,
    api_key: str | None = None,
    gross_sales: float | None = None,
    vat_rate: float | None = None,
) -> dict[str, Any]:
    """Run the real app.py enterprise assessment pipeline (RAG + IMF + CFETS + TNX)."""
    query = (scenario or _DEFAULT_SCENARIO.format(pair=pair)).strip()
    key_token = "ai" if str(api_key or "").strip() else "local"
    cache_key = (pair, query, key_token, _normalize_gross_sales(10000.0 if gross_sales is None else gross_sales), _normalize_vat_rate(pair, vat_rate))
    hit = _ENTERPRISE_CACHE.get(cache_key)
    if hit is not None:
        return hit
    metrics = _desk_metrics(pair, gross_sales=gross_sales, vat_rate=vat_rate)
    pb = B.generate_dynamic_agent_prompt(query, metrics=metrics)
    em = B.apply_enterprise_risk_assessment(
        metrics,
        query,
        imf_indicators=pb.get("imf_macro_indicators")
        if isinstance(pb.get("imf_macro_indicators"), dict)
        else None,
        china_money=pb.get("china_money"),
        tnx_proxy=pb.get("tnx_proxy"),
        api_key=api_key,
    )
    return _ENTERPRISE_CACHE.set(cache_key, em)


def _factor_scores(
    pair: str,
    *,
    api_key: str | None = None,
    gross_sales: float | None = None,
    vat_rate: float | None = None,
) -> dict[str, float]:
    """Four-factor 0-100 scores from the real enterprise risk assessment."""
    em = _enterprise_metrics(pair, api_key=api_key, gross_sales=gross_sales, vat_rate=vat_rate)
    metrics = _desk_metrics(pair, gross_sales=gross_sales, vat_rate=vat_rate)
    def _num(val, fallback):
        try:
            return round(float(val), 1)
        except (TypeError, ValueError):
            return round(float(fallback or 0.0), 1)
    return {
        "market": _num(em.get("market_score"), metrics.get("market_score")),
        "macro": _num(em.get("macro_score"), metrics.get("macro_score")),
        "policy": _num(em.get("policy_score"), metrics.get("policy_score")),
        "knowledge": _num(em.get("knowledge_score"), metrics.get("knowledge_score")),
    }


def final_score(pair: str) -> float:
    """Weighted composite score from the real backend's four factor scores."""
    s = _factor_scores(pair)
    return sum(WEIGHTS[k] * s[k] for k in ("market", "macro", "policy", "knowledge"))


def _candles(df) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    if df is None or df.empty:
        return out
    for _, row in df.iterrows():
        d = str(row["date"])
        date_label = d[5:10] if len(d) >= 10 else d
        out.append({
            "date": date_label,
            "open": round(float(row["open"]), 4),
            "high": round(float(row["high"]), 4),
            "low": round(float(row["low"]), 4),
            "close": round(float(row["close"]), 4),
            "ma5": round(float(row["ma5"]), 4),
            "volume": int(row["volume"]),
        })
    return out


def pair_snapshot(
    pair: str,
    mapping: dict[str, float] | None = None,
    *,
    force: bool = False,
    api_key: str | None = None,
    provider: str | None = None,
    gross_sales: float | None = None,
    vat_rate: float | None = None,
) -> dict[str, Any]:
    pair = validate_pair(pair)
    m = validate_mapping(mapping)
    configure_llm(provider)
    key = resolve_api_key(api_key, provider)
    df = _kline(pair, force=force)
    metrics = _desk_metrics(pair, force=force, gross_sales=gross_sales, vat_rate=vat_rate)
    scores = _factor_scores(pair, api_key=key or None, gross_sales=gross_sales, vat_rate=vat_rate)
    score = round(sum(WEIGHTS[k] * scores[k] for k in scores), 1)
    candles = _candles(df)
    lows = [c["low"] for c in candles] or [float(metrics.get("low_30d", 0.0))]
    highs = [c["high"] for c in candles] or [float(metrics.get("high_30d", 0.0))]
    meta = B.PAIR_META.get(pair, {})
    vat_pct = int(round((_normalize_vat_rate(pair, vat_rate) or B.VAT_MAP.get(pair, 0.0)) * 100))
    enterprise = _enterprise_metrics(
        pair, api_key=key or None, gross_sales=gross_sales, vat_rate=vat_rate
    )
    explanation = str(enterprise.get("risk_score_explanation") or "")
    ai_risk_narrative = ""
    mode = "local"
    if key:
        routed = generate_nova_response(
            response_type="risk_explanation",
            api_key=key,
            context=build_risk_explanation_llm_context(enterprise),
            local_builder=lambda: {"explanation": explanation},
        )
        mode = str(routed.get("mode") or "local")
        ai_risk_narrative = str(routed.get("ai_risk_narrative") or "")
    return {
        "pair": pair,
        "spot": round(float(metrics["spot"]), 4),
        "change": round(float(metrics.get("pct_change", 0.0)), 4),
        "ma5": round(float(metrics["ma5"]), 4),
        "ma30": round(float(metrics.get("ma30", metrics["ma5"])), 4),
        "boll": round(float(metrics.get("bollinger_upper", metrics["ma5"])), 4),
        "rsi": round(float(metrics.get("net_payout_rsi", 50.0)), 1),
        "macd": round(float(metrics.get("net_payout_macd_histogram", 0.0)), 4),
        "dec": 4,
        "baseCcy": metrics.get("base_ccy") or meta.get("base_ccy", "USD"),
        "symbol": metrics.get("symbol") or meta.get("symbol", "$"),
        "vat": vat_pct,
        "scores": scores,
        "finalScore": score,
        "rating": rating_of(score),
        "hedgeRatio": hedge_for(score, m),
        "candles": candles,
        "low30": float(metrics.get("low_30d", min(lows))),
        "high30": float(metrics.get("high_30d", max(highs))),
        "dataSource": metrics.get("data_source", "simulated_fallback"),
        "riskScoreExplanation": explanation,
        "aiRiskNarrative": ai_risk_narrative,
        "ruleBasedKnowledgeScore": enterprise.get("rule_based_knowledge_score"),
        "llmKnowledgeAdjustment": enterprise.get("llm_knowledge_adjustment"),
        "aiKnowledgeAssessment": enterprise.get("ai_knowledge_assessment"),
        "hedgeStrategyReview": enterprise.get("hedge_strategy_review"),
        "treasuryCopilotReport": enterprise.get("treasury_copilot_report"),
        "mode": mode if key else "local",
        "llmEnhanced": bool(key) and (mode == "ai_enhanced" or bool(enterprise.get("llm_enhanced"))),
        "grossSales": _normalize_gross_sales(10000.0 if gross_sales is None else gross_sales),
    }


def macro_snapshot() -> dict[str, Any]:
    """Live IMF / CFETS / US 10Y anchors already used by the RAG prompt builder."""
    imf_entry = B.get_imf_macro_knowledge_entry() or {}
    imf_indicators = imf_entry.get("macro_indicators") if isinstance(imf_entry, dict) else None
    china_money = B.fetch_china_money_central_parity()
    tnx_proxy = B.fetch_tnx_fedwatch_proxy()
    return {
        "imf": {
            "asOf": (imf_entry or {}).get("as_of_date") or (imf_entry or {}).get("asOf"),
            "indicators": imf_indicators if isinstance(imf_indicators, dict) else None,
            "block": B.format_imf_macro_indicators_block(imf_indicators)
            if isinstance(imf_indicators, dict)
            else "",
        },
        "chinaMoney": china_money,
        "tnx": tnx_proxy,
        "macroLayer": B.build_macro_intelligence_layer(
            china_money, tnx_proxy, imf_indicators=imf_indicators if isinstance(imf_indicators, dict) else None
        ),
    }


# ────────────────────────── backtest ──────────────────────────
def _history():
    hit = _HISTORY_CACHE.get("hist180")
    if hit is not None:
        return hit
    return _HISTORY_CACHE.set("hist180", B.fetch_real_market_data(days=180, pair="USD/CNH"))


def _safe_num(v, default=0.0) -> float:
    try:
        return float(v)
    except (TypeError, ValueError):
        return default


def backtest(revenue: float) -> dict[str, Any]:
    revenue = max(1000.0, float(revenue or 100000.0))
    hit = _BACKTEST_CACHE.get(revenue)
    if hit is not None:
        return hit
    bt = B.advanced_quantitative_analysis(_history(), monthly_revenue=revenue)
    bench = bt["benchmark"]
    nova = bt["nova"]
    cmp = bt["metrics_comparison"]

    bc = [float(x) for x in bench["cumulative_equity"]]
    nc = [float(x) for x in nova["cumulative_equity"]]
    rows = [{"i": i, "bench": round(bc[i], 2), "nova": round(nc[i], 2)} for i in range(min(len(bc), len(nc)))]

    b_vol = _safe_num(cmp["annualized_volatility"]["benchmark"]) * 100
    n_vol = _safe_num(cmp["annualized_volatility"]["nova"]) * 100
    b_var = _safe_num(cmp["var_95"]["benchmark"])
    n_var = _safe_num(cmp["var_95"]["nova"])
    b_mdd = _safe_num(cmp["max_drawdown"]["benchmark"]) * 100
    n_mdd = _safe_num(cmp["max_drawdown"]["nova"]) * 100
    b_sharpe = _safe_num(cmp["sharpe_ratio"]["benchmark"])
    n_sharpe = _safe_num(cmp["sharpe_ratio"]["nova"])
    b_total = _safe_num(cmp["total_value"]["benchmark"])
    n_total = _safe_num(cmp["total_value"]["nova"])

    metrics = [
        {"key": "vol", "bench": round(b_vol, 2), "nova": round(n_vol, 2),
         "delta": round(n_vol - b_vol, 2), "unit": "pp"},
        {"key": "var", "bench": round(b_var, 2), "nova": round(n_var, 2),
         "delta": round(n_var - b_var, 2), "unit": "cny"},
        {"key": "mdd", "bench": round(b_mdd, 2), "nova": round(n_mdd, 2),
         "delta": round(n_mdd - b_mdd, 2), "unit": "pp"},
        {"key": "sharpe", "bench": round(b_sharpe, 2), "nova": round(n_sharpe, 2),
         "delta": round(n_sharpe - b_sharpe, 2), "unit": ""},
        {"key": "total", "bench": round(b_total, 2), "nova": round(n_total, 2),
         "delta": round(n_total - b_total, 2), "unit": "cny"},
    ]
    out = {
        "revenue": revenue,
        "horizon": int(bt.get("observation_days", len(rows))),
        "rows": rows,
        "kpis": {
            "dailyFlow": round(revenue / 30.0, 2),
            "novaTotal": round(n_total, 2),
            "delta": round(n_total - b_total, 2),
            "sharpeUplift": round(n_sharpe - b_sharpe, 3),
        },
        "metrics": metrics,
        "dataSource": bt.get("data_source", "simulated_fallback"),
    }
    return _BACKTEST_CACHE.set(revenue, out)


# ────────────────────────── audit ──────────────────────────
def audit_text(
    filename: str,
    text: str,
    pair: str,
    mapping: dict[str, float] | None = None,
    *,
    file_base64: str | None = None,
    api_key: str | None = None,
    provider: str | None = None,
) -> dict[str, Any]:
    pair = validate_pair(pair)
    m = validate_mapping(mapping)
    configure_llm(provider)
    key = resolve_api_key(api_key, provider)
    name = str(filename or "uploaded_document")
    file_bytes = _decode_upload_bytes(text, file_base64)
    raw = B.audit_contract_file(name, file_bytes, pair=pair)
    desk_ratio = hedge_for(final_score(pair), m)
    extracted_ratio = raw.get("recommended_forward_ratio")
    try:
        ratio = int(round(float(extracted_ratio) * 100)) if extracted_ratio is not None else desk_ratio
    except (TypeError, ValueError):
        ratio = desk_ratio
    document_text = text or B.read_upload_document_text(name, file_bytes)
    local_payload = {
        "name": name,
        "notional": round(_safe_num(raw.get("notional"), 0.0), 2),
        "days": int(raw.get("expected_settlement_days") or 0),
        "margin": int(round(_safe_num(raw.get("gross_margin_pct"), 0.0))),
        "ratio": ratio,
        "deskRatio": desk_ratio,
        "cnhAtRisk": round(_safe_num(raw.get("estimated_cnh_at_risk"), 0.0), 2),
        "simulated": "simulated" in str(raw.get("extraction_mode", "")),
        "status": raw.get("status"),
        "extractionMode": raw.get("extraction_mode"),
        "summary": raw.get("summary", ""),
        "regexHits": raw.get("regex_hits", {}),
    }
    routed = generate_nova_response(
        response_type="contract_audit",
        api_key=key or None,
        context=build_contract_audit_llm_context(raw, pair=pair, document_text=document_text),
        local_builder=lambda: dict(local_payload),
    )
    return {
        **local_payload,
        "mode": routed.get("mode", "local"),
        "aiContractReview": routed.get("ai_contract_review"),
        "llmEnhanced": routed.get("mode") == "ai_enhanced",
    }


# ────────────────────────── copilot / RAG ──────────────────────────
def chat_reply(
    message: str,
    pair: str,
    mapping: dict[str, float] | None = None,
    *,
    api_key: str | None = None,
    provider: str | None = None,
    gross_sales: float | None = None,
    vat_rate: float | None = None,
) -> dict[str, Any]:
    pair = validate_pair(pair)
    m = validate_mapping(mapping)
    configure_llm(provider)
    key = resolve_api_key(api_key, provider)
    clean = B.sanitize_user_query(str(message or ""))[: B._MAX_USER_QUERY_LEN]
    route = classify_user_query(clean, pair=pair)
    intent = str(route.get("intent") or "fx_in_scope")
    if intent != "fx_in_scope":
        match = route.get("match") if isinstance(route.get("match"), dict) else {}
        return {
            "pair": pair,
            "intent": intent,
            "lang": route.get("lang") or "zh",
            "ticket": None,
            "answer": build_routed_answer(route, pair),
            "playbooks": [],
            "engine": "nova-real-backend",
            "match": {
                "maxDense": match.get("max_dense"),
                "topHybrid": match.get("top_hybrid"),
                "searchQuery": route.get("search_query") or clean,
            },
            "mode": "local",
            "llmEnhanced": False,
            "aiEnabled": is_ai_enhanced_mode(key or None),
        }
    metrics = _desk_metrics(pair, gross_sales=gross_sales, vat_rate=vat_rate)
    pb = B.generate_dynamic_agent_prompt(clean, metrics=metrics)
    em = B.apply_enterprise_risk_assessment(
        metrics,
        clean,
        imf_indicators=pb.get("imf_macro_indicators")
        if isinstance(pb.get("imf_macro_indicators"), dict)
        else None,
        china_money=pb.get("china_money"),
        tnx_proxy=pb.get("tnx_proxy"),
        api_key=key or None,
    )
    rag = B.fx_rag_build_response_parts(
        user_query=clean,
        metrics=em,
        pair=pair,
        live_context=pb.get("live_desk_layer"),
        prompt_bundle=pb,
    )

    score = round(_safe_num(em.get("final_risk_score"), final_score(pair)), 1)
    ratio_pct = hedge_for(score, m)
    spot = _safe_num(metrics.get("spot"), 0.0)
    ma5 = _safe_num(metrics.get("ma5"), spot)
    base_ccy = metrics.get("base_ccy") or B.PAIR_META.get(pair, {}).get("base_ccy", "USD")

    amount = B._parse_notional_exposure(clean, base_ccy)
    ticket = None
    if amount and amount > 0:
        ratio = ratio_pct / 100.0
        lock = amount * ratio
        open_ = amount - lock
        cny = lock * ma5 + open_ * spot
        ticket = {
            "amount": round(amount, 2),
            "lock": round(lock, 2),
            "open": round(open_, 2),
            "cny": round(cny, 2),
            "ratio": ratio_pct,
        }

    local_answer = str(rag.get("execution_block") or rag.get("action") or "").strip()
    playbooks = _playbook_payload(rag.get("docs") if isinstance(rag.get("docs"), list) else [])
    local_payload = {
        "pair": pair,
        "score": score,
        "rating": rating_of(score),
        "hedgeRatio": ratio_pct,
        "spot": spot,
        "ma5": ma5,
        "ticket": ticket,
        "answer": local_answer,
        "riskExplanation": str(em.get("risk_score_explanation") or rag.get("risk_score_explanation") or "").strip(),
        "playbooks": playbooks,
        "engine": "nova-real-backend",
        "scores": {
            "market": round(_safe_num(em.get("market_score"), 0.0), 1),
            "macro": round(_safe_num(em.get("macro_score"), 0.0), 1),
            "policy": round(_safe_num(em.get("policy_score"), 0.0), 1),
            "knowledge": round(_safe_num(em.get("knowledge_score"), 0.0), 1),
        },
        "ruleBasedKnowledgeScore": em.get("rule_based_knowledge_score"),
        "llmKnowledgeAdjustment": em.get("llm_knowledge_adjustment"),
        "aiKnowledgeAssessment": em.get("ai_knowledge_assessment"),
        "hedgeStrategyReview": em.get("hedge_strategy_review"),
        "treasuryCopilotReport": em.get("treasury_copilot_report"),
    }
    routed = generate_nova_response(
        response_type="copilot",
        api_key=key or None,
        context=build_copilot_llm_context(
            user_query=clean,
            rag_parts=rag,
            metrics=em,
            prompt_bundle=pb,
        ),
        local_builder=lambda: dict(local_payload),
    )
    ai_narrative = str(routed.get("ai_narrative") or "").strip()
    answer = ai_narrative or local_answer
    match = route.get("match") if isinstance(route.get("match"), dict) else {}
    return {
        **local_payload,
        "intent": "fx_in_scope",
        "lang": route.get("lang") or "zh",
        "answer": answer,
        "deterministicAnswer": local_answer,
        "aiNarrative": ai_narrative,
        "aiKnowledgeReasoning": routed.get("ai_knowledge_reasoning"),
        "match": {
            "maxDense": match.get("max_dense"),
            "topHybrid": match.get("top_hybrid"),
            "searchQuery": route.get("search_query") or clean,
        },
        "mode": routed.get("mode", "local"),
        "llmEnhanced": routed.get("mode") == "ai_enhanced" or bool(em.get("llm_enhanced")),
        "aiEnabled": is_ai_enhanced_mode(key or None),
    }


def bootstrap() -> dict[str, Any]:
    pairs = {k: pair_snapshot(k) for k in B.SUPPORTED_PAIRS}
    return {
        "version": VERSION,
        "engine": "nova-real-backend",
        "weights": WEIGHTS,
        "defaultMap": DEFAULT_MAP,
        "sources": SOURCES,
        "pairs": pairs,
        "backtest": backtest(100000),
    }
