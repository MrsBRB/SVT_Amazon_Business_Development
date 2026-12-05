# SVT Amazon Business Development

Dashboards for two SVT Fleet Solutions initiatives with Amazon:

1. **Amazon Vendor Approval**: SVT FLEET LLC approved as an active, registered Amazon vendor in its own name.
2. **Amazon Station Conversions**: Middle Mile first (ONT42 / ONT43 pilot, then EWR40, the PHL corridor and BOS42), with Last Mile at Amazon's level.

DSP outreach, DSP leads and routing workflows are out of scope for this repo.

The repo also holds the **SVT Operations Hub**, an internal page for assessing fleet maintenance processes, collecting team feedback, recommending improvements and keeping an operations roadmap. See [`OPERATIONS_HUB.md`](OPERATIONS_HUB.md). It is never published to `docs/`.

The **Captive Customer Transition** dashboard (`src/transition.html`, live at https://claude.ai/artifact/8THT5TrHUKifiYmJ5rqDad) turns the team's site-takeover workbook into a readiness board with a suggested timeline, equipment CapEx view and recommendations. Owners, dates, status and notes are kept in the dashboard's database. When the workbook's task list changes, run `python3 tools/transition_extract.py "<workbook>.xlsx"`, then `python3 tools/build_pages.py`, and republish. Internal only.

## The three dashboards

| Dashboard | Who it's for | Live page | Source code | Snapshot |
|---|---|---|---|---|
| **Amazon BD Hub · Internal Only** | Brooke only (includes Exhibit A) | [Open](https://claude.ai/artifact/KNGV7Q89vw2EJNrFfwq3uo) | [`hub/`](hub/exhibit-a-priority-hub.html) | [`status/hub.md`](status/hub.md) |
| **ONT Pilot · SVT Team** | SVT and VVG team (Mike, Lon, Mark, VVG IT). Not for Amazon or Reach | [Open](https://claude.ai/artifact/57pZLpxJVW2gb8xTgxj77H) | [`pilot/`](pilot/ont42-pilot-launch.html) | [`status/pilot.md`](status/pilot.md) |
| **ONT Pilot · Amazon View** | Shared SVT and Amazon workspace (Evan Christodoulides and the Middle Mile team) | [Open](https://claude.ai/artifact/FVQgNvfAAnkuC6uZiwc668) | [`amazon/`](amazon/ont-pilot-amazon-status.html) | [`status/amazon.md`](status/amazon.md) |

The live pages are claude.ai artifacts. Each keeps its data in its own database, and the links open only for people the page has been shared with (Share menu on the page).

## How data flows

```
Email, meetings, Reach, Amazon replies
        │  (morning check 8:52 AM CT, close-out 4:20 PM CT, weekdays)
        ▼
ONT Pilot · SVT Team  ── master launch checklist (rd01 to rd33) and team updates
   │                          │
   │ copy of every item       │ status only, for Amazon View actions linked to checklist items
   ▼                          ▼ (4:20 PM close-out; never overwrites edits made on the Amazon View)
Hub (readiness mirror)     ONT Pilot · Amazon View  ── shared actions, comments and updates
```

- **ONT Pilot · Amazon View** matches the SVT x Amazon Middle Mile Pilot site layout: Overview, Action board, Sites & readiness, Weekly standup and Updates.
  - It holds 29 actions. Each one's `src` field lists the SVT Team checklist items it follows. Actions with no link (pilot scope, end-to-end validation, ONT42 sign-off, ONT43 timing) are updated by hand.
  - Anyone with edit access can add or update actions, post updates and set dependencies. Comments and status changes made there are reported in the close-out as evidence.
  - Never add owners' notes, fees, contract terms, internal approvals, gate codes or Exhibit A content.
- **Change SVT-side launch status on the SVT Team page.** The hub mirrors it, and the Amazon View follows at the 4:20 PM close-out.
- Site work demand (ONT42 108 records / 49 vehicles, ONT43 17 / 12) comes from Amazon's DTNA WR data and the Oct 29 ATS inventory. It is historical, not current backlog.

## Working together and syncing

- **Live editing.** Each dashboard keeps its records in a shared real-time database. When anyone saves, everyone with the page open sees the change within a second or two. The sidebar shows *Live · synced <time>*, *Saving…* or *Offline* (offline changes sync on reconnect).
- **No lost edits.** A save writes only the fields that person changed. If two people edit different fields of the same item, both changes are kept. If they edit the same field at the same time, the second person is told who changed it and asked to reopen the item. Their note text is kept.
- **Cross-dashboard sync.**
  - The *Amazon dashboards sync* scheduled task runs every 2 hours on weekdays, 8 AM to 6 PM CT.
  - It mirrors the SVT Team checklist into the hub and updates linked Amazon View statuses, without overwriting edits made on the Amazon View.
  - The 8:52 AM morning check and 4:20 PM close-out also sync, and add evidence from email and meetings.
- **Who can edit.** Only people the page is shared with at Contributor or Editor level can change records. Viewers and Commenters can only read. People outside your organization (for example Amazon or SVT staff on other accounts) must be invited by email as **Editor**, and the page must not also be shared by public link.

## Public read-only site (GitHub Pages)

`docs/` is a public, no-login copy of the **Amazon View** and the **SVT Team page**. It has the same layout, views and PDF report as the live dashboards, but no editing. Brooke's hub is never published there.

- **To rebuild it:** export the live data, run `python3 tools/snapshot.py <export_dir>`, then `python3 tools/build_public.py`, then commit `docs/`. A scheduled task does this twice each weekday.
- **To host it:** in the repo's Settings → Pages, choose *Deploy from a branch*, pick this branch, and set the folder to `/docs`.
- **Repo visibility:** GitHub's free plan only serves Pages from a public repo. A paid plan can serve them from a private one.

## Working in this repo

All three dashboards share one design system (the SVT sidebar layout from the ChatGPT pilot template) and one report engine.

- **Edit the sources, not the built pages.**
  - Page code lives in `src/amazon.html`, `src/pilot.html` and `src/hub.html`.
  - Shared pieces live in `shared/`: `shell.css` for the layout and palette, `report.css` and `report.js` for the one-page report, plus `work-demand.json` and `svt-logo.png`.
  - Run `python3 tools/build_pages.py` to regenerate `amazon/`, `pilot/` and `hub/`. Then republish each page to its existing link.
- **Progress report.** Each dashboard has a *Progress report* item in its sidebar. It renders a one-page US Letter report from the live records:
  - Timeline / Gantt at the top
  - Key numbers and a summary
  - Progress by area
  - Risks & blockers (generated from status, due dates and owners)
  - Next actions
  - *Download PDF* saves it. *Print* uses the browser's print dialog.
  - Each report carries its own audience label: Prepared for Amazon / Internal SVT and VVG / Confidential, Brooke only.
- **Data changes** (status, tasks, notes): make them on the live page, not in `data/` or `status/`. Those folders are read-only snapshots for review and history.
- **Refreshing snapshots**: export the databases with ArtifactData `list` + `out_dir` into `<dir>/hub`, `<dir>/pilot` and `<dir>/amazon`, then run:

```bash
python3 tools/snapshot.py <dir>
```

## Confidentiality

This repo is private. `data/hub/` and `status/hub.md` contain Exhibit A and internal strategy, so add only people who may see the hub. The Amazon page is the only view meant for Amazon.

## Layout

```
src/       Page sources (edit these)
shared/    Shared layout, report engine, logo and Amazon work-demand data
hub/       Built: Amazon BD Hub · Internal Only (Brooke)
pilot/     Built: ONT Pilot · SVT Team
amazon/    Built: ONT Pilot · Amazon View
data/      JSON snapshots of each dashboard's database
status/    Readable Markdown snapshots generated from data/
ops/       Built: SVT Operations Hub (internal)
transition/ Built: Captive Customer Transition dashboard (internal)
tools/     build_pages.py (src + shared -> built pages), snapshot.py (data/ and status/), build_public.py (docs/),
           serve_ops.py + ops_e2e.js (Operations Hub local server and end-to-end check),
           transition_extract.py (transition workbook -> shared/transition-plan.json)
docs/      Public read-only GitHub Pages site
```
