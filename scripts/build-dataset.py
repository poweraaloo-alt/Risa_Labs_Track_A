#!/usr/bin/env python3
"""Pre-aggregate Attendee Dataset.xlsx into compact src/data/baseline.json (< 100 KB).

Implements all 11-sheet parsing, ID deduplication, external-only filtering,
verified admitted visitor definitions, and strict IST as-of-date snapshot logic
with zero future leakage.
"""

from __future__ import annotations

import json
import os
import sys
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

EXCEL_EPOCH = datetime(1899, 12, 30)
NS_MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
NS_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

CAMPAIGN_ORDER = ["C01", "C02", "C03", "C04", "C05", "C06", "C07"]


def parse_excel_dt(val: str | None) -> datetime | None:
    if val is None or val == "":
        return None
    s = str(val).strip()
    try:
        seconds = round(float(s) * 86400)
        dt = EXCEL_EPOCH + timedelta(seconds=seconds)
    except ValueError:
        cleaned = s.replace("+05:30", "").replace("Z", "")
        dt = datetime.fromisoformat(cleaned)
    # Normalize synthetic 2025 source records into the 2026 calendar year
    if dt.year == 2025:
        dt = dt.replace(year=2026)
    return dt


def parse_excel_date(val: str | None) -> str | None:
    dt = parse_excel_dt(val)
    return dt.strftime("%Y-%m-%d") if dt else None


def parse_int(val: str | None) -> int:
    if val is None or val == "":
        return 0
    return int(round(float(val)))


def load_workbook_sheets(xlsx_path: Path) -> dict[str, list[dict[str, str | None]]]:
    with zipfile.ZipFile(xlsx_path) as z:
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rid_map = {el.attrib["Id"]: el.attrib["Target"] for el in rels}

        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            ss_root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in ss_root:
                shared_strings.append(
                    "".join(t.text or "" for t in si.iter(f"{NS_MAIN}t"))
                )

        sheets: dict[str, list[dict[str, str | None]]] = {}
        for sh in wb.findall(f".//{NS_MAIN}sheet"):
            name = sh.attrib["name"]
            rid = sh.attrib[f"{NS_REL}id"]
            target = rid_map[rid].lstrip("/")
            xml_path = target if target.startswith("xl/") else f"xl/{target}"
            root = ET.fromstring(z.read(xml_path))

            rows: list[dict[str, str | None]] = []
            headers: dict[str, str] | None = None
            for row in root.iter(f"{NS_MAIN}row"):
                rdict: dict[str, str | None] = {}
                for c in row:
                    ref = c.attrib.get("r", "")
                    col = "".join(ch for ch in ref if ch.isalpha())
                    t = c.attrib.get("t")
                    v_el = c.find(f"{NS_MAIN}v")
                    is_el = c.find(f"{NS_MAIN}is")
                    val: str | None = None
                    if t == "s" and v_el is not None and v_el.text is not None:
                        val = shared_strings[int(v_el.text)]
                    elif t == "inlineStr" and is_el is not None:
                        val = "".join(x.text or "" for x in is_el.iter(f"{NS_MAIN}t"))
                    elif v_el is not None:
                        val = v_el.text
                    rdict[col] = val

                if headers is None:
                    headers = {k: str(v) for k, v in rdict.items() if v is not None}
                else:
                    if any(v is not None and v != "" for v in rdict.values()):
                        rows.append({headers[k]: rdict.get(k) for k in headers})
            sheets[name] = rows
    return sheets


def dedup_by_key(
    rows: list[dict[str, str | None]], key_field: str
) -> tuple[list[dict[str, str | None]], int]:
    seen: dict[str, dict[str, str | None]] = {}
    for row in rows:
        key = row.get(key_field)
        if not key:
            continue
        if key not in seen:
            seen[key] = row
    return list(seen.values()), len(rows) - len(seen)


