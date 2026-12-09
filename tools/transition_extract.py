#!/usr/bin/env python3
"""Extract the captive-customer transition plan workbook into shared/transition-plan.json.

  python3 tools/transition_extract.py "<path to Transition_Plan ... .xlsx>"
  python3 tools/build_pages.py

The dashboard (src/transition.html) shows the plan from this file. Owners, target dates, status,
notes and equipment decisions are entered on the live dashboard and kept in its database,
so re-running this after the team edits the workbook only refreshes the task list.

Task order and categories follow tab "3A TEMP Summary Checklist" (the team's reorganized version);
"moved" marks tasks the team moved (blue text). Task numbers that Excel turned into numbers
(6.10 shown as 6.1) are corrected from their position, and every correction is listed under issues.
Needs openpyxl.
"""
import collections, datetime, json, pathlib, re, sys
import openpyxl

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "shared" / "transition-plan.json"
TERMS = {  # inherited terms with no definition anywhere in the workbook
    "SelectCare": r"SelectCare", "RPM": r"\bRPM\b", "OSMA": r"\bOSMA\b", "RCE": r"\bRCE\b",
    "DFO": r"\bDFO\b", "Switch Location": r"Switch Location", "14.xx": r"14\.xx",
}


def clean(s):
    return re.sub(r"[ \t]+", " ", str(s or "")).strip()


