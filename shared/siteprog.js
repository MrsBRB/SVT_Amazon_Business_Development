/* Task progress by site: one stacked bar per pilot site, shared by all three dashboards.
   SVTSiteProgress.render({rows, segs, note}) where
   rows = [{code, role, items, isDone, isGate, shared}] (items = the tasks that apply to that site)
   segs = [[label, color, test]] in display order, the first being "done". */
window.SVTSiteProgress = (() => {
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function render(o) {
    const rows = o.rows.filter(r => r.items.length).map(r => {
      const n = r.items.length, done = r.items.filter(o.segs[0][2]).length;
      const gt = r.isGate ? r.items.filter(r.isGate) : [], gd = gt.filter(o.segs[0][2]).length;
      const segs = o.segs.map(([lab, col, f]) => { const c = r.items.filter(f).length; return c ? `<i style="width:${(c / n * 100).toFixed(2)}%;background:${col}" title="${esc(lab)}: ${c}">${c / n >= .07 ? c : ""}</i>` : ""; }).join("");
      const sub = [r.isGate ? (gt.length ? `Gates ${gd} of ${gt.length}` : "No gates") : "", r.shared ? `${r.shared} shared` : ""].filter(Boolean).join(" · ");
      return `<div class="sp-row"><div class="sp-name"><b>${esc(r.code)}</b><span>${esc(r.role || "")}</span></div><div class="sp-bar" role="img" aria-label="${esc(r.code)}: ${done} of ${n} ${esc(o.doneWord || "done")}">${segs}</div><div class="sp-num"><b>${Math.round(done / n * 100)}%</b><span>${done} of ${n} ${esc(o.doneWord || "done")}</span>${sub ? `<span>${sub}</span>` : ""}</div></div>`;
    }).join("");
    return `<div class="sp">${rows || '<p class="sp-sub">No tasks yet.</p>'}</div><div class="sp-key">${o.segs.map(([l, c]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join("")}${o.note ? `<span class="sp-sub">${esc(o.note)}</span>` : ""}</div>`;
  }
  return { render };
})();
