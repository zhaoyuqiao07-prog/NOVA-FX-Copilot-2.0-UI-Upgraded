"""Classify copilot questions and route non-KB queries to honest replies."""

from __future__ import annotations

import re
from typing import Any

from backend.retrieval import retrieval_match_stats
from backend.utils import expand_retrieval_query, sanitize_user_query

_CJK_RE = re.compile(r"[\u4e00-\u9fff]")

_GREETING_PATTERNS = (
    r"^(你好|您好|哈喽|嗨|在吗|在不在|早上好|下午好|晚上好|谢谢|多谢|再见|拜拜)[啊呀呢吗\s!！。.?？]*$",
    r"^(hello|hi|hey|thanks|thank you|good morning|good afternoon|good evening|bye)[\s!！。.?？]*$",
)
_CAPABILITY_PATTERNS = (
    r"(你是谁|您是谁|你能做什么|你会什么|怎么用|如何使用|帮助)",
    r"\b(who are you|what can you do|how do i use|help me)\b",
)
_ADJACENT_FINANCE_PATTERNS = (
    r"(股票|炒股|a股|基金|比特币|加密货币|以太坊|期货(?!汇率)|国债期货|原油期货|黄金期货)",
    r"\b(stock|stocks|equity|bitcoin|btc|crypto|ethereum|nasdaq|s&p|share price)\b",
)
_IRRELEVANT_PATTERNS = (
    r"(天气|写诗|写一首|笑话|讲个笑话|菜谱|做饭|翻译这|唱首歌)",
    r"\b(weather|poem|joke|recipe|song lyrics)\b",
)
_FX_PATTERNS = (
    r"(套保|套期保值|锁汇|远期|对冲|回款|收款|敞口|汇率|结汇|结售汇|增值税|vat|账期|掉期|期权|跨境|出口|进口|亚马逊|离岸|人民币|美元|欧元|英镑|港币|港元|联系汇率|中间价|升值|贬值|净回款|自然对冲|发票|合同|美联储|降息|加息|通胀|外汇局|工资|日元|运费|独立站|滚动对冲|保证金|流动性)",
    r"\b(hedge|hedging|forward|payout|exposure|fx|forex|usd|eur|gbp|hkd|cnh|cny|vat|settlement|receivable|invoice|swap|option|collar|amazon|shopify|lock|fomc|imf|safe|payroll)\b",
)
_UNSUPPORTED_FX_PATTERNS = (
    r"(奇异期权|波动率曲面|数字人民币|央行数字货币|比特币套保|股票套保)",
    r"\b(exotic option|vol surface|volatility surface|cbdc|bitcoin hedge)\b",
    r"(墨西哥|比索|卢布|卢比|泰铢|韩元|澳元|加元|瑞郎|兰特|新加坡元|新西兰元)",
    r"\b(mxn|rub|inr|thb|krw|aud|cad|chf|zar|sgd|nzd|brl|try)\b",
)

# After Chinese→English expansion, in-scope FX questions typically clear these floors.
_DENSE_IN_SCOPE = 0.28
_HYBRID_IN_SCOPE = 1.0


def query_language(text: str) -> str:
    return "zh" if _CJK_RE.search(text or "") else "en"


def _matches_any(text: str, patterns: tuple[str, ...]) -> bool:
    blob = str(text or "").strip()
    lowered = blob.lower()
    return any(re.search(pattern, blob, re.IGNORECASE) or re.search(pattern, lowered, re.IGNORECASE) for pattern in patterns)


def has_fx_signal(text: str) -> bool:
    return _matches_any(text, _FX_PATTERNS)


