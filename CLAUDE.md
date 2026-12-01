# Working rules for the SVT Amazon dashboards

## Change one, change all (Brooke, Dec 1, 2026)
Anything Brooke changes on the SVT Team dashboard (src/pilot.html) must also be applied to the other dashboards wherever it fits, in the same change:
- Amazon View (src/amazon.html): Amazon-facing. Carry over layout and features, but never internal evidence notes, owners' notes, fees, contract terms, EcoVadis internals, Exhibit A, compensation or ONT45 planning unless Brooke says so.
- Amazon BD Hub (src/hub.html): Brooke only. Carry over anything that helps her track the pilot.
- Put shared pieces in shared/ (for example shared/siteprog.js, shared/shell.css, shared/report.js) so all three pages use the same code.
- Rebuild with `python3 tools/build_pages.py`, check each page renders, publish all changed pages to their artifact URLs, run `python3 tools/build_public.py`, then commit and push.
- Before publishing a page, merge any newer live version (another session may have changed it), and port those changes back into src/.
- Tell Brooke which dashboards changed and anything deliberately left off the Amazon View.

## Artifact URLs
- SVT Team (ONT Pilot · SVT Team View): https://claude.ai/artifact/57pZLpxJVW2gb8xTgxj77H → pilot/ont42-pilot-launch.html
- Amazon View: https://claude.ai/artifact/FVQgNvfAAnkuC6uZiwc668 → amazon/ont-pilot-amazon-status.html
- Amazon BD Hub (Brooke only, never public): https://claude.ai/artifact/KNGV7Q89vw2EJNrFfwq3uo → hub/exhibit-a-priority-hub.html
