/* Captive Transition Hub (SVT site-takeover dashboard) on Cloudflare.
   Serves the built page and a shared store at /api/db (the same API as tools/serve_ops.py), kept in one
   Durable Object so every save is applied in order. Cloudflare Access sits in front and emails a one-time
   code to approved addresses. This Worker also checks the Access token itself, so nothing is served if
   Access is ever switched off or misconfigured. Deploy: see README.md in this folder. */
import PAGE from "../../transition/captive-customer-transition.html";

const COLLS = new Set(["tasks", "progress", "sites", "equipment", "people", "feedback", "checks"]);
const ID = /^[A-Za-z0-9_:.\-]{1,160}$/;
const MAX_BODY = 1_000_000;
const SEC = {"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store"};
const json = (o, s = 200) => new Response(JSON.stringify(o), {status: s, headers: {...SEC, "Content-Type": "application/json; charset=utf-8"}});

// ---- Cloudflare Access token check (RS256, keys from <team>.cloudflareaccess.com/cdn-cgi/access/certs) ----
let KEYS = null, KEYS_AT = 0;
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), c => c.charCodeAt(0));
async function keys(team) {
  if (KEYS && Date.now() - KEYS_AT < 3600e3) return KEYS;
  const r = await fetch(`https://${team}/cdn-cgi/access/certs`);
  const {keys: ks} = await r.json();
  KEYS = {}; for (const k of ks) KEYS[k.kid] = await crypto.subtle.importKey("jwk", k, {name: "RSASSA-PKCS1-v1_5", hash: "SHA-256"}, false, ["verify"]);
  KEYS_AT = Date.now(); return KEYS;
}
async function user(req, env) {
  const tok = req.headers.get("Cf-Access-Jwt-Assertion") || (req.headers.get("Cookie") || "").match(/CF_Authorization=([^;]+)/)?.[1];
  if (!tok || !env.ACCESS_TEAM || !env.ACCESS_AUD) return null;
  const [h, p, s] = tok.split("."); if (!s) return null;
  try {
    const head = JSON.parse(new TextDecoder().decode(b64u(h))), body = JSON.parse(new TextDecoder().decode(b64u(p)));
    const k = (await keys(env.ACCESS_TEAM))[head.kid]; if (!k) return null;
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", k, b64u(s), new TextEncoder().encode(h + "." + p))) return null;
    const aud = [].concat(body.aud || []); const now = Date.now() / 1000;
    if (!aud.includes(env.ACCESS_AUD) || body.exp < now || body.iss !== `https://${env.ACCESS_TEAM}`) return null;
    return body.email ? String(body.email).toLowerCase() : null;
  } catch (_) { return null; }
}
const nameOf = e => e.split("@")[0].split(/[._-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(" ");

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // Local testing only (wrangler dev): DEV_EMAIL is honored on localhost and never on the deployed site.
    const email = (env.DEV_EMAIL && ["localhost", "127.0.0.1"].includes(url.hostname)) ? env.DEV_EMAIL : await user(req, env);
    if (!email) return new Response("Sign-in required. Open this page from the link you were sent.", {status: 403, headers: {...SEC, "Content-Type": "text/plain"}});
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html"))
      return new Response(PAGE, {headers: {...SEC, "Content-Type": "text/html; charset=utf-8"}});
    if (url.pathname === "/api/me" && req.method === "GET") return json({email, name: nameOf(email)});
    if (url.pathname === "/api/db") {
      const stub = env.STORE.get(env.STORE.idFromName("main"));
      if (req.method === "GET") return stub.fetch("https://store/db");
      if (req.method === "POST") {
        const n = +(req.headers.get("Content-Length") || 0); if (n > MAX_BODY) return json({error: "body size"}, 413);
        let b; try { b = await req.json(); } catch (_) { return json({error: "bad request"}, 400); }
        const {op, coll, id, data} = b || {};
        if (!["set", "update", "delete"].includes(op) || !COLLS.has(coll) || typeof id !== "string" || !ID.test(id) || (op !== "delete" && (typeof data !== "object" || !data || Array.isArray(data))))
          return json({error: "bad request"}, 400);
        return stub.fetch("https://store/db", {method: "POST", body: JSON.stringify({op, coll, id, data: op === "delete" ? null : {...data, updatedBy: nameOf(email)}})});
      }
    }
    return new Response("Not found", {status: 404, headers: SEC});
  }
};

// One Durable Object holds every record. Each document is its own storage key ("coll/id").
export class Store {
  constructor(state) { this.st = state.storage; }
  async all() {
    const D = {}; for (const c of COLLS) D[c] = {};
    for (const [k, v] of await this.st.list()) { const i = k.indexOf("/"), c = k.slice(0, i); if (D[c]) D[c][k.slice(i + 1)] = v; }
    return D;
  }
  async fetch(req) {
    if (req.method === "POST") {
      const {op, coll, id, data} = await req.json(), key = coll + "/" + id;
      if (op === "delete") await this.st.delete(key);
      else if (op === "set") await this.st.put(key, data);
      else await this.st.put(key, {...((await this.st.get(key)) || {}), ...data});
    }
    return json(await this.all());
  }
}