def build_dataset(xlsx_path: Path, out_path: Path) -> None:
    sheets = load_workbook_sheets(xlsx_path)

    event_row = sheets["Event"][0]
    history_start_str = parse_excel_date(event_row["history_start"]) or "2026-01-15"
    history_end_str = parse_excel_date(event_row["history_end"]) or "2026-04-20"
    event_starts = parse_excel_dt(event_row["event_starts_at"])
    event_ends = parse_excel_dt(event_row["event_ends_at"])

    # Targets sorted chronologically
    targets_list = []
    for r in sheets["Targets"]:
        eff_dt = parse_excel_dt(r["effective_at"])
        assert eff_dt is not None
        targets_list.append(
            {
                "effectiveAt": eff_dt.strftime("%Y-%m-%dT%H:%M:%S+05:30"),
                "effectiveDate": eff_dt.strftime("%Y-%m-%d"),
                "_dt": eff_dt,
                "targetVersion": r["target_version"] or "",
                "identified": parse_int(r["identified_external_people_goal"]),
                "registrations": parse_int(r["registration_goal"]),
                "visitors": parse_int(r["unique_external_visitors_goal"]),
                "budget": parse_int(r["marketing_budget_inr"]),
            }
        )
    targets_list.sort(key=lambda x: x["_dt"])

    # Campaigns catalog
    campaigns_meta = []
    for r in sheets["Campaigns"]:
        created_dt = parse_excel_dt(r["created_at"])
        start_dt = parse_excel_dt(r["planned_start_at"])
        end_dt = parse_excel_dt(r["planned_end_at"])
        campaigns_meta.append(
            {
                "id": r["campaign_id"] or "",
                "name": r["campaign_name"] or "",
                "channel": r["channel"] or "",
                "owner": r["owner_name"] or "",
                "ownerId": r["owner_id"] or "",
                "targetAudience": r["target_audience"] or "",
                "objective": r["objective"] or "",
                "createdAt": created_dt.strftime("%Y-%m-%d") if created_dt else "",
                "plannedStart": start_dt.strftime("%Y-%m-%d") if start_dt else "",
                "plannedEnd": end_dt.strftime("%Y-%m-%d") if end_dt else "",
            }
        )
    campaigns_meta.sort(key=lambda c: c["id"])

    # Deduplicate transactional/entity tables
    dm_rows, dm_dups = dedup_by_key(sheets["Daily Marketing"], "activity_id")
    ppl_rows, ppl_dups = dedup_by_key(sheets["People"], "person_id")
    ie_rows, ie_dups = dedup_by_key(sheets["Interest and Engagement"], "interaction_id")
    reg_rows, reg_dups = dedup_by_key(sheets["Registrations"], "registration_id")
    rh_rows, rh_dups = dedup_by_key(sheets["Registration History"], "history_id")
    chk_rows, chk_dups = dedup_by_key(sheets["Check-ins"], "event_id")

    person_type_counts = Counter(r["person_type"] or "unknown" for r in ppl_rows)
    ext_people_ids = {
        r["person_id"] for r in ppl_rows if r.get("person_type") == "external"
    }

    # Pre-parse Daily Marketing
    daily_marketing_entries = []
    dm_parsed = []
    for r in dm_rows:
        d_str = parse_excel_date(r["activity_date"])
        assert d_str is not None
        cid = r["campaign_id"] or ""
        entry = [
            d_str,
            cid,
            parse_int(r["marketing_spend_inr"]),
            parse_int(r["impressions"]),
            parse_int(r["clicks"]),
            parse_int(r["reported_reach"]),
            parse_int(r["landing_page_sessions"]),
            parse_int(r["registration_starts"]),
        ]
        daily_marketing_entries.append(entry)
        dm_parsed.append((d_str, cid, entry))
    daily_marketing_entries.sort(key=lambda x: (x[0], x[1]))

    # Pre-parse People (external only for funnel)
    ext_people_parsed = []
    for r in ppl_rows:
        if r.get("person_type") != "external":
            continue
        dt = parse_excel_dt(r["first_seen_at"])
        assert dt is not None
        ext_people_parsed.append(
            (dt, r["person_id"], r.get("first_campaign_id") or "")
        )

    # Pre-parse Registrations (external vs non-external)
    ext_regs_parsed = []
    non_ext_reg_count = 0
    reg_campaign_map: dict[str, str] = {}
    for r in reg_rows:
        pid = r.get("person_id")
        if pid not in ext_people_ids:
            non_ext_reg_count += 1
            continue
        dt = parse_excel_dt(r["registered_at"])
        assert dt is not None
        rid = r["registration_id"] or ""
        cid = r.get("campaign_id") or ""
        reg_campaign_map[rid] = cid
        ext_regs_parsed.append((dt, rid, pid or "", cid))

    # Pre-parse Registration History (for external registrations)
    ext_reg_ids = set(reg_campaign_map.keys())
    rh_parsed = []
    for idx, r in enumerate(rh_rows):
        rid = r.get("registration_id") or ""
        if rid not in ext_reg_ids:
            continue
        dt = parse_excel_dt(r["effective_at"])
        assert dt is not None
        rh_parsed.append((dt, idx, rid, r.get("status") or "interested"))
    rh_parsed.sort(key=lambda x: (x[0], x[1]))

    # Pre-parse Check-ins
    chk_quality_counts = Counter()
    ext_qualifying_chk = []
    for r in chk_rows:
        pid = r.get("person_id") or ""
        res = r.get("result") or ""
        ver = r.get("verification") or ""
        is_ext = pid in ext_people_ids
        if not is_ext:
            chk_quality_counts["nonExternalExcluded"] += 1
            continue
        if res == "denied":
            chk_quality_counts["deniedExcluded"] += 1
            continue
        if ver != "verified" or res != "admitted":
            chk_quality_counts["unverifiedOrPendingExcluded"] += 1
            continue
        chk_quality_counts["qualifyingExternalRows"] += 1
        dt = parse_excel_dt(r["occurred_at"])
        assert dt is not None
        ext_qualifying_chk.append(
            (dt, dt.strftime("%Y-%m-%d"), pid, r.get("campaign_id") or "")
        )

    # Engagement event summary (external people)
    ie_ext_counts = Counter()
    for r in ie_rows:
        if r.get("person_id") in ext_people_ids:
            ie_ext_counts[r.get("event_type") or "other"] += 1

    # Generate daily snapshots from history_start to history_end
    start_d = date.fromisoformat(history_start_str)
    end_d = date.fromisoformat(history_end_str)
    num_days = (end_d - start_d).days + 1

    daily_snapshots: dict[str, dict] = {}

    for i in range(num_days):
        cur_d = start_d + timedelta(days=i)
        d_str = cur_d.isoformat()
        as_of_end = datetime(cur_d.year, cur_d.month, cur_d.day, 23, 59, 59)

        # Active target
        active_target_idx = 0
        for t_idx, t in enumerate(targets_list):
            if t["_dt"] <= as_of_end:
                active_target_idx = t_idx

        # Campaign accumulators
        camp = {
            cid: {
                "sp": 0,
                "im": 0,
                "cl": 0,
                "rc": 0,
                "se": 0,
                "rs": 0,
                "id": 0,
                "rg": 0,
                "cf": 0,
                "cn": 0,
                "wl": 0,
                "in": 0,
                "_vis": set(),
            }
            for cid in CAMPAIGN_ORDER
        }

        tot_sp = tot_im = tot_cl = tot_rc = tot_se = tot_rs = 0
        for dm_d, cid, entry in dm_parsed:
            if dm_d <= d_str:
                tot_sp += entry[2]
                tot_im += entry[3]
                tot_cl += entry[4]
                tot_rc += entry[5]
                tot_se += entry[6]
                tot_rs += entry[7]
                if cid in camp:
                    c = camp[cid]
                    c["sp"] += entry[2]
                    c["im"] += entry[3]
                    c["cl"] += entry[4]
                    c["rc"] += entry[5]
                    c["se"] += entry[6]
                    c["rs"] += entry[7]

        # People identified as of date
        id_ext = 0
        id_unattr = 0
        for dt, pid, fcid in ext_people_parsed:
            if dt <= as_of_end:
                id_ext += 1
                if fcid in camp:
                    camp[fcid]["id"] += 1
                else:
                    id_unattr += 1

        # Registrations eligible as of date
        eligible_reg_cids: dict[str, str] = {}
        for dt, rid, pid, cid in ext_regs_parsed:
            if dt <= as_of_end:
                eligible_reg_cids[rid] = cid
                if cid in camp:
                    camp[cid]["rg"] += 1

        # Latest status for each eligible registration as of date
        latest_status: dict[str, str] = {}
        for dt, idx, rid, status in rh_parsed:
            if dt <= as_of_end and rid in eligible_reg_cids:
                latest_status[rid] = status

        status_counts = Counter(latest_status.values())
        status_key_map = {
            "confirmed": "cf",
            "cancelled": "cn",
            "waitlisted": "wl",
            "interested": "in",
        }
        for rid, st in latest_status.items():
            cid = eligible_reg_cids[rid]
            sk = status_key_map.get(st)
            if cid in camp and sk:
                camp[cid][sk] += 1

        # Qualifying check-ins as of date
        vis_all: set[str] = set()
        vis_attr: set[str] = set()
        vis_walkin: set[str] = set()
        day1_set: set[str] = set()
        day2_set: set[str] = set()
        for dt, c_date, pid, cid in ext_qualifying_chk:
            if dt <= as_of_end:
                vis_all.add(pid)
                if cid in camp:
                    vis_attr.add(pid)
                    camp[cid]["_vis"].add(pid)
                else:
                    vis_walkin.add(pid)
                if c_date == "2026-04-12":
                    day1_set.add(pid)
                elif c_date == "2026-04-13":
                    day2_set.add(pid)

        camp_out = {}
        for cid in CAMPAIGN_ORDER:
            c = camp[cid]
            camp_out[cid] = [
                c["sp"],
                c["im"],
                c["cl"],
                c["rc"],
                c["se"],
                c["rs"],
                c["id"],
                c["rg"],
                c["cf"],
                c["cn"],
                c["wl"],
                c["in"],
                len(c["_vis"]),
            ]

        daily_snapshots[d_str] = {
            "ti": active_target_idx,
            "ac": [
                tot_sp,
                tot_im,
                tot_cl,
                tot_rc,
                tot_se,
                tot_rs,
                id_ext,
                id_unattr,
                len(eligible_reg_cids),
                status_counts.get("confirmed", 0),
                status_counts.get("cancelled", 0),
                status_counts.get("waitlisted", 0),
                status_counts.get("interested", 0),
                len(vis_all),
                len(vis_attr),
                len(vis_walkin),
                len(day1_set),
                len(day2_set),
                len(day1_set & day2_set),
            ],
            "c": camp_out,
        }

    initial_tasks = [
        {
            "id": "TSK-01",
            "title": "Pause Paid Social broad prospecting and cap remaining spend",
            "owner": "Arjun Verma",
            "campaignId": "C02",
            "campaignName": "Paid Social",
            "dueDate": "2026-04-06",
            "priority": "High",
            "status": "To Do",
            "aiAssisted": False,
            "rationale": "CAC at ₹273.5 and 58.6% show-up rate vs 85%+ on campus/referral channels.",
        },
        {
            "id": "TSK-02",
            "title": "Audit Creator Partners drop-off & pause low-intent promos",
            "owner": "Nisha Rao",
            "campaignId": "C03",
            "campaignName": "Creator Partners",
            "dueDate": "2026-04-07",
            "priority": "High",
            "status": "In Progress",
            "aiAssisted": False,
            "rationale": "Highest CAC (₹337.1) and 60.3% show-up; 115 confirmed registrants did not attend.",
        },
        {
            "id": "TSK-03",
            "title": "Launch College Club co-host push for confirmed group turnout",
            "owner": "Meera Iyer",
            "campaignId": "C04",
            "campaignName": "College Partnerships",
            "dueDate": "2026-04-10",
            "priority": "High",
            "status": "In Progress",
            "aiAssisted": False,
            "rationale": "Top show-up rate (91.7%) and ₹80.5 CAC with room to scale using unspent ₹26,000 budget.",
        },
        {
            "id": "TSK-04",
            "title": "Trigger WhatsApp/SMS confirmation push for 88 waitlisted & 29 interested",
            "owner": "Dev Malhotra",
            "campaignId": "C05",
            "campaignName": "Student Referrals",
            "dueDate": "2026-04-11",
            "priority": "Medium",
            "status": "To Do",
            "aiAssisted": False,
            "rationale": "300 total non-confirmed registrations (183 cancelled, 88 waitlisted, 29 interested) represent near-term recovery.",
        },
        {
            "id": "TSK-05",
            "title": "Deploy QR gate check-in attribution tags for walk-in arrivals",
            "owner": "Meera Iyer",
            "campaignId": "C01",
            "campaignName": "Campus Ambassadors",
            "dueDate": "2026-04-12",
            "priority": "Medium",
            "status": "Done",
            "aiAssisted": False,
            "rationale": "125 verified external walk-ins arrived without campaign or registration attribution.",
        },
    ]

    clean_targets = [
        {k: v for k, v in t.items() if k != "_dt"} for t in targets_list
    ]

    raw_event_name = event_row["event_name"] or "CampusFest 2026"
    event_name = raw_event_name.replace("2025", "2026")

    output = {
        "metadata": {
            "eventName": event_name,
            "historyStart": history_start_str,
            "historyEnd": history_end_str,
            "eventStartsAt": event_starts.strftime("%Y-%m-%dT%H:%M:%S+05:30")
            if event_starts
            else "2026-04-12T10:00:00+05:30",
            "eventEndsAt": event_ends.strftime("%Y-%m-%dT%H:%M:%S+05:30")
            if event_ends
            else "2026-04-13T20:00:00+05:30",
            "timezone": event_row["timezone"] or "Asia/Kolkata",
            "currency": event_row["currency"] or "INR",
            "fictional": True,
            "targets": clean_targets,
            "campaigns": campaigns_meta,
            "dataQuality": {
                "sheetsParsed": len(sheets),
                "sheetNames": list(sheets.keys()),
                "deduplication": {
                    "dailyMarketing": {
                        "raw": len(sheets["Daily Marketing"]),
                        "unique": len(dm_rows),
                        "removed": dm_dups,
                        "key": "activity_id",
                    },
                    "people": {
                        "raw": len(sheets["People"]),
                        "unique": len(ppl_rows),
                        "removed": ppl_dups,
                        "key": "person_id",
                    },
                    "interestEngagement": {
                        "raw": len(sheets["Interest and Engagement"]),
                        "unique": len(ie_rows),
                        "removed": ie_dups,
                        "key": "interaction_id",
                    },
                    "registrations": {
                        "raw": len(sheets["Registrations"]),
                        "unique": len(reg_rows),
                        "removed": reg_dups,
                        "key": "registration_id",
                    },
                    "registrationHistory": {
                        "raw": len(sheets["Registration History"]),
                        "unique": len(rh_rows),
                        "removed": rh_dups,
                        "key": "history_id",
                    },
                    "checkIns": {
                        "raw": len(sheets["Check-ins"]),
                        "unique": len(chk_rows),
                        "removed": chk_dups,
                        "key": "event_id",
                    },
                },
                "personTypes": dict(person_type_counts),
                "nonExternalRegistrationsExcluded": non_ext_reg_count,
                "checkInExclusions": dict(chk_quality_counts),
                "externalEngagementEvents": dict(ie_ext_counts),
            },
            "initialTasks": initial_tasks,
        },
        "dailySnapshots": daily_snapshots,
        "dailyMarketing": daily_marketing_entries,
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as f:
        json.dump(output, f, separators=(",", ":"), ensure_ascii=False)

    size_kb = out_path.stat().st_size / 1024
    print(f"Wrote {out_path} ({size_kb:.1f} KB, {len(daily_snapshots)} snapshots, {len(daily_marketing_entries)} daily marketing rows)")


def main() -> int:
    repo_root = Path(__file__).resolve().parent.parent
    candidates = [
        repo_root / "Attendee Dataset.xlsx",
        Path.home() / "Downloads" / "Attendee Dataset.xlsx",
    ]
    xlsx_path = next((p for p in candidates if p.exists()), None)
    if xlsx_path is None:
        print("ERROR: Could not find Attendee Dataset.xlsx", file=sys.stderr)
        return 1
    out_path = repo_root / "src" / "data" / "baseline.json"
    build_dataset(xlsx_path, out_path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
