/* Shared record store for the SVT Operations pages (Operations Hub, captive-customer transition dashboard).
   SVTStore.init(opts) picks where records live:
     1. the claude.ai artifact database (shared, live) when the page runs as an artifact
     2. a server (tools/serve_ops.py, or the Cloudflare Worker in cloudflare/transition) at api/db when opts.server is true and it answers
     3. this browser's localStorage otherwise
   It returns a context: {store, me:{id,name}, canWrite, save(c,id,before,after), hist(text), rememberName(n)}.
   save() writes only the fields that changed and refuses when someone else changed the same field since
   the record was opened. Needs shared/live.js (SVTLive) loaded first. */
window.SVTStore = (() => {
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(14)), b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  function memStore(colls, load, write, poll) {
    let D = {}; const subs = {};
    const list = c => Object.entries(D[c] || {}).map(([id, v]) => ({id, ...v}));
    const emit = c => (subs[c] || []).forEach(f => f(list(c)));
    return {
      async start() { D = (await load()) || {}; if (poll) setInterval(async () => { try { const n = await load(); if (n && JSON.stringify(n) !== JSON.stringify(D)) { D = n; colls.forEach(emit); } SVTLive.seen({metadata:{fromCache:false}}); } catch (_) { SVTLive.failed(); } }, poll); },
      sub(c, f) { (subs[c] = subs[c] || []).push(f); setTimeout(() => { SVTLive.seen({metadata:{fromCache:false}}); f(list(c)); }, 0); },
      async get(c, id) { return D[c] && D[c][id] ? JSON.parse(JSON.stringify(D[c][id])) : null; },
      async op(op, c, id, data) { const r = await SVTLive.saving(write(op, c, id, data, D)); if (r) D = r; else { D[c] = D[c] || {}; if (op === "set") D[c][id] = data; else if (op === "update") D[c][id] = {...(D[c][id] || {}), ...data}; else delete D[c][id]; } emit(c); },
      reload(n) { D = n; colls.forEach(emit); }
    };
  }
  async function init(o) {
    const note = o.note || (() => {}), toast = o.toast || (m => console.warn(m));
    const ctx = {me:{id:"", name:""}, canWrite:true, store:null};
    if (window.claude && window.claude.use) {
      const user = await window.claude.use("user").catch(() => null), db = await window.claude.use("db").catch(() => null);
      if (!db) return null;
      try { const w = user ? await user.can("data.write") : null; ctx.canWrite = w !== false; } catch (_) {}
      try { ctx.me.id = (user && await user.id()) || ""; const m = user && user.me ? await user.me() : null; ctx.me.name = (m && m.name) || ""; } catch (_) {}
      note("Shared with everyone this page is shared with.");
      ctx.store = {mode:"claude",
        sub(c, f) { db.collection(c).onSnapshot(s => { SVTLive.seen(s); f(s.docs.map(d => ({id:d.id, ...d.data()}))); }, e => { console.warn(c, e && e.code); SVTLive.failed(); f(null); }); },
        async get(c, id) { const s = await db.doc(c + "/" + id).get(); return s.exists ? s.data() : null; },
        async op(op, c, id, data) { const d = db.doc(c + "/" + id); await SVTLive.saving(op === "set" ? d.set(data) : op === "update" ? d.update(data) : d.delete()); }};
    }
    if (!ctx.store && o.server) try {
      const r = await fetch("api/db", {cache:"no-store"});
      if (r.ok && /json/.test(r.headers.get("content-type") || "")) {
        ctx.store = memStore(o.colls, async () => (await fetch("api/db", {cache:"no-store"})).json(), async (op, coll, id, data) => { const x = await fetch("api/db", {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({op, coll, id, data})}); if (!x.ok) throw new Error("save failed " + x.status); return x.json(); }, 4000);
        ctx.store.mode = "server";
        // Behind Cloudflare Access the server knows who is signed in (cloudflare/transition/worker.js).
        try { const m = await fetch("api/me", {cache:"no-store"}); if (m.ok) { const j = await m.json(); if (j && j.email) { ctx.me = {id:j.email, name:j.name || j.email}; ctx.signedIn = true; } } } catch (_) {}
        note(ctx.signedIn ? `Shared with the team. Signed in as ${ctx.me.id}.` : "Local server: shared by everyone using this server.");
      }
    } catch (_) {}
    if (!ctx.store) {
      const K = o.lsKey;
      note("Saved in this browser only. Use the shared link for team use.");
      ctx.store = memStore(o.colls, async () => { try { return JSON.parse(localStorage.getItem(K) || "{}"); } catch (_) { return {}; } }, async (op, c, id, data, D) => { const n = JSON.parse(JSON.stringify(D)); n[c] = n[c] || {}; if (op === "set") n[c][id] = data; else if (op === "update") n[c][id] = {...(n[c][id] || {}), ...data}; else delete n[c][id]; try { localStorage.setItem(K, JSON.stringify(n)); } catch (_) { toast("This browser blocked saving."); } return n; });
      addEventListener("storage", e => { if (e.key === K) try { ctx.store.reload(JSON.parse(e.newValue || "{}")); } catch (_) {} });
      ctx.store.mode = "local";
    }
    const IK = o.idKey || (o.lsKey + "-me");
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(IK) || "{}"); } catch (_) {}
    if (!saved.id) { saved.id = "u" + newId(); try { localStorage.setItem(IK, JSON.stringify(saved)); } catch (_) {} }
    if (!ctx.me.id) ctx.me.id = saved.id; if (!ctx.me.name) ctx.me.name = saved.name || "";
    ctx.rememberName = n => { if (!n || ctx.store.mode === "claude" || ctx.signedIn) return; ctx.me.name = n; try { localStorage.setItem(IK, JSON.stringify({id:ctx.me.id, name:n})); } catch (_) {} };
    ctx.hist = text => ({at:new Date().toISOString(), by:ctx.me.name || "", text});
    ctx.save = async (c, id, before, after) => {
      if (!ctx.canWrite) { toast("You have view-only access. Ask the owner for Contributor access."); return false; }
      const now = new Date().toISOString(), patch = {};
      Object.keys(after).forEach(k => { if (k !== "id" && JSON.stringify(after[k] ?? "") !== JSON.stringify((before || {})[k] ?? "")) patch[k] = after[k]; });
      if (before && !Object.keys(patch).length) return true;
      patch.updatedAt = now; patch.updatedBy = ctx.me.name || "";
      const cur = await ctx.store.get(c, id);
      if (cur && before) { const clash = Object.keys(patch).filter(k => k !== "updatedAt" && k !== "updatedBy" && JSON.stringify(cur[k] ?? "") !== JSON.stringify(before[k] ?? ""));
        if (clash.length) { toast(`${cur.updatedBy || "Someone"} changed ${clash.join(", ")} while you were editing. Reopen the record to see their change; your text is still in the form.`); return false; } }
      try {
        if (cur) await ctx.store.op("update", c, id, patch);
        else { const d = {...after, ...patch, createdAt:now, createdBy:ctx.me.name || ""}; delete d.id; Object.keys(d).forEach(k => d[k] === undefined && delete d[k]); await ctx.store.op("set", c, id, d); }
      } catch (e) { console.warn(e); toast("Couldn't save. Check your connection and try again."); return false; }
      return true;
    };
    if (ctx.store.start) await ctx.store.start();
    return ctx;
  }
  return {init, newId};
})();