def classify_user_query(message: str, pair: str = "USD/CNH") -> dict[str, Any]:
    """
    Route a user question into one of:
    greeting | capability | irrelevant | adjacent_finance | kb_insufficient | fx_in_scope
    """
    clean = sanitize_user_query(message)
    lang = query_language(clean)
    result: dict[str, Any] = {
        "intent": "fx_in_scope",
        "lang": lang,
        "query": clean,
        "search_query": expand_retrieval_query(clean),
        "fx_signal": has_fx_signal(clean),
        "match": {},
    }
    if not clean:
        result["intent"] = "irrelevant"
        return result

    fx_signal = result["fx_signal"]
    if not fx_signal and _matches_any(clean, _GREETING_PATTERNS):
        result["intent"] = "greeting"
        return result
    if _matches_any(clean, _CAPABILITY_PATTERNS) and not fx_signal:
        result["intent"] = "capability"
        return result
    if _matches_any(clean, _UNSUPPORTED_FX_PATTERNS):
        result["intent"] = "kb_insufficient"
        result["match"] = retrieval_match_stats(clean, pair=pair)
        return result
    if not fx_signal and _matches_any(clean, _ADJACENT_FINANCE_PATTERNS):
        result["intent"] = "adjacent_finance"
        return result
    if not fx_signal and _matches_any(clean, _IRRELEVANT_PATTERNS):
        result["intent"] = "irrelevant"
        return result

    match = retrieval_match_stats(clean, pair=pair)
    result["match"] = match
    dense = float(match.get("max_dense") or 0.0)
    hybrid = float(match.get("top_hybrid") or 0.0)
    index_ready = bool(match.get("index_ready"))
    strong_match = (dense >= _DENSE_IN_SCOPE) or (hybrid >= _HYBRID_IN_SCOPE)

    if fx_signal:
        if index_ready and not strong_match:
            result["intent"] = "kb_insufficient"
        else:
            result["intent"] = "fx_in_scope"
        return result

    if strong_match:
        result["intent"] = "fx_in_scope"
        return result

    result["intent"] = "irrelevant"
    return result


def build_routed_answer(route: dict[str, Any], pair: str) -> str:
    intent = route.get("intent")
    lang = route.get("lang") or "zh"
    examples = (
        "例如「下个月有 100 万美元回款，今天应该锁定多少？」"
        if lang == "zh"
        else 'For example: "We have a 1 million USD payout next month — what should we lock today?"'
    )
    if intent == "greeting":
        if lang == "zh":
            return (
                f"你好，我是 NOVA 外汇风险助手，当前工作台是 {pair}。"
                f"可以直接问套保、回款、VAT、账期或风险。{examples}"
            )
        return (
            f"Hello — I am NOVA FX Risk Copilot for {pair}. "
            f"Ask about hedging, payouts, VAT, tenor, or desk risk. {examples}"
        )
    if intent == "capability":
        if lang == "zh":
            return (
                "我可以结合实时风险台、宏观锚和知识库手册，解释跨境收付敞口、套保比例和执行单。"
                f"我不会回答与本知识库无关的闲聊或其它资产交易问题。{examples}"
            )
        return (
            "I explain cross-border exposure, hedge ratios, and execution tickets using the live desk, "
            f"macro anchors, and the playbook library. {examples}"
        )
    if intent == "adjacent_finance":
        if lang == "zh":
            return (
                "这是邻近金融问题，但不属于当前外汇知识库覆盖范围。"
                "NOVA 只处理跨境收付、汇率敞口和套保执行，不提供股票、基金或加密资产的交易建议。"
                f"{examples}"
            )
        return (
            "This is a nearby finance question, but it sits outside the current FX knowledge base. "
            "NOVA covers cross-border receipts, FX exposure, and hedge execution — not stocks, funds, or crypto trading. "
            f"{examples}"
        )
    if intent == "kb_insufficient":
        if lang == "zh":
            return (
                "当前知识库信息不足，无法据此给出可靠手册匹配。"
                "请补充货币对、回款金额、账期或具体风险点后再问。"
                f"{examples}"
            )
        return (
            "The current knowledge base does not contain enough information to answer this reliably. "
            "Please restate the currency pair, payout size, tenor, or the specific risk. "
            f"{examples}"
        )
    if lang == "zh":
        return (
            "这个问题与当前外汇风险知识库无关，因此无法给出套保或回款建议。"
            f"请改问汇率敞口、锁汇、VAT 或结算安排。{examples}"
        )
    return (
        "This question is outside the FX risk knowledge base, so I cannot give a hedge or payout recommendation. "
        f"Please ask about exposure, forwards, VAT, or settlement. {examples}"
    )
