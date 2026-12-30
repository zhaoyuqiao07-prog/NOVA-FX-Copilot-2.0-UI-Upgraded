# NOVA FX Risk Copilot

An executive FX risk decision-support workspace for cross-border small and medium enterprises (SMEs) and treasury teams. Created by team omega^2 r (HKU, Statistical Decision Sciences & Mathematics).

Live demo: <https://zhaoyuqiao07-prog.github.io/NOVA-FX-Copilot-2.0-UI-Upgraded/>

## Project Overview

**What problem it solves.** As global trade decentralizes, SMEs in mainland China and Hong Kong are increasingly exposed to foreign exchange (FX) volatility, yet most have no in-house corporate treasury expertise and face low bank credit ceilings. Unilateral currency moves steadily erode their net profit margins. Managing currency risk requires tracking three fast-moving variables at once: short-term market momentum, macroeconomic fundamentals, and sudden monetary-policy interventions. Traditional bank tools fail these businesses because they offer only simplistic single-factor rate predictions with no actionable guidance, and a lack of compliance and treasury knowledge (forwards, natural hedging, multi-currency netting) means hidden FX costs are often discovered only at year-end audits, disrupting cash flow and threatening survival.

**How it works.** NOVA FX Risk Copilot unifies quantitative market signals, macroeconomic indicators, policy information, and an institutional treasury knowledge base into one interpretable assessment. A four-factor model normalizes Market (35%), Macro (25%), Policy (25%), and Knowledge (15%) to a 0-100 scale and combines them into a composite risk score with an interpretable rating and a recommended hedge ratio. A retrieval-augmented generation (RAG) pipeline and an optional bounded LLM layer enrich interpretation and explanation, but never alter the deterministic scores or hedge ratios. Users can describe a real exposure in plain language to move from environment monitoring into enterprise assessment, receive an execution ticket from the conversational copilot, compare hedged vs. unhedged strategies over a 180-day backtest, audit an invoice or contract, and generate a board-ready report.

**Technologies used.** The 2.0 interface is a dependency-free vanilla HTML, CSS, and JavaScript single-page application with inline SVG charts and full Chinese/English internationalization. Locally it connects to the original NOVA Python backend (NumPy, Pandas, requests; optional FAISS, sentence-transformers, and OpenAI/DeepSeek) through a single-port HTTP server. Live market data uses Yahoo Finance and Alpha Vantage with China Money CFETS central parity and IMF macro anchors, plus a deterministic structural simulation fallback when feeds are unreachable. On static hosting where Python cannot run, the front end falls back to a built-in deterministic engine that mirrors the backend's models.

**Current progress.** The full front end and real Python backend are implemented and integrated. The 2.0 UI refresh delivers a high-tech Pixso-inspired visual language, bilingual switching, a first-run usage guide, and a draggable, resizable frosted-glass Copilot widget, published on GitHub Pages. The product runs entirely offline or with a personal API key, with no black boxes and a clear audit trail for every decision. Next steps include capturing a real-data walkthrough for review and deploying the Python API online so the public link runs the full backend.

## Example Result

The numbers below come from one real backend run on `USD/CNH` (structural simulation fallback when Yahoo Finance / Alpha Vantage are unreachable), illustrating the source-of-truth output rather than a single opaque score:

- Four-factor scores: Market `0.0`, Macro `86.7`, Policy `60.0`, Knowledge `28.3`
- Composite risk score `40.9` -> `medium` rating -> recommended hedge ratio `55%`
- 180-day backtest (`$100,000` monthly USD revenue): daily flow `$3,333.33`, cumulative CNH payout `CNY 4,327,128.48`, delta vs. benchmark `-1,110.85`, Sharpe uplift `-0.582`
- Copilot answer: built from live desk metrics, macro anchors, and the top-3 retrieved treasury playbooks, rendered as an execution ticket plus a transparent advisory

Because GitHub Pages is static hosting, the public demo runs the built-in fallback engine; run `server.py` locally to reproduce these exact real-backend results.

## Features

- **First-run usage guide:** a "Use Guide" dialog (`#guidanceDialog`) appears automatically on first load and can be reopened anytime from the top bar. It explains quick start, how to read the risk score and default hedge mapping, how to audit a contract, and how to confirm the data mode.
- **Bilingual interface:** full Chinese/English switching from the top bar, persisted in `localStorage` (`nova-lang`), or set via `?lang=zh` and `?lang=en`.
- **Live Risk Desk**
  - Four currency pairs: `USD/CNH`, `EUR/CNH`, `HKD/CNH`, `GBP/CNH`
  - Four-factor composite score: Market 35%, Macro 25%, Policy 25%, Knowledge 15%
  - Risk gauge, factor breakdown, advisory banner, and 30-day candlestick chart with MA5 and volume
  - Entry points for enterprise exposure scenarios, VAT net payout desk, and macro/ingestion inspection (IMF, CFETS parity, US 10Y)
  - Configurable risk appetite mapping (thresholds and hedge ratios) with a live segmented preview
  - Contract and invoice audit from TXT/CSV text, with deterministic fallback for PDF
