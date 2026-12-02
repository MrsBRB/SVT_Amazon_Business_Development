/* Live sync indicator + field-level save helper shared by all three dashboards.
   SVTLive.seen(snapshot) after every onSnapshot delivery; SVTLive.saving(promise) around writes.
   SVTLive.patch(db, path, before, after) writes only the fields this person changed, after
   checking nobody else saved the record since it was opened. */
window.SVTLive = (() => {
  let last = null, pending = 0, offline = false, el = null;
  const node = () => el || (el = document.getElementById("sync"));
  function paint() {
    const n = node(); if (!n) return;
    const t = last ? last.toLocaleTimeString([], {hour:"numeric", minute:"2-digit"}) : "";
    if (window.__SNAPSHOT) { n.textContent = "Read-only snapshot · " + new Date(window.__SNAPSHOT.at).toLocaleString([], {month:"short", day:"numeric", hour:"numeric", minute:"2-digit"}); n.dataset.state = "live"; return; }
    n.textContent = pending ? "Saving…" : offline ? "Offline · changes sync when you reconnect" : last ? `Live · synced ${t}` : "Connecting…";
    n.dataset.state = pending ? "saving" : offline ? "offline" : "live";
  }
  function seen(snap) { const m = snap && snap.metadata; offline = !!(m && m.fromCache); last = new Date(); paint(); }
  function failed() { offline = true; paint(); }
  async function saving(p) { pending++; paint(); try { return await p; } finally { pending--; last = new Date(); paint(); } }
  const same = (a, b) => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");
  // Returns {ok:true} or {conflict:true}. stamp = field that changes on every save (updatedAt or rev).
  async function patch(db, path, before, after, stamp) {
    const cur = await db.doc(path).get(), c = cur.exists ? cur.data() : null;
    if (c && !same(c[stamp], before[stamp])) return {conflict:true, current:c};
    const out = {};
    Object.keys(after).forEach(k => { if (k !== "id" && !same(after[k], before[k])) out[k] = after[k]; });
    if (!Object.keys(out).length) return {ok:true, nothing:true};
    await saving(c ? db.doc(path).update(out) : db.doc(path).set(after));
    return {ok:true};
  }
  setInterval(paint, 30000);
  addEventListener("online", () => { offline = false; paint(); });
  addEventListener("offline", () => { offline = true; paint(); });
  // Ad hoc refresh of the no-login GitHub Pages copies: fires Brooke's scheduled refresh task
  // through her Claude Code Remote connector. Shown only to the artifact owner, never on the public copy.
  const REFRESH_TASK = "trig_01FPb8pjSbZYKoDQZFMxPbkh";
  async function refreshButton(id) {
    const box = document.getElementById(id);
    if (!box || window.__SNAPSHOT || !window.claude || !window.claude.use) return;
    const u = await window.claude.use("user");
    if (!u || !(await u.isOwner().catch(() => false))) return;
    box.innerHTML = '<button type="button" class="rf-btn" title="Update the no-login copies now instead of waiting for the next scheduled refresh">↻ Refresh no-login copy</button><span class="rf-msg" role="status"></span>';
    box.hidden = false;
    const btn = box.querySelector("button"), msg = box.querySelector(".rf-msg");
    btn.addEventListener("click", async () => {
      btn.disabled = true; msg.textContent = "Starting…";
      try {
        const mcp = await window.claude.use("mcp");
        if (!mcp) throw {code: "unavailable"};
        await mcp.callTool("Claude Code Remote", "fire_trigger", {trigger_id: REFRESH_TASK, text: "Ad hoc refresh requested from the dashboard button."}, {cache: false});
        msg.textContent = "Started. The no-login copy updates in a few minutes.";
        setTimeout(() => { btn.disabled = false; msg.textContent = ""; }, 180000);
      } catch (e) {
        const c = e && e.code;
        msg.textContent = c === "not_granted" || c === "consent_denied" ? "Allow Claude Code Remote for this page to use this button."
          : c === "server_not_connected" || c === "needs_reauth" ? "Connect Claude Code Remote in claude.ai Settings, Connectors."
          : c === "unavailable" ? "Refresh isn't available in this view." : "Couldn't start the refresh. Try again in a minute.";
        btn.disabled = false;
      }
    });
  }
  return {seen, failed, saving, patch, refreshButton};
})();
