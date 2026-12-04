// End-to-end check of the SVT Operations Hub against the local server.
//   python3 tools/build_pages.py
//   python3 tools/serve_ops.py --port 8765 --data /tmp/ops-e2e.json &   (start from an empty data file)
//   node tools/ops_e2e.js http://127.0.0.1:8765 [screenshot_dir]
// Three browser contexts stand in for two team members and a reviewer (each has its own identity).
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8765", SHOTS = process.argv[3] || "";
const ok = (c, m) => { if (!c) throw new Error("FAILED: " + m); console.log("✓ " + m); };
(async () => {
  const browser = await chromium.launch(), errors = [];
  const person = async name => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } }), p = await ctx.newPage();
    p.on("pageerror", e => errors.push(name + ": " + e.message));
    p.on("console", m => m.type() === "error" && errors.push(name + ": " + m.text()));
    await p.goto(URL + "/#settings"); await p.waitForSelector("text=Service centers");
    await p.fill("#my-name", name); await p.click('form[data-form="name"] button'); return p;
  };
  const d = "#drawer-root form#f", saveDrawer = async p => { await p.click(`${d} .actions button.primary`); await p.waitForSelector(d, { state: "detached" }); };
  const seen = (p, sel) => p.waitForSelector(sel, { timeout: 5000 }).then(() => true, () => false);
  const shot = async (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: false });

  const rev = await person("Rita Reviewer");
  await rev.goto(URL + "/");
  ok(await seen(rev, "h1:has-text('How the work gets done today')"), "Operations Assessment is the landing page");
  ok((await rev.locator("table.ptable tbody tr").count()) === 8, "8 core process review templates preloaded");
  await rev.goto(URL + "/#settings");
  for (const s of ["Ontario", "Fontana"]) { await rev.fill("#new-site", s); await rev.click('form[data-form="add-site"] button'); await rev.waitForSelector(`input[value="${s}"]`); }
  ok(true, "Service centers configured: Ontario, Fontana");

  // 1. A team member reports repeated authorization delays (no process chosen).
  const alex = await person("Alex Tech");
  await alex.goto(URL + "/"); await alex.click(".title [data-act=submit]");
  await alex.check(`${d} input[value=pain]`);
  await alex.fill(`${d} textarea[name=text]`, "Third time this month a brake job sat 3 days waiting for repair authorization from the fleet management company.");
  await alex.click(`${d} summary`); await alex.selectOption(`${d} select[name=site]`, "Ontario");
  await alex.fill(`${d} input[name=link]`, "WO 48213"); await alex.selectOption(`${d} select[name=frequency]`, "Weekly");
  await saveDrawer(alex); ok(true, "1. Team member submitted a pain point with only type, description and a few optional fields");

  // A similar report from another site, sent from the authorization process page (process prefilled).
  const bea = await person("Bea Advisor");
  await bea.goto(URL + "/#process-auth"); await bea.click(".title [data-act=submit]");
  ok(await bea.$eval(`${d} select[name=processKey]`, s => s.value) === "auth", "Submit from a process page prefills the process");
  await bea.check(`${d} input[value=pain]`);
  await bea.fill(`${d} textarea[name=text]`, "Customer portal approvals take days and nobody follows up; the bay stays blocked.");
  await bea.selectOption(`${d} select[name=site]`, "Fontana"); await saveDrawer(bea);

  // 2. Reviewer links report 1 to the authorization process, creates a pain point, groups report 2 under it.
  await rev.goto(URL + "/#inbox"); await rev.waitForSelector("table.inbox a");
  ok((await rev.locator("table.inbox tbody tr").count()) === 2, "Both submissions are in the shared review inbox");
  await rev.click("table.inbox a:has-text('brake job')");
  await rev.fill(`${d} input[name=reviewer]`, "Rita Reviewer"); await rev.selectOption(`${d} select[name=processKey]`, "auth");
  await rev.selectOption(`${d} select[name=findingId]`, "__new"); await rev.fill(`${d} input[name=newFinding]`, "Repairs wait days for customer or FMC authorization");
  await saveDrawer(rev);
  await rev.click("table.inbox a:has-text('Customer portal')");
  await rev.fill(`${d} input[name=reviewer]`, "Rita Reviewer");
  await rev.selectOption(`${d} select[name=findingId]`, { label: "Repairs wait days for customer or FMC authorization (1 reports)" });
  await saveDrawer(rev);
  await rev.goto(URL + "/#findings"); await rev.waitForSelector(".row-item");
  ok(await seen(rev, ".row-item:has-text('2 reports')"), "2. Grouped: one pain point now carries 2 reports from Ontario and Fontana");

  // 3. Document the current handoff, confirm the finding with examples, propose a target workflow.
  await rev.goto(URL + "/#process-auth"); await rev.click("[data-act=edit-proc]");
  await rev.selectOption(`${d} select[name=status]`, "In Review"); await rev.fill(`${d} input[name=reviewer]`, "Rita Reviewer");
  await rev.fill(`${d} textarea[name=howStarts]`, "Advisor sends the estimate after diagnosis.");
  await rev.click(`${d} [data-rows=steps] + button`);
  const row = rev.locator(`${d} [data-rows=steps] .row`).last();
  await row.locator("[data-c=step]").fill("Send estimate"); await row.locator("[data-c=owner]").fill("Service advisor");
  await row.locator("[data-c=system]").fill("FMC portal"); await row.locator("[data-c=handoff]").fill("Customer approver");
  await rev.fill(`${d} textarea[name=handoffs]`, "Advisor to customer approver; approval comes back by portal or phone, then to the technician.");
  await rev.fill(`${d} textarea[name=stalls]`, "No follow-up rule after the estimate is sent.");
  await rev.fill(`${d} textarea[name=target]`, "Follow up at 4 hours, escalate at 24; pre-approved limits for routine repairs.");
  await saveDrawer(rev);
  ok(await seen(rev, "td:has-text('Customer approver')"), "3a. Current handoff documented on the process review");
  await rev.click(".row-item:has-text('Repairs wait days')");
  await rev.selectOption(`${d} select[name=basis]`, "Confirmed in review");
  await rev.click(`${d} [data-rows=evidence] + button`);
  const ev = rev.locator(`${d} [data-rows=evidence] .row`).last();
  await ev.locator("[data-c=kind]").selectOption("Work order"); await ev.locator("[data-c=text]").fill("Estimate sent Mon 9am, approved Thu 2pm");
  await ev.locator("[data-c=ref]").fill("WO 48213"); await ev.locator("[data-c=basis]").selectOption("Confirmed in review");
  await rev.check(`${d} input[name=curated]`); await rev.fill(`${d} input[name=rank]`, "1");
  await rev.fill(`${d} textarea[name=priorityWhy]`, "Reported at two sites; each case keeps a vehicle down for days.");
  await saveDrawer(rev);
  await rev.goto(URL + "/"); await rev.waitForSelector(".rank");
  ok(await seen(rev, ".row-item:has-text('Confirmed in review'):has-text('2 reports')"), "3b. Finding confirmed with work order evidence and curated as top pain point #1");
  await shot(rev, "1-assessment");

  // Proposed target workflow as a recommendation created from the finding.
  await rev.click(".row-item:has(.rank)"); await rev.click("[data-act=rec-from-finding]");
  await rev.fill(`${d} input[name=title]`, "Authorization follow-up rule and pre-approved limits");
  await rev.fill(`${d} textarea[name=change]`, "Follow-up rule plus pre-approved limits with key FMCs.");
  await rev.fill(`${d} textarea[name=target]`, "Advisor sends estimate; follow up at 4h; escalate to account manager at 24h; routine repairs under the limit proceed.");
  await rev.fill(`${d} textarea[name=benefit]`, "Shorter approval waits and less vehicle downtime.");
  await rev.fill(`${d} input[name=measure]`, "Approval turnaround");
  await rev.selectOption(`${d} select[name=impact]`, "High"); await rev.selectOption(`${d} select[name=effortLevel]`, "Low");
  await rev.selectOption(`${d} select[name=status]`, "Ready for Review");
  await saveDrawer(rev);

  // 4. Team reviews, records rationale and adds it to the roadmap with an owner and pilot measure.
  await rev.goto(URL + "/#recommendations"); await rev.click(".row-item:has-text('Authorization follow-up rule')");
  ok(await seen(rev, `.trace:has-text('Third time this month')`), "Recommendation traces to the original feedback");
  await rev.selectOption(`${d} select[name=status]`, "Accepted");
  await rev.fill(`${d} input[name=decisionOwner]`, "Ops Manager");
  await rev.fill(`${d} textarea[name=rationale]`, "High impact, low effort; pilot at Ontario first.");
  await rev.click(`${d} [data-act2=torm]`);
  await rev.waitForSelector(`${d} select[name=horizon]`);
  await rev.fill(`${d} input[name=owner]`, "Ops Manager"); await rev.fill(`${d} input[name=milestone]`, "Pilot live at Ontario by Feb 15");
  const m = rev.locator(`${d} [data-rows=metrics] .row`).first();
  ok(await m.locator("[data-c=name]").inputValue() === "Approval turnaround", "Pilot measure carried from the recommendation");
  await m.locator("[data-c=source]").fill("Shop system work order timestamps"); await m.locator("[data-c=window]").fill("30 days");
  await saveDrawer(rev);
  await rev.goto(URL + "/#roadmap");
  ok(await seen(rev, ".column:has(h3:has-text('Now')) .rcard:has-text('Ops Manager'):has-text('Baseline needed')"), "4. Accepted change is on the roadmap (Now) with owner and measure; shows Baseline needed");
  await shot(rev, "2-roadmap");

  // 5. After a reload, the submitter sees the outcome and the roadmap traces back to the original feedback.
  await alex.goto(URL + "/#mine"); await alex.reload(); await alex.waitForSelector(".ri-why");
  const outcome = await alex.textContent(".ri-why");
  ok(/On the roadmap \(Now/.test(outcome), "5a. Submitter sees the outcome after reload: " + outcome.trim().slice(0, 90));
  ok(await seen(alex, ".hist:has-text('Added to the roadmap')"), "Submitter's history records each step");
  await shot(alex, "3-my-submissions");
  await rev.reload(); await rev.waitForSelector(".rcard"); await rev.click(".rcard");
  ok(await seen(rev, `.trace:has-text('Third time this month'):has-text('Customer portal approvals'):has-text('WO 48213')`), "5b. After reload, roadmap item traces to the recommendation, finding, evidence and both original submissions");
  await shot(rev, "4-trace");
  await rev.click(`.trace a:has-text('Third time')`); await rev.waitForSelector(`${d} select[name=findingId]`);
  ok(await seen(rev, "#drawer-root .chip:has-text('Roadmap:')"), "Links work in both directions (submission → roadmap)");

  // Demo data is labelled and removable without touching real records.
  await rev.goto(URL + "/#settings"); await rev.click("[data-act=demo-load]"); /* 5: 2 sites + 3 submissions; the auth process already has real data, so demo skips it */ await rev.waitForSelector("text=5 demonstration records loaded");
  await rev.goto(URL + "/#inbox"); ok((await rev.locator("table.inbox .chip.demo").count()) === 3, "Demo submissions carry a DEMO label");
  await rev.goto(URL + "/#settings"); await rev.click("[data-act=demo-clear]"); await rev.click("[data-act=demo-clear]");
  await rev.waitForSelector("text=0 demonstration records loaded");
  await rev.goto(URL + "/#inbox"); ok((await rev.locator("table.inbox tbody a").count()) === 2, "Demo data removed; the 2 real submissions remain");

  ok(errors.length === 0, "No page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
