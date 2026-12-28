# NOVA FX Risk Copilot

A bilingual FX risk workspace for cross-border SMEs and treasury teams. Plain HTML, CSS, and JavaScript on the front end, powered by the original NOVA Python backend. Built to replace the original Streamlit interface while keeping the same scoring, data ingestion, backtest, audit, and RAG copilot logic.

Live demo: <https://zhaoyuqiao07-prog.github.io/NOVA-FX-Copilot-2.0-UI-Upgraded/>

## Real backend

The `backend/` package, `risk_constants.py`, `knowledge_llm_intelligence.py`, and `llm_service.py` are copied verbatim from the original `nova_project-main` project. `real_backend.py` adapts their real functions to the compact JSON API used by `app.js`; it does not replace any model, formula, threshold, or data feed. Every score, candle, metric, backtest result, audit result, and copilot answer comes from the same functions the Streamlit app calls:

- `fetch_fx_kline`, `fetch_real_market_data`, `resolve_30d_range_from_kline`
- `get_live_desk_multi_factor_metrics`, `apply_enterprise_risk_assessment`, `build_risk_score_explanation`
- `generate_dynamic_agent_prompt`, `fx_rag_build_response_parts`, `retrieve_knowledge`
- `advanced_quantitative_analysis`
- `audit_contract_file`, `read_upload_document_text`
- `risk_constants.DEFAULT_MAPPING` and `hedge_ratio_from_score`

Live market data uses Yahoo Finance (`USDCNH=X`) and Alpha Vantage, with China Money CFETS central parity and IMF macro anchors; when external feeds are unreachable, the backend falls back to its own structural simulation, exactly as in the original project. Optional FAISS, sentence-transformers, and OpenAI LLM layers degrade gracefully when not installed.

## Features

- Bilingual interface: full Chinese/English switching, persisted in localStorage, or set via `?lang=zh` and `?lang=en`
- Live Risk Desk
  - Four currency pairs: `USD/CNH`, `EUR/CNH`, `HKD/CNH`, `GBP/CNH`
  - Four-factor composite score: Market 35%, Macro 25%, Policy 25%, Knowledge 15%
  - Risk gauge, factor breakdown, advisory banner, and 30-day candlestick chart with MA5 and volume
  - Configurable risk appetite mapping (thresholds and hedge ratios) with a live segmented preview
  - Contract and invoice audit from TXT/CSV text, with deterministic fallback for PDF
- Floating Copilot chat widget: a frosted-glass bubble in the bottom-right corner (76 px on desktop, draggable with its position saved in localStorage; 58 px on phones). On desktop the chat panel is open on first load; click the bubble to collapse or reopen it. Drag the top-left grip to resize the panel (360-720 px wide, at least 420 px high, saved in localStorage; double-click the grip to restore the default 404 x 660), and the panel follows the bubble while staying inside the viewport. Add `?chat=0` to start with the panel collapsed. On phones the panel starts collapsed and opens as a full-screen sheet. The widget turns payout amounts into execution tickets and shows the real RAG execution advisory. Two example questions are shown in full at the bottom of the panel and disappear once a question is asked; Clear chat brings them back.
- Strategy Backtest
  - Monthly USD revenue exposure slider
  - 180-day equity curve: unhedged benchmark vs NOVA multi-factor dynamic overlay
  - Metric comparison: annualized volatility, 95% historical VaR, max drawdown, Sharpe ratio, cumulative CNH payout
- Responsive layout: tested at 320, 360, 390, 414, 768, 1024, and 1440 px widths in both languages. Cards stack on phones, and wide charts and tables scroll horizontally inside their own cards so labels stay legible.

## Project structure

```
index.html                     Page markup and data-i18n bindings
styles.css                     Dark theme, layout, responsive rules, chat widget styles
app.js                         i18n, SVG charts, interactions, API calls with local fallback
server.py                      Python HTTP server (static files + JSON API on one port)
real_backend.py                Adapter from the real NOVA backend to the JSON API
engine.py                      Built-in fallback engine for offline use (file:// or static host)
backend/                       Original NOVA backend package (verbatim from zip)
risk_constants.py              Original hedge-ratio mapping constants
knowledge_llm_intelligence.py  Original AI treasury intelligence layer
llm_service.py                 Original optional OpenAI enhancement layer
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

## Deployment

GitHub Pages publishes static files from the `main` branch root. Any push to `main` updates the live site automatically. To serve the full real NOVA backend online, run `server.py` on a Python-capable host (GitHub Pages is static only and cannot execute Python).

## License

MIT
