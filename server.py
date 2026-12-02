#!/usr/bin/env python3
"""Small server for "Missing Contracts".

Serves the static files and forwards three Egg, Inc. API calls to
auxbrain.com (the browser cannot call them directly because of CORS). It also
fetches the contract list from wasmegg-carpet/egg on GitHub and Magma's
contract predictor sheet, and caches both.

Uses only the standard library:  python3 server.py [port]
"""
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
AUXBRAIN = "https://www.auxbrain.com"
ALLOWED_API = {"/ei/bot_first_contact", "/ei_ctx/get_contracts_archive", "/ei/coop_status"}
STATIC = {"/": "index.html", "/index.html": "index.html", "/app.js": "app.js", "/ei.proto": "ei.proto", "/demo-snapshot.json": "demo-snapshot.json"}
REMOTE_DATA = {
    "/data/contracts.json": "https://raw.githubusercontent.com/wasmegg-carpet/egg/main/periodicals/data/contracts.json",
    "/data/customeggs.json": "https://raw.githubusercontent.com/wasmegg-carpet/egg/main/periodicals/data/customeggs.json",
    # Magma's contract predictor, the "Contracts List" tab as CSV.
    "/data/magma.csv": "https://docs.google.com/spreadsheets/d/12S27vKAJW4P1odWh0CtfEZftv5rI9m2VG6A4122qkrA/export?format=csv&gid=586558902",
}
CACHE_TTL = 15 * 60
_cache: dict[str, tuple[float, bytes]] = {}


def fetch_cached(url: str) -> bytes:
    hit = _cache.get(url)
    if hit and time.time() - hit[0] < CACHE_TTL:
        return hit[1]
    with urllib.request.urlopen(url, timeout=30) as r:
        body = r.read()
    _cache[url] = (time.time(), body)
    return body


class Handler(SimpleHTTPRequestHandler):
    def _send(self, code: int, body: bytes, ctype: str) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        path = urllib.parse.urlparse(self.path).path
        if path in STATIC:
            f = ROOT / STATIC[path]
            ctype = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json"}.get(
                f.suffix, "text/plain; charset=utf-8"
            )
            return self._send(200, f.read_bytes(), ctype)
        if path in REMOTE_DATA:
            try:
                ctype = "text/csv; charset=utf-8" if path.endswith(".csv") else "application/json"
                return self._send(200, fetch_cached(REMOTE_DATA[path]), ctype)
            except Exception as e:  # noqa: BLE001
                return self._send(502, f"Could not fetch data: {e}".encode(), "text/plain; charset=utf-8")
        self._send(404, b"Not found", "text/plain")

    def do_POST(self) -> None:
        path = urllib.parse.urlparse(self.path).path
        endpoint = path.removeprefix("/api")
        if not path.startswith("/api/") or endpoint not in ALLOWED_API:
            return self._send(404, b"Not found", "text/plain")
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(min(length, 1_000_000))
        req = urllib.request.Request(
            AUXBRAIN + endpoint,
            data=body,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                self._send(r.status, r.read(), "text/plain")
        except urllib.error.HTTPError as e:
            self._send(e.code, e.read(), "text/plain")
        except Exception as e:  # noqa: BLE001
            self._send(502, f"Upstream error: {e}".encode(), "text/plain; charset=utf-8")


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"Open http://localhost:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
