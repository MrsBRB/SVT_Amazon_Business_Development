# Working rules for the SVT Amazon dashboards

## Change one, change all (Brooke, Dec 1, 2026)
Anything Brooke changes on the SVT Team dashboard (src/pilot.html) must also be applied to the other dashboards wherever it fits, in the same change:
- Amazon View (src/amazon.html): Amazon-facing. Carry over layout and features, but never internal evidence notes, owners' notes, fees, contract terms, EcoVadis internals, Exhibit A, compensation or ONT45 planning unless Brooke says so.
- Amazon BD Hub (src/hub.html): Brooke only. Carry over anything that helps her track the pilot.
- Put shared pieces in shared/ (for example shared/siteprog.js, shared/shell.css, shared/report.js) so all three pages use the same code.
- Rebuild with `python3 tools/build_pages.py`, check each page renders, publish all changed pages to their artifact URLs, run `python3 tools/build_public.py`, then commit and push.
- Before publishing a page, merge any newer live version (another session may have changed it), and port those changes back into src/.
- Tell Brooke which dashboards changed and anything deliberately left off the Amazon View.

## Links in emails (Brooke, Dec 2, 2026)
Never put a link that needs a sign-in in an email to Mike, Lon, Mark, VVG or Amazon. Use only the no-login GitHub Pages copies:
- SVT Team: https://mrsbrb.github.io/SVT_Amazon_Business_Development/team/ (add #overview, #board, #sites, #ecovadis or #report to jump to a section; #updates still works and lands on the Overview updates panel)
- Amazon View: https://mrsbrb.github.io/SVT_Amazon_Business_Development/amazon/
The claude.ai artifact links are for Brooke only.

## Artifact URLs
- SVT Team (ONT Pilot · SVT Team View): https://claude.ai/artifact/57pZLpxJVW2gb8xTgxj77H → pilot/ont42-pilot-launch.html
- Amazon View: https://claude.ai/artifact/FVQgNvfAAnkuC6uZiwc668 → amazon/ont-pilot-amazon-status.html
- Amazon BD Hub (Brooke only, never public): https://claude.ai/artifact/KNGV7Q89vw2EJNrFfwq3uo → hub/exhibit-a-priority-hub.html
- SVT Operations Hub (internal SVT ops team, never public, not part of change-one-change-all): https://claude.ai/artifact/2osZFKXgAVuXmAFb1ZVzVN → ops/svt-operations-hub.html (source src/ops.html; see OPERATIONS_HUB.md)
- Captive Transition Hub (internal SVT site-takeover master checklist, one copy per location for multi-site rollouts such as Arizona, never public, not part of change-one-change-all): https://claude.ai/artifact/8THT5TrHUKifiYmJ5rqDad → transition/captive-customer-transition.html (source src/transition.html; task list from the team's workbook via `python3 tools/transition_extract.py <xlsx>` → shared/transition-plan.json). Team copy with no claude.ai account: https://captive-transition-hub.brooke-benkert.workers.dev, behind Cloudflare Access (emailed one-time code to approved emails only; its data is separate from the artifact). Redeploy after a rebuild: see cloudflare/transition/README.md.
- Captive Transition Workflow (visual workflow of the transition plan template, drill-in plus a formatted Document view; internal, never public): https://claude.ai/artifact/Jd1AWF5a9TNTQSeCjKrzkj → transition/captive-transition-workflow.html (source src/workflow.html). PDF copy: `node tools/transition_workflow_pdf.js` → transition/guides/SVT-Captive-Transition-Workflow.pdf.

## Headings in title case (Brooke, Dec 11, 2026)
Every heading, tab and section label is in title case: capitalize each word except filler words (a, an, and, as, at, but, by, for, from, in, into, nor, of, on, or, per, the, to, vs, via, with), which stay lowercase unless first or last. Example: "Customer Team", "VVG and Other Partners". shared/titlecase.js (SVTTitle.tc / SVTTitle.apply) does this at render time on the transition pages.
