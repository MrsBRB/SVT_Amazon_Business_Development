#!/usr/bin/env python3
"""Run the SVT Operations Hub on an internal machine, with a shared JSON data file.

  python3 tools/build_pages.py               # builds ops/svt-operations-hub.html from src/ops.html
  python3 tools/serve_ops.py                 # http://127.0.0.1:8765  (this computer only)
  python3 tools/serve_ops.py --host 0.0.0.0 --port 8765 --data /srv/svt-ops/ops-db.json

The page saves through /api/db, so everyone using the same server shares one set of records,
and they persist across reloads and restarts. There is NO sign-in here: only expose it behind
SVT's VPN or an authenticating reverse proxy (see OPERATIONS_HUB.md). Python 3 standard library only.
"""
import argparse, json, os, pathlib, re, tempfile, threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / "ops" / "svt-operations-hub.html"
COLLS = {"sites", "processes", "submissions", "findings", "recs", "roadmap"}
ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
LOCK = threading.Lock()
MAX_BODY = 1_000_000


class Store:
    def __init__(self, path):
        self.path = pathlib.Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.data = json.loads(self.path.read_text()) if self.path.exists() else {}

    def apply(self, op, coll, id_, doc):
        c = self.data.setdefault(coll, {})
        if op == "set":
            c[id_] = doc
        elif op == "update":
            c[id_] = {**c.get(id_, {}), **doc}
        elif op == "delete":
            c.pop(id_, None)
        fd, tmp = tempfile.mkstemp(dir=self.path.parent, suffix=".tmp")
        with os.fdopen(fd, "w") as f:
            json.dump(self.data, f, ensure_ascii=False, indent=1)
        os.replace(tmp, self.path)


def handler(store):
    class H(BaseHTTPRequestHandler):
        def _send(self, code, body, ctype="application/json; charset=utf-8"):
            b = body if isinstance(body, bytes) else body.encode()
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(b)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.end_headers()
            self.wfile.write(b)

        def do_GET(self):
            path = self.path.split("?")[0]
            if path in ("/", "/index.html"):
                if not PAGE.exists():
                    return self._send(500, "Run python3 tools/build_pages.py first.", "text/plain")
                return self._send(200, PAGE.read_bytes(), "text/html; charset=utf-8")
            if path == "/api/me":  # no sign-in here, so the page keeps self-entered names
                return self._send(200, "{}")
            if path == "/api/db":
                with LOCK:
                    return self._send(200, json.dumps(store.data, ensure_ascii=False))
            self._send(404, "Not found", "text/plain")

        def do_POST(self):
            if self.path.split("?")[0] != "/api/db":
                return self._send(404, "Not found", "text/plain")
            n = int(self.headers.get("Content-Length") or 0)
            if n <= 0 or n > MAX_BODY:
                return self._send(413, '{"error":"body size"}')
            try:
                req = json.loads(self.rfile.read(n))
                op, coll, id_, doc = req.get("op"), req.get("coll"), req.get("id"), req.get("data")
                assert op in ("set", "update", "delete") and coll in COLLS and isinstance(id_, str) and ID.match(id_)
                assert op == "delete" or isinstance(doc, dict)
            except Exception:
                return self._send(400, '{"error":"bad request"}')
            with LOCK:
                store.apply(op, coll, id_, doc)
                return self._send(200, json.dumps(store.data, ensure_ascii=False))

        def log_message(self, fmt, *args):
            pass
    return H


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--data", default=str(ROOT / "ops-data" / "ops-db.json"), help="JSON data file (kept out of git)")
    a = ap.parse_args()
    srv = ThreadingHTTPServer((a.host, a.port), handler(Store(a.data)))
    print(f"SVT Operations Hub on http://{a.host}:{a.port}  (data: {a.data})")
    srv.serve_forever()


if __name__ == "__main__":
    main()
