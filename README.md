# NOVA FX Risk Copilot

A bilingual FX risk workspace for cross-border SMEs and treasury teams. Plain HTML, CSS, and JavaScript on the front end, with an optional zero-dependency Python backend. Built to replace the original Streamlit interface.

Live demo: <https://zhaoyuqiao07-prog.github.io/NOVA-FX-Copilot-2.0-UI-Upgraded/>

## Features

- Bilingual interface: full Chinese/English switching, persisted in localStorage, or set via `?lang=zh` and `?lang=en`
- Live Risk Desk
  - Four currency pairs: `USD/CNH`, `EUR/CNH`, `HKD/CNH`, `GBP/CNH`
  - Four-factor composite score: Market 35%, Macro 25%, Policy 25%, Knowledge 15%
  - Risk gauge, factor breakdown, advisory banner, and 30-day candlestick chart with MA5 and volume
  - Configurable risk appetite mapping (thresholds and hedge ratios) with a live segmented preview
  - Contract and invoice audit from TXT/CSV text, with deterministic simulation for PDF
- Floating Copilot chat widget: a frosted-glass bubble in the bottom-right corner (76 px on desktop, draggable with its position saved in localStorage; 58 px on phones). On desktop the chat panel is open on first load; click the bubble to collapse or reopen it. Drag the top-left grip to resize the panel (360-720 px wide, at least 420 px high, saved in localStorage; double-click the grip to restore the default 404 x 660), and the panel follows the bubble while staying inside the viewport. Add `?chat=0` to the URL to start with the panel collapsed. On phones the panel starts collapsed and opens as a full-screen sheet. The widget turns payout amounts into execution tickets. Two example questions are shown in full at the bottom of the panel and disappear once a question is asked; Clear chat brings them back.
- Strategy Backtest
  - Monthly USD revenue exposure slider
  - 180-day equity curve: unhedged benchmark vs NOVA multi-factor dynamic overlay
  - Metric comparison: annualized volatility, 95% historical VaR, max drawdown, Sharpe ratio, cumulative CNH payout
- Responsive layout: tested at 320, 360, 390, 414, 768, 1024, and 1440 px widths in both languages. Cards stack on phones, and wide charts and tables scroll horizontally inside their own cards so labels stay legible.

## Project structure

```
index.html      Page markup and data-i18n bindings
styles.css      Dark theme, layout, responsive rules, chat widget styles
app.js          i18n, SVG charts, interactions, API calls with local fallback
server.py       Python standard library HTTP server (static files + JSON API on one port)
engine.py       Deterministic risk engine (scores, series, backtest, audit, chat)
```

## Running locally

With the Python backend:

```bash
python3 server.py
# open http://127.0.0.1:8000
```

Set a custom port with `PORT=8781 python3 server.py`.

Without a backend, open `index.html` directly in a browser. The front end falls back to its built-in deterministic engine.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/bootstrap` | Initial payload: pairs, candles, weights, backtest |
| GET | `/api/desk?pair=USD/CNH` | Snapshot for one currency pair |
| POST | `/api/refresh` | Refresh snapshot |
| POST | `/api/mapping` | Apply risk appetite mapping |
| POST | `/api/backtest` | Recompute 180-day backtest for a given revenue |
| POST | `/api/audit` | Audit a contract or invoice |
| POST | `/api/chat` | Copilot reply with deterministic execution ticket |

## Model conventions

- Composite score = `0.35 x market + 0.25 x macro + 0.25 x policy + 0.15 x knowledge`
- Default hedge mapping: score >= 70 -> 80%; 40-70 -> 55%; < 40 -> 30%
- Effective rate = `hedge ratio x MA5 + (1 - hedge ratio) x spot`
- Backtest headline metrics: annualized volatility 4.82% -> 4.13%, max drawdown -3.24% -> -2.41%, Sharpe 0.42 -> 0.83

## Deployment

GitHub Pages is published from the `main` branch root. Any push to `main` updates the live site automatically.

## License

MIT
