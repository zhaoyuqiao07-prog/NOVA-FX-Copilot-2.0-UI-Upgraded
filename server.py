"""
NOVA FX Risk Copilot — single-port web server (HTML frontend + real NOVA backend).

The Python backend is the ORIGINAL NOVA backend package (backend/) from
nova_project-main.zip, copied verbatim into this project. real_backend.py
adapts its real functions to the compact JSON API consumed by app.js.

Run locally:   python3 server.py            (http://127.0.0.1:8000)
In sandbox:    PORT is injected by the platform, binds 0.0.0.0:$PORT

Dependencies: numpy, pandas, requests (all optional fallbacks exist in backend).
Optional: faiss-cpu, sentence-transformers, openai (LLM enhancement).

API
  GET  /api/health
  GET  /api/bootstrap
  GET  /api/desk?pair=USD/CNH
  GET  /api/sources
  GET  /api/macro
  POST /api/refresh   {pair, mapping, apiKey, provider, grossSales, vatRate}
  POST /api/mapping   {mapping, pair}
  POST /api/backtest  {revenue}
  POST /api/audit     {filename, text, fileBase64, pair, mapping, apiKey, provider}
  POST /api/chat      {message, pair, mapping, apiKey, provider, grossSales, vatRate}
"""

from __future__ import annotations

import json
import mimetypes
import os
import sys
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))

import real_backend as engine

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", "8000"))
STARTED_AT = time.time()

STATIC_FILES = {"index.html", "styles.css", "app.js", "favicon.ico"}


def _json_default(o):
    return str(o)


class Handler(BaseHTTPRequestHandler):
    server_version = "NovaFX/1.0"

    # ── helpers ──
    def _send(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _json(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False, default=_json_default).encode("utf-8")
        self._send(status, body, "application/json; charset=utf-8")

    def _read_json(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            return {}
        raw = self.rfile.read(min(length, 2_000_000))
        try:
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except (ValueError, UnicodeDecodeError):
            return {}

    def log_message(self, fmt, *args):  # concise logging
        sys.stderr.write("[nova] %s - %s\n" % (self.address_string(), fmt % args))

    # ── GET ──
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/api/health":
            return self._json({
                "ok": True,
                "engine": "nova-real-backend",
                "version": engine.VERSION,
                "uptimeSec": round(time.time() - STARTED_AT, 1),
                "time": datetime.now(timezone.utc).isoformat(),
            })

        if path == "/api/bootstrap":
            return self._json(engine.bootstrap())

        if path == "/api/desk":
            try:
                pair = engine.validate_pair((qs.get("pair") or ["USD/CNH"])[0])
            except KeyError as exc:
                return self._json({"error": str(exc)}, 400)
            gross = (qs.get("grossSales") or [None])[0]
            vat = (qs.get("vatRate") or [None])[0]
            return self._json(engine.pair_snapshot(pair, gross_sales=gross, vat_rate=vat))

        if path == "/api/sources":
            return self._json({"sources": engine.SOURCES})

        if path == "/api/macro":
            return self._json(engine.macro_snapshot())

        # static
        return self._serve_static(path)

    def do_HEAD(self):
        self.do_GET()

    def _serve_static(self, path: str) -> None:
        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        if rel not in STATIC_FILES and not (ROOT / rel).is_file():
            rel = "index.html"
        target = (ROOT / rel).resolve()
        if ROOT not in target.parents and target != ROOT:
            return self._send(403, b"Forbidden", "text/plain")
        if not target.is_file():
            return self._send(404, b"Not found", "text/plain")
        ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if target.suffix == ".html":
            ctype = "text/html; charset=utf-8"
        elif target.suffix in (".js",):
            ctype = "application/javascript; charset=utf-8"
        elif target.suffix == ".css":
            ctype = "text/css; charset=utf-8"
        self._send(200, target.read_bytes(), ctype)

    # ── POST ──
    def do_POST(self):
        path = urlparse(self.path).path
        data = self._read_json()
        try:
            if path == "/api/refresh":
                pair = engine.validate_pair(data.get("pair", "USD/CNH"))
                snap = engine.pair_snapshot(
                    pair,
                    data.get("mapping"),
                    force=True,
                    api_key=data.get("apiKey"),
                    provider=data.get("provider"),
                    gross_sales=data.get("grossSales"),
                    vat_rate=data.get("vatRate"),
                )
                snap["updatedAt"] = datetime.now().strftime("%H:%M:%S")
                snap["source"] = snap.get("dataSource", "nova-real-backend")
                return self._json(snap)

            if path == "/api/mapping":
                pair = engine.validate_pair(data.get("pair", "USD/CNH"))
                m = engine.validate_mapping(data.get("mapping"))
                score = engine.final_score(pair)
                return self._json({
                    "pair": pair,
                    "mapping": m,
                    "score": round(score, 1),
                    "hedgeRatio": engine.hedge_for(score, m),
                })

            if path == "/api/backtest":
                return self._json(engine.backtest(float(data.get("revenue") or 100000)))

            if path == "/api/audit":
                return self._json(engine.audit_text(
                    str(data.get("filename") or ""),
                    str(data.get("text") or ""),
                    data.get("pair", "USD/CNH"),
                    data.get("mapping"),
                    file_base64=data.get("fileBase64"),
                    api_key=data.get("apiKey"),
                    provider=data.get("provider"),
                ))

            if path == "/api/chat":
                return self._json(engine.chat_reply(
                    str(data.get("message") or ""),
                    data.get("pair", "USD/CNH"),
                    data.get("mapping"),
                    api_key=data.get("apiKey"),
                    provider=data.get("provider"),
                    gross_sales=data.get("grossSales"),
                    vat_rate=data.get("vatRate"),
                ))

            return self._json({"error": "Unknown endpoint", "path": path}, 404)
        except KeyError as exc:
            return self._json({"error": str(exc)}, 400)
        except Exception as exc:  # keep the API alive on unexpected input
            detail = str(exc)
            try:
                from llm_service import mask_secrets_in_text
                detail = mask_secrets_in_text(detail)
            except Exception:
                pass
            return self._json({"error": "Internal error", "detail": detail}, 500)


def main() -> None:
    httpd = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    sys.stderr.write(f"[nova] serving {ROOT} on 0.0.0.0:{PORT}\n")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
