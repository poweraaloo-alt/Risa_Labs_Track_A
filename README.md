# RISA Growth Center — Track A: Attendee Growth

A single-page attendee-growth dashboard built from the supplied synthetic CampusFest 2025 workbook.

## Live app
https://poweraaloo-alt.github.io/Risa_Labs_Track_A/

## Run locally
Download the repository and open it through a local web server (for example, VS Code Live Server). The dashboard loads `analytics.json` with a relative fetch, so opening `index.html` directly via `file://` may block the data request.

## Features
- Growth overview: KPI cards, directional funnel, revised target attainment, campaign cost per attributed attendee, data-quality signals and a weekly registration-start trend.
- Campaign portfolio: search, sorting, and local editing of campaign spend, registrations and attributed attendance.
- Execution board: add, complete and delete tasks.
- Growth analyst: deterministic responses grounded in the current dashboard data; not yet connected to an LLM.
- Browser-local persistence for user edits.

## Data layer
`analytics.json` is derived from the workbook's 11 worksheets. It contains:
- Event metadata, revised targets and overall metrics.
- Campaign-level spend, reach, impressions, clicks, sessions, starts, identified people, registrations, attendance attribution and latest registration-status counts.
- Daily marketing totals for the 84 dates present in the activity log.
- Engagement event counts and explicit data-quality definitions.

The original workbook remains the full source of record; the repository contains an aggregated analytics layer, not every person-level or interaction-level row.

## Source-derived metrics
Coverage: 15 Jan–20 Apr 2025. Event dates: 12–13 Apr 2025. Revised targets effective 15 Mar: 3,600 identified external people, 3,200 registrations, 2,200 unique external visitors, and ₹300,000 marketing budget.

Actuals: 3,625 identified external people; 2,840 registrations; 2,050 distinct verified external admitted attendees; ₹274,000 net posted spend; 668,711 reported reach; 1,032,918 impressions; 32,188 clicks; 24,736 landing sessions; 5,574 registration starts.

Latest registration states: 2,540 confirmed, 183 cancelled, 88 waitlisted and 29 interested.

Campaign attendee attribution sums to 1,925 while event-wide verified external attendance is 2,050. The 125-person difference is surfaced, not force-reconciled.

## Definitions and method
- **Actual attendee:** distinct external `person_id` with `result=admitted` and `verification=verified`.
- **Registration:** distinct `registration_id`; latest status uses the last history row by effective timestamp.
- **Spend:** net sum of posted `marketing_spend_inr`, including negative adjustments.
- **Reach and impressions:** summed platform-reported metrics; not deduplicated global people.
- **Campaign attribution:** based on the person's first campaign; the event-wide total is independently deduplicated from qualifying check-ins.

## Limitations
The analyst is rule-based, not an LLM integration. There is no authentication, multi-user database or live campaign integration. Edits are local to one browser and do not rewrite the source analytics file. The dashboard does not contain person-level records in its public data layer. Do not infer demographics, geography, incrementality or causal lift from this dataset.
