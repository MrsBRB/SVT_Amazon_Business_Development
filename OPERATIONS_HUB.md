# SVT Operations Hub

An internal page where the SVT Fleet Solutions maintenance and repair operations team:

- assesses how each core fleet operations process works today
- collects feedback from the people doing the work
- recommends improvements, with evidence
- keeps a shared Now / Next / Later roadmap of the changes SVT agreed to

Daily dispatch, repair queues and work order management stay in the shop systems. In this hub, work order numbers only serve as evidence for recurring process problems.

| | |
|---|---|
| Live page (claude.ai, Brooke owns it) | https://claude.ai/artifact/2osZFKXgAVuXmAFb1ZVzVN |
| Source | `src/ops.html` (uses `shared/shell.css`, `shared/live.js`, `shared/store.js`, `shared/svt-logo.png`) |
| Built page | `ops/svt-operations-hub.html` (`python3 tools/build_pages.py`) |
| Local server | `tools/serve_ops.py` |
| End-to-end check | `tools/ops_e2e.js` |

The hub is **internal only**. It is not part of the public GitHub Pages copy (`docs/`), and `tools/build_public.py` does not touch it. It shares no data with the Amazon dashboards.

## What's in it

| View | What it does |
|---|---|
| **Assessment** (landing page) | Process review progress (Not Started / In Review / Reviewed), curated top pain points with report counts and the reason each is a priority, leading recommendations with the decision each needs, and a short today / wants / roadmap summary. |
| **Process reviews** | Eight preloaded templates with interview questions. Each review records how work starts, a steps table (step, owner, system, hands off to), handoffs, systems, where work stalls, the target workflow, and site or customer variations. Each process links to its feedback, findings, recommendations and roadmap items. |
| **Pain points** | Findings that group related submissions and keep the original text. Evidence items are examples, work order references, source links and interview notes, each marked *Team-reported* or *Confirmed in review*. A reviewer picks the top pain points, ranks them and records why. |
| **Review inbox** | Assign a reviewer, link to a process, group under a pain point (existing or new), link to a recommendation (existing or new), ask the submitter a question, record the outcome, close with a reason or defer to a date. Each submission keeps a history. |
| **My submissions** | Each team member sees the status and outcome of their feedback, including roadmap status, and can answer a reviewer's question. |
| **Recommendations** | The problem and who it affects, supporting findings, proposed change, target workflow, benefit, effort, dependencies, pilot, success measure, baseline, a simple impact / frequency / effort discussion (unknowns allowed) and the decision (rationale, owner, date). Statuses are Draft, Ready for Review, Accepted, Deferred and Declined. **Save and add to roadmap** works from the same record. |
| **Roadmap** | Now / Next / Later, kept separate from delivery status (Not started, In progress, Piloting, Implemented, On hold). Each item shows its owner, milestone, dependencies, measures (data source, window, baseline, target, result) and *Baseline needed* until a baseline is entered. It also records pilot results and whether the process review needs an update. Each item traces back to the original feedback. |
| **Settings** | Configurable service center list (plus *Company-wide*), labelled demonstration data you can load and remove, and a JSON export. |

Templates and interview questions are preloaded. SVT's actual workflows, findings and baselines stay blank until the team enters them.

## Run it locally

You need Python 3, and Node with Playwright only for the end-to-end check.

```bash
python3 tools/build_pages.py
```

```bash
python3 tools/serve_ops.py
```

Then open http://127.0.0.1:8765. Records save to `ops-data/ops-db.json`, which git ignores, and persist across reloads and restarts. If you open `ops/svt-operations-hub.html` directly from disk, it saves in that browser only.

To run the end-to-end check, start the server on an empty data file, then run the test:

```bash
python3 tools/serve_ops.py --port 8765 --data /tmp/ops-e2e.json
```

```bash
node tools/ops_e2e.js http://127.0.0.1:8765
```

## Shared use with live company data

There are two options.

**1. claude.ai artifact (recommended, already set up).** The live page keeps records in the artifact's shared database. Everyone the page is shared with sees changes within a second or two. Saves write only the fields a person changed and warn when two people edit the same field.
- Share it from the page's Share menu with SVT people only, inside the organization. Never share it by public link.
- Team members who submit feedback need **Contributor** access. Reviewers need Contributor or **Editor**. Viewers and Commenters can only read.
- To republish after editing `src/ops.html`: run `python3 tools/build_pages.py`, then publish `ops/svt-operations-hub.html` to the existing artifact. The page declares the `db` and `user` capabilities.

**2. Internal server.** `tools/serve_ops.py --host 0.0.0.0 --data /srv/svt-ops/ops-db.json` serves the page and a JSON API from one data file.
- It has **no sign-in**. Run it only on SVT's internal network or VPN, behind a reverse proxy that requires company sign-in (for example SSO through nginx/oauth2-proxy, Cloudflare Access or Azure App Proxy) and terminates HTTPS.
- Back up the data file, for example nightly. *Copy all data* in Settings also exports everything as JSON.
- Names are self-entered in this mode. With an authenticating proxy, treat the proxy's audit log as the record of who changed what.

Either way, keep customer contact details, pricing and personal information out of submissions. A work order number is enough to find the example.