- **Floating Copilot chat widget:** a frosted-glass bubble in the bottom-right corner (76 px on desktop, draggable with its position saved in `localStorage`; 58 px on phones). On desktop the chat panel is open on first load; click the bubble to collapse or reopen it. Drag the top-left grip to resize the panel (360-720 px wide, at least 420 px high, saved in `localStorage`; double-click the grip to restore the default 404 x 660), and the panel follows the bubble while staying inside the viewport. Add `?chat=0` to start with the panel collapsed. On phones the panel starts collapsed and opens as a full-screen sheet. The widget turns payout amounts into execution tickets and shows the real RAG execution advisory. Two example questions are shown in full at the bottom of the panel and disappear once a question is asked; Clear chat brings them back.
- **Strategy Backtest**
  - Monthly USD revenue exposure slider
  - 180-day equity curve: unhedged benchmark vs. NOVA multi-factor dynamic overlay
  - Metric comparison: annualized volatility, 95% historical VaR, max drawdown, Sharpe ratio, cumulative CNH payout
- **Responsive layout:** tested at 320, 360, 390, 414, 768, 1024, and 1440 px widths in both languages. Cards stack on phones, and wide charts and tables scroll horizontally inside their own cards so labels stay legible.

## Real backend

The `backend/` package, `risk_constants.py`, `knowledge_llm_intelligence.py`, `llm_service.py`, `nova_response.py`, and `query_router.py` are copied from the original `nova_project-main` project. `real_backend.py` adapts their real functions to the compact JSON API used by `app.js`; it does not replace any model, formula, threshold, or data feed. Every score, candle, metric, backtest result, audit result, and copilot answer comes from the same functions the original Streamlit app calls:

- `fetch_fx_kline`, `fetch_real_market_data`, `resolve_30d_range_from_kline`
- `get_live_desk_multi_factor_metrics`, `apply_enterprise_risk_assessment`, `build_risk_score_explanation`
- `generate_dynamic_agent_prompt`, `fx_rag_build_response_parts`, `retrieve_knowledge`
- `advanced_quantitative_analysis`
- `audit_contract_file`, `read_upload_document_text`
- `risk_constants.DEFAULT_MAPPING` and `hedge_ratio_from_score`

Live market data uses Yahoo Finance (`USDCNH=X`) and Alpha Vantage, with China Money CFETS central parity and IMF macro anchors; when external feeds are unreachable, the backend falls back to its own structural simulation, exactly as in the original project. Optional FAISS, sentence-transformers, and OpenAI LLM layers degrade gracefully when not installed.

## Project structure

```
index.html                     Page markup, usage guide dialog, data-i18n bindings
styles.css                     Dark theme, layout, responsive rules, chat widget styles
app.js                         i18n, SVG charts, guide & chat interactions, API calls with local fallback
server.py                      Python HTTP server (static files + JSON API on one port)
real_backend.py                Adapter from the real NOVA backend to the JSON API
engine.py                      Built-in fallback engine for offline use (file:// or static host)
backend/                       Original NOVA backend package
risk_constants.py              Original hedge-ratio mapping constants
knowledge_llm_intelligence.py  Original AI treasury intelligence layer
llm_service.py                 Original optional OpenAI enhancement layer
nova_response.py               Dual-mode local / AI narrative router
query_router.py                Query intent routing
requirements.txt               Python dependencies for the real backend
```

## Running locally

Install the backend dependencies (numpy, pandas, requests are the core runtime; faiss-cpu and sentence-transformers are optional):

```bash
pip install -r requirements.txt
python3 server.py
# open http://127.0.0.1:8000
```

Set a custom port with `PORT=8781 python3 server.py`. With the server running, `GET /api/health` reports `"engine": "nova-real-backend"`.

Without a Python server (for example, opening `index.html` directly as `file://`, or on GitHub Pages static hosting), the front end falls back to its built-in deterministic engine (`engine.py` logic mirrored in `app.js`). Only a deployed Python server runs the full real NOVA backend.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check (reports `nova-real-backend`) |
| GET | `/api/bootstrap` | Initial payload: pairs, candles, weights, default map, backtest |
| GET | `/api/desk?pair=USD/CNH` | Snapshot for one currency pair |
| GET | `/api/sources` | Data sources list |
| GET | `/api/macro` | IMF, CFETS and US 10Y anchors from the real backend |
| POST | `/api/refresh` | Refresh snapshot from the real backend |
| POST | `/api/mapping` | Apply risk appetite mapping via `risk_constants` |
| POST | `/api/backtest` | Recompute 180-day backtest via `advanced_quantitative_analysis` |
| POST | `/api/audit` | Audit a contract or invoice via `audit_contract_file` |
| POST | `/api/chat` | Copilot reply via `fx_rag_build_response_parts` with execution ticket |

## Model conventions

- Composite score = `0.35 x market + 0.25 x macro + 0.25 x policy + 0.15 x knowledge`
- Default hedge mapping (`risk_constants.DEFAULT_MAPPING`): score >= 67 -> 80%; 34-66 -> 55%; <= 33 -> 30%
- Effective rate = `hedge ratio x MA5 + (1 - hedge ratio) x spot`
- Live market data may fall back to the backend's structural simulation when Yahoo Finance / Alpha Vantage are unreachable
- AI / LLM interpretation is bounded and never alters the deterministic scores or hedge ratios

## Deployment

GitHub Pages publishes static files from the `main` branch root. Any push to `main` updates the live site automatically. To serve the full real NOVA backend online, run `server.py` on a Python-capable host (GitHub Pages is static only and cannot execute Python).

## License

MIT