def main(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    issues = collections.defaultdict(list)

    # ---- Tab 3: original checklist, with task-number correction ----
    ws = wb["3. Summary Checklist"]
    orig, cat, last = [], None, {}
    TABMAP = {"6. Safety Checklist": "7 Safety Checklist", "7. Signage Checklist": "9. Signage Checklist"}
    def link(cell):
        h = cell.hyperlink
        if not h:
            return None
        if h.location:  # link to another tab; the workbook still uses the old tab names
            tab = h.location.split("!")[0].strip("'")
            return dict(kind="tab", label=TABMAP.get(tab, tab), url="", note=f"In the workbook this link points to “{tab}”, which was renamed, so it no longer works.")
        u = h.target or ""
        return dict(kind="intranet" if "infocenter" in u else "web", url=u, label=u.split("/")[2] if "//" in u else u)
    for row in ws.iter_rows(min_row=5):
        r = [c.value for c in row]
        if r[2]:
            cat = clean(r[2])
        if r[4] and str(r[4]).startswith("http") and orig:  # a bare link on its own row belongs to the task above
            lk = link(row[4]) or dict(kind="web", url=str(r[4]), label=str(r[4]).split("/")[2])
            orig[-1]["links"].append(lk)
            continue
        if not r[4]:
            continue
        raw = r[3]
        if raw is None:
            continue
        rs = str(raw)
        major, _, minor = rs.partition(".")
        num, fix = rs, None
        if minor:
            m = int(minor)
            if len(minor) > 2:
                m, fix = int(minor[:2]), f"{rs} looks like a typo for {major}.{minor[:2]}"
            elif m == 1 and last.get(major, 0) >= 9:
                m, fix = 10, f"shows as {rs}; Excel stored {major}.10 as a number"
            last[major] = m
            num = f"{major}.{m}"
        lk = link(row[4])
        orig.append(dict(num=num, raw=rs, text=clean(r[4]), origCat=cat, owner=clean(r[5]), fix=fix,
                         links=[lk] if lk else [], wbNote=clean(r[8]) if len(r) > 8 else ""))
        if fix:
            issues["numbering"].append(dict(num=num, note=fix, text=clean(r[4])[:90]))
    nums = collections.defaultdict(list)
    for t in orig:
        if "." in t["num"]:
            a, b = t["num"].split(".")
            nums[a].append(int(b))
    for a, ms in nums.items():
        missing = [f"{a}.{i}" for i in range(1, max(ms) + 1) if i not in ms]
        if missing:
            issues["gaps"].append(dict(section=a, missing=missing))
    seen = collections.Counter(t["text"].lower() for t in orig)
    for t in orig:
        if seen[t["text"].lower()] > 1:
            issues["duplicates"].append(dict(num=t["num"], text=t["text"][:90]))

    # ---- Tab 3A: the team's reorganized order (blue = moved) ----
    ws = wb["3A TEMP Summary Checklist"]
    pool = {(t["raw"], t["text"]): t for t in orig}
    tasks, cats = [], []
    for row in ws.iter_rows(min_row=6):
        v = [c.value for c in row]
        if not v[3] or str(v[3]).startswith("http"):
            continue
        key = (str(v[2]), clean(v[3]))
        t = pool.pop(key, None)
        if not t:
            issues["unmatched_3a"].append(clean(v[3])[:90])
            continue
        col = row[3].font.color
        moved = bool(col is not None and col.type == "rgb" and col.rgb not in ("FF000000",))
        c3a = clean(v[1])
        if c3a not in cats:
            cats.append(c3a)
        tasks.append(dict(key="t" + t["num"].replace(".", "_"), num=t["num"], text=t["text"], cat=c3a,
                          origCat=t["origCat"], moved=moved and c3a != t["origCat"], na=t["owner"] == "N/A",
                          fix=t["fix"], links=t["links"], wbNote=t["wbNote"]))
    for t in pool.values():  # in tab 3 but not in 3A
        issues["missing_from_3a"].append(dict(num=t["num"], text=t["text"][:90]))
        tasks.append(dict(key="t" + t["num"].replace(".", "_"), num=t["num"], text=t["text"], cat=t["origCat"],
                          origCat=t["origCat"], moved=False, na=t["owner"] == "N/A", fix=t["fix"], links=t["links"], wbNote=t["wbNote"]))
        if t["origCat"] not in cats:
            cats.append(t["origCat"])
    keys = collections.Counter(t["key"] for t in tasks)
    for t in tasks:  # same number twice (e.g. 3.8 and 4.6 share text but not number) -> keep keys unique
        if keys[t["key"]] > 1:
            keys[t["key"]] -= 1
            t["key"] += "_b"

    for t in tasks:
        for term, rx in TERMS.items():
            if re.search(rx, t["text"]):
                issues["terms"].append(dict(term=term, num=t["num"]))
        for ph in re.findall(r"\[[^\]]+\]", t["text"]):
            issues["placeholders"].append(dict(num=t["num"], text=ph))
    t64 = next((t for t in tasks if t["num"] == "6.4"), None)
    if t64 and "Section 9 Shop Tools" in t64["text"]:
        issues["crossrefs"].append(dict(num="6.4", note="Points to “Section 9 Shop Tools & Equipment”; that is section 10."))
    t1312 = next((t for t in tasks if t["num"] == "13.12"), None)
    if t1312 and "Task 2.1" in t1312["text"]:
        issues["crossrefs"].append(dict(num="13.12", note="Points to Task 2.1 for the specialized-equipment scope of work; 2.1 is the lease task (the scope of work is task 2)."))

    # ---- Dropdowns and team ----
    ws = wb["3. Summary Checklist"]
    dv = {str(d.sqref).split(":")[0][0]: [x.strip() for x in d.formula1.strip('"').split(",")] for d in ws.data_validations.dataValidation}
    team = []
    for r in wb["2. Implementation Team"].iter_rows(min_row=1, values_only=True):
        v = [x for x in r if x not in (None, "")]
        if len(v) >= 3 and "@" in str(v[2]):
            team.append(dict(name=clean(v[0]), title=clean(v[1])))

    # ---- Equipment list ----
    eq = []
    for i, r in enumerate(wb["Transition equipment list "].iter_rows(min_row=4, values_only=True)):
        if not r[0]:
            continue
        part = r[2]
        if isinstance(part, datetime.datetime):
            issues["equipment"].append(f"“{clean(r[0])}”: part number was turned into a date ({part:%Y-%m-%d})")
            part = part.strftime("%Y-%m-%d") + " (stored as a date)"
        eq.append(dict(key=f"e{i}", item=clean(r[0]), vendor=clean(r[1]), part=clean(part),
                       price=r[3] if isinstance(r[3], (int, float)) else None, need=clean(r[4])))
    pc = collections.Counter(e["part"] for e in eq if e["part"] not in ("N/A", "Custom", ""))
    for p, n in pc.items():
        if n > 1:
            issues["equipment"].append(f"Part number {p} is used for {n} different items: " + ", ".join(e["item"] for e in eq if e["part"] == p))

    # ---- Supporting checklists (tabs 7, 8, 9): every item, by section ----
    def checklist(ws, item_col, section_test, extra=None, start=3):
        out, sec = [], ""
        for i, row in enumerate(ws.iter_rows(min_row=start, values_only=True), start):
            if section_test(row):
                sec = clean(row[item_col])
                continue
            txt = clean(row[item_col])
            if not txt:
                continue
            out.append(dict(k=f"r{i}", section=sec, text=txt, detail=extra(row) if extra else ""))
        return out
    checks = [
        dict(tab="7 Safety Checklist", title="Safety equipment", items=checklist(wb["7 Safety Checklist"], 1, lambda r: r[2] == "Yes",
             lambda r: clean(r[4]) if len(r) > 4 else "")),
        dict(tab="8. SVT Safety Checklist 6.1", title="SVT safety programs, permits and records", items=checklist(wb["8.SVT Safety Checklist 6.1"], 0,
             lambda r: r[1] == "Yes", lambda r: clean(r[3]) if len(r) > 3 else "")),
        dict(tab="9. Signage Checklist", title="Signage", items=checklist(wb["9. Signage Checklist"], 2,
             lambda r: (r[2] and not r[0] and not r[3]) or r[0] == "CID", lambda r: " · ".join(x for x in [("CID " + clean(r[0])) if r[0] else "", clean(r[3])] if x), start=2)),
    ]
    # Tab 1 fields, as labelled in the workbook
    g = wb["1. General Info"]
    lab = lambda ref: clean(g[ref].value).rstrip(":")
    info = [
        dict(section="SVT contacts for this shop", fields=[lab(f"B{i}") for i in range(6, 12)]),
        dict(section="Customer", fields=[lab("B15"), lab("G15"), "Company address", *[lab(f"B{i}") for i in range(19, 26)]]),
        dict(section="Units", fields=["SVT solution type", lab("C29"), lab("D29"), lab("E29")]),
        dict(section="Key dates", fields=[lab(f"G{i}") for i in range(30, 35)]),
    ]
    contacts_left_out = sum(1 for r in wb["2. Implementation Team"].iter_rows(values_only=True) for x in r if x and ("@" in str(x)))

    # ---- Supporting tabs: how much is filled in ----
    def count(ws, test, start=1):
        return sum(1 for r in ws.iter_rows(min_row=start, values_only=True) if test(r))
    s7 = wb["7 Safety Checklist"]
    s9 = wb["9. Signage Checklist"]
    s8 = wb["8.SVT Safety Checklist 6.1"]
    gi = wb["1. General Info"]
    fleet = wb["5. Fleet List"]
    support = [
        dict(tab="1. General Info", what="Customer, contacts, unit counts, key dates", total=None,
             filled=0, note="Customer name, location code, SVT contacts, unit counts and the target start date are all blank."),
        dict(tab="2. Implementation Team", what="SVT and customer team", total=None, filled=len(team),
             note=f"{len(team)} SVT members listed; the customer team (2b) is empty."),
        dict(tab="4. Facility Layout", what="Current and future floor plan", total=None, filled=len(wb["4. Facility Layout"]._images),
             note="Has two pictures: a composite floor plan and a 2017 aerial photo of 2115 N Pleasant View Rd. They look like examples left from the original template, not this site. Worth confirming, then replacing with this site's plan."),
        dict(tab="5. Fleet List", what="Units to be maintained", total=None,
             filled=count(fleet, lambda r: r[0] and len(str(r[0])) == 17, 11), note="No units listed (VIN, unit number, asset type, mileage)."),
        dict(tab="6. PM Data", what="Last PM by unit", total=None, filled=0, note="One sample row only (looks like the template example)."),
        dict(tab="7. Safety Checklist", what="Safety equipment in place", total=count(s7, lambda r: r[1] and r[4], 4),
             filled=count(s7, lambda r: r[1] and r[4] and (r[2] or r[3]), 4), note="No items marked Yes or No."),
        dict(tab="8. SVT Safety Checklist 6.1", what="Programs, permits, records", total=count(s8, lambda r: r[0] and r[0] not in ("Safety Equipment Checklist",) and "Location" not in str(r[0]) and r[0] != "Emergency Preparedness", 1),
             filled=count(s8, lambda r: r[0] and (r[1] or r[2]) and r[1] != "Yes", 4), note="No items marked; one open question: “EPA Number and State Permits: Do we change it to ours?”"),
        dict(tab="9. Signage Checklist", what="Exterior and shop signage", total=count(s9, lambda r: isinstance(r[0], (int, float)), 3),
             filled=count(s9, lambda r: isinstance(r[0], (int, float)) and (r[4] or r[5]), 3),
             note="None marked. Several items are for a full-service branch (fuel island, rental office, rental returns, used vehicle sales) and won't apply to an on-site shop."),
        dict(tab="10. Weekly Call Attendees", what="Weekly call day, time, dial-in, attendees", total=None, filled=0, note="Day, time, dial-in and attendees blank."),
        dict(tab="Transition equipment list", what="Shop equipment to order", total=len(eq), filled=sum(1 for e in eq if e["need"]),
             note="“Need to order” is blank for every item, so the CapEx can't be sized yet."),
        dict(tab="Parts List", what="Parts inventory to take over", total=None, filled=0, note="Empty."),
    ]
    out = dict(source=pathlib.Path(path).name, extracted=datetime.date.today().isoformat(),
               title="Transition Plan for Captive Customer (in process)", asOf="2026-11-20",
               categories=cats, tasks=tasks, owners=dv.get("F", []), statuses=dv.get("H", []), team=team,
               equipment=eq, support=support, issues=issues, checks=checks, info=info, contactsLeftOut=contacts_left_out,
               counts=dict(tab3=len(orig), tab3a=len(tasks), moved=sum(t["moved"] for t in tasks),
                           owners=sum(1 for t in orig if t["owner"] and t["owner"] != "N/A"),
                           na=sum(1 for t in orig if t["owner"] == "N/A")))
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(f"wrote {OUT.relative_to(ROOT)}: {len(tasks)} tasks, {out['counts']['moved']} moved, {len(eq)} equipment items, "
          + ", ".join(f"{k}={len(v)}" for k, v in issues.items()))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
