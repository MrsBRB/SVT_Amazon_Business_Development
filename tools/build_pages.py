#!/usr/bin/env python3
"""Assemble the published dashboards (plus the SVT Operations Hub, src/ops.html) from src/ plus the shared design system.

  python3 tools/build_pages.py

Markers replaced in each src/*.html:
  /*@SHELL_CSS*/   shared/shell.css      (sidebar layout, SVT palette)
  /*@REPORT_CSS*/  shared/report.css     (one-page progress report)
  /*@REPORT_JS*/   shared/report.js      (timeline, insights, PDF download)
  /*@LIVE_JS*/     shared/live.js        (live sync indicator, conflict-safe saves)
  /*@STORE_JS*/    shared/store.js       (record store for the ops pages: artifact db / local server / browser)
  /*@TRANSITION*/null shared/transition-plan.json (captive-customer transition plan, from tools/transition_extract.py)
  /*@DEMAND*/null  shared/work-demand.json (Amazon-provided ONT42/ONT43 WR mix)
  /*@INVENTORY*/null shared/asset-inventory.json (Amazon ATS tractor inventory, ONT42/ONT43)
  /*@SITECONTACTS_JS*/ shared/sitecontacts.js (Amazon on-site and program contacts by site)
  /*@LAUNCHPATH_JS*/ shared/launchpath.js (Before launch: top-level launch actions)
  __LOGO__         shared/svt-logo.png as base64
  __PLAN__         shared/ont42-plan.jpg as base64 (ONT42 repair area plan, Rev D)
  __PLAN43__ / __PLAN45__  shared/ont43-plan.jpg, ont45-plan.jpg (draft site layouts, Nov 30)
"""
import base64, json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
SH = ROOT / "shared"
OUT = {"amazon.html": "amazon/ont-pilot-amazon-status.html",
       "pilot.html": "pilot/ont42-pilot-launch.html",
       "hub.html": "hub/exhibit-a-priority-hub.html",
       "ops.html": "ops/svt-operations-hub.html",
       "transition.html": "transition/captive-customer-transition.html",
       "workflow.html": "transition/captive-transition-workflow.html"}
parts = {
    "/*@SHELL_CSS*/": (SH / "shell.css").read_text(),
    "/*@REPORT_CSS*/": (SH / "report.css").read_text(),
    "/*@REPORT_JS*/": (SH / "report.js").read_text(),
    "/*@LIVE_JS*/": (SH / "live.js").read_text(),
    "/*@STORE_JS*/": (SH / "store.js").read_text(),
    "/*@TITLECASE_JS*/": (SH / "titlecase.js").read_text(),
    "/*@TRANSITION*/null": json.dumps(json.loads((SH / "transition-plan.json").read_text()), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
    "/*@SITEPROG_JS*/": (SH / "siteprog.js").read_text(),
    "/*@SITECONTACTS_JS*/": (SH / "sitecontacts.js").read_text(),
    "/*@LAUNCHPATH_JS*/": (SH / "launchpath.js").read_text(),
    "/*@INVENTORY*/null": (SH / "asset-inventory.json").read_text(),
    "/*@DEMAND*/null": json.dumps(json.loads((SH / "work-demand.json").read_text()), separators=(",", ":")),
    "__PLAN__": base64.b64encode((SH / "ont42-plan.jpg").read_bytes()).decode(),
    "__PLAN43__": base64.b64encode((SH / "ont43-plan.jpg").read_bytes()).decode(),
    "__PLAN45__": base64.b64encode((SH / "ont45-plan.jpg").read_bytes()).decode(),
    "__LOGO__": base64.b64encode((SH / "svt-logo.png").read_bytes()).decode(),
}
for src, dst in OUT.items():
    p = ROOT / "src" / src
    if not p.exists():
        continue
    s = p.read_text()
    for k, v in parts.items():
        s = s.replace(k, v)
    (ROOT / dst).parent.mkdir(exist_ok=True)
    (ROOT / dst).write_text(s)
    print("built", dst, len(s))
