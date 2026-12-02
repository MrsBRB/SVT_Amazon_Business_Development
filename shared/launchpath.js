/* Before launch: the few top-level actions that must be done before any pilot site can launch.
   Shared by all three dashboards. Each page maps its own checklist items onto the steps.
   SVTLaunchPath.render({steps}) where
   steps = [{title, why, items:[{id, title, owner, state}]}]
   o.link(id) may return the attribute that opens an item (default data-open="id").
   state is one of "done", "prog", "wait", "blocked", "todo".
   A step is Done when every item is done. Otherwise it takes its most urgent open state
   (blocked, then waiting, then in progress), and shows the next open item with its owner. */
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
    ["Sign the Reach agreement","Mike signs in DocHub. Reach can't activate SVT's account until it's signed.",["rd01","rd02"]],
    ["Set up SVT in Reach and train the team","Service-provider account, locations ONT42 to ONT45 with hours and users, then web and mobile training.",["rd04","rd05","rd06","rd07","rd10","rd11"]],
    ["Connect Reach to Amazon's Relay Garage","Reach sends the setup details to Edmund Park. Amazon needs 2–3 business days, then SVT confirms events flow both ways.",["rd08","rd09"]],
    ["Decide the operating model and send Evan the capacity plan","Where repairs happen (VTC Fontana, on site, or both) and how much SVT can take each week.",["rd24","rd46","rd47"]],
    ["Get site access and work areas ready","Avetta coverage, the ONT42 work area and stalls, and the ONT43 lot.",["rd13","rd14","rd15","rd16","rd35","rd31","rd32"]],
    ["Technicians, parts and equipment ready","Techs assigned, shop hours and service levels, service units, parts, CNG tooling and the Phase 1 spend.",["rd17","rd18","rd19","rd20","rd34","rd36"]],
    ["Confirm billing and approvals","Invoicing through DTNA / Corcentric and the pre-authorization limit in Reach.",["rd22","rd23"]],
    ["Agree the start date and success measures with Evan","Go-live stays TBD until Evan confirms a date and FAS routes work requests to SVT.",["rd25","rd26","rd28"]]];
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
    const doneN = steps.filter(s => roll(s.items) === "done").length;
    const rows = steps.map((s, i) => {
      const st = roll(s.items), d = s.items.filter(x => x.state === "done").length;
      const next = s.items.filter(x => x.state !== "done").sort((a, b) => RANK[a.state] - RANK[b.state])[0];
      return `<li class="lp-step lp-${st}"><span class="lp-n">${st === "done" ? "✓" : i + 1}</span>
        <div class="lp-main"><div class="lp-head"><b>${esc(s.title)}</b><span class="lp-st">${LABEL[st]}</span></div>
        ${s.why ? `<p class="lp-why">${esc(s.why)}</p>` : ""}
        ${next ? `<button type="button" class="lp-next" ${o.link ? o.link(next.id) : `data-open="${esc(next.id)}"`}><span>Next:</span> ${esc(next.title)}${next.owner ? ` <em>· ${esc(next.owner)}</em>` : ""}</button>` : ""}</div>
        <div class="lp-count"><b>${d}/${s.items.length}</b><span>steps done</span></div></li>`;
    }).join("");
    return `<ol class="lp">${rows}</ol><p class="lp-sum">${doneN} of ${steps.length} launch actions done. Each action rolls up the launch gates behind it. Click <b>Next</b> to open the item.</p>`;
  }
  return { render, renderReadiness, roll, READINESS_STEPS };
})();
