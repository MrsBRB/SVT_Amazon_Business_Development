/* Before launch: the few top-level actions that must be done before any pilot site can launch.
   Shared by all three dashboards. Each page maps its own checklist items onto the steps.
   SVTLaunchPath.render({steps}) where
   steps = [{title, why, items:[{id, title, owner, state}]}]
   o.link(id) may return the attribute that opens an item (default data-open="id").
   state is one of "done", "prog", "wait", "blocked", "todo".
   A step is Done when every item is done. Otherwise it takes its most urgent open state
   (blocked, then waiting, then in progress), and expands to list its steps (works in read-only copies too). */
window.SVTLaunchPath = (() => {
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const LABEL = {done: "Done", prog: "In progress", wait: "Waiting", blocked: "Blocked", todo: "Not started"};
  const RANK = {blocked: 0, wait: 1, prog: 2, todo: 3, done: 4};
  function roll(items) {
    if (!items.length) return "todo";
    if (items.every(i => i.state === "done")) return "done";
    const open = items.filter(i => i.state !== "done");
    if (open.some(i => i.state === "blocked")) return "blocked";
    if (open.some(i => i.state === "wait")) return "wait";
    if (items.some(i => i.state === "prog" || i.state === "done")) return "prog";
    return "todo";
  }
  // Readiness checklist (SVT Team view and hub): launch gates map onto the steps by id; a new gate falls back by area.
  const READINESS_STEPS = [
    ["Reach Agreement","Mike signs in DocHub. Reach can't activate SVT's account until it's signed.",["rd01","rd02"]],
    ["Reach Setup and Training","Service-provider account, locations ONT42 to ONT45 with hours and users, then web and mobile training.",["rd04","rd05","rd06","rd07","rd10","rd11"]],
    ["Relay Garage Connection","Reach sends the setup details to Edmund Park. Amazon needs 2–3 business days, then SVT confirms events flow both ways.",["rd08","rd09"]],
    ["Operating Model and Capacity","Where repairs happen (VTC Fontana, on site, or both) and how much SVT can take each week.",["rd24","rd46","rd47"]],
    ["Site Access and Work Areas","Avetta coverage, the ONT42 work area and stalls, and the ONT43 lot.",["rd13","rd14","rd15","rd16","rd35","rd31","rd32"]],
    ["Techs, Parts and Equipment","Techs assigned, shop hours and service levels, service units, parts, CNG tooling and the Phase 1 spend.",["rd17","rd18","rd19","rd20","rd34","rd36"]],
    ["Billing and Approvals","Invoicing through DTNA / Corcentric and the pre-authorization limit in Reach.",["rd22","rd23"]],
    ["Start Date and Success Measures","Go-live stays TBD until Evan confirms a date and FAS routes work requests to SVT.",["rd25","rd26","rd28"]]];
  const READINESS_AREA = {"Contract & terms":0,"Reach & Relay Garage":1,"Site access & safety":4,"ONT43 site":4,"People, parts & equipment":5,"Billing":6,"Scope & success measures":7,"Communication":7};
  const READINESS_STATE = {"Ready": "done", "In progress": "prog", "Waiting": "wait", "Blocked": "blocked"};
  function renderReadiness(gates, opt) {
    const used = new Set(READINESS_STEPS.flatMap(x => x[2]));
    return render(Object.assign({steps: READINESS_STEPS.map(([title, why, ids], i) => ({title, why,
      items: gates.filter(r => ids.includes(r.id) || (!used.has(r.id) && READINESS_AREA[r.area] === i))
        .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
        .map(r => ({id: r.id, title: r.item, owner: r.owner, state: READINESS_STATE[r.status] || "todo"}))}))}, opt || {}));
  }
  function render(o) {
    const steps = o.steps.filter(s => s.items.length);
    const all = steps.flatMap(s => s.items), n = k => all.filter(i => i.state === k).length;
    const doneItems = n("done"), pct = all.length ? Math.round(doneItems / all.length * 100) : 0;
    const roll1 = steps.map(s => roll(s.items)), nAct = k => roll1.filter(x => x === k).length;
    const seg = ["done", "prog", "wait", "blocked", "todo"].map(k => n(k) ? `<i class="lp-c-${k}" style="flex:${n(k)}" title="${LABEL[k]}: ${n(k)}"></i>` : "").join("");
    const chips = ["blocked", "wait", "prog", "done"].filter(k => nAct(k)).map(k => `<span class="lp-chip lp-${k}">${nAct(k)} ${LABEL[k].toLowerCase()}</span>`).join("");
    const head = `<div class="lp-sumbox"><div class="lp-big"><b>${pct}%</b><span>ready to launch</span></div>
      <div class="lp-sumr"><div class="lp-bar">${seg}</div>
      <div class="lp-line"><b>${nAct("done")} of ${steps.length}</b> launch actions complete · ${doneItems} of ${all.length} steps done</div>
      <div class="lp-chips">${chips}</div></div></div>`;
    const rows = steps.map((s, i) => {
      const st = roll1[i], d = s.items.filter(x => x.state === "done").length, w = Math.round(d / s.items.length * 100);
      const list = s.items.slice().sort((a, b) => RANK[a.state] - RANK[b.state]).map(x =>
        `<li class="lp-${x.state}"><button type="button" class="lp-item" ${o.link ? o.link(x.id) : `data-open="${esc(x.id)}"`}><i></i><span>${esc(x.title)}${x.owner ? `<em>${esc(x.owner)}</em>` : ""}</span><small>${LABEL[x.state]}</small></button></li>`).join("");
      return `<details class="lp-step lp-${st}"><summary><span class="lp-n">${st === "done" ? "✓" : i + 1}</span><b class="lp-t">${esc(s.title)}</b>
        <span class="lp-mini"><i style="width:${w}%"></i></span><span class="lp-cnt">${d}/${s.items.length}</span><span class="lp-st">${LABEL[st]}</span></summary>
        <div class="lp-body">${s.why ? `<p class="lp-why">${esc(s.why)}</p>` : ""}<ul class="lp-items">${list}</ul></div></details>`;
    }).join("");
    return `${head}<div class="lp">${rows}</div><p class="lp-hint">Click an action to see its steps.</p>`;
  }
  return { render, renderReadiness, roll, READINESS_STEPS };
})();
