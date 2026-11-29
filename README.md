# RISA Growth Center — Track A: Attendee Growth

A single-page attendee-growth operating dashboard built from the supplied Attendee Dataset.xlsx (CampusFest 2025, synthetic data).

## Run
Open index.html locally, or enable GitHub Pages for the main branch and root folder.

## Features
- Growth dashboard: funnel, revised targets, spend, cost per attributed attendee and data-quality signals.
- Campaign management: add campaigns, edit spend/registrations/attendees, search and sort.
- Execution board: add, complete and delete tasks.
- Embedded data-grounded analyst: answers campaign, funnel, target, attendance and source-limit questions using current dashboard state.
- Local persistence via browser localStorage.

## Source-derived metrics
The workbook has 11 worksheets and covers 15 Jan–20 Apr 2025. Revised targets effective 15 Mar: 3,600 identified external people, 3,200 registrations, 2,200 unique external visitors, ₹300,000 budget.
Actuals: 3,625 identified external people; 2,840 registrations; 2,050 distinct verified external admitted attendees; ₹274,000 posted spend; 668,711 reported reach; 1,032,918 impressions; 32,188 clicks; 24,736 landing sessions; 5,574 registration starts.
Latest registration states: 2,540 confirmed, 183 cancelled, 88 waitlisted, 29 interested.
Campaign attendee attribution sums to 1,925 while event-wide attendance is 2,050; the 125 difference is surfaced, not force-reconciled.

## Method
Actual attendance is distinct person_id where person_type=external, result=admitted and verification=verified. Check-in rows are not unique people. Reach and impressions are summed platform metrics, not globally unique people. Registration status uses the latest eligible history row per registration at the final snapshot. Spend is posted marketing_spend_inr.

## Limitations
The copilot is deterministic and grounded in current app data; it is not an LLM integration. No external AI API, authentication, multi-user database or live campaign integrations are configured. Local edits persist only in the current browser. The app's data.json contains the metrics and campaign aggregates; retain the original workbook as the complete source pack for audit and expanded testing. Do not infer demographics, geo, incrementality or causal lift from this dataset.
