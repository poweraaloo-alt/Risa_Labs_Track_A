# RISA Growth Center — CampusFest 2025 (Track A: Attendee Growth)

A full-stack **Growth Command Center** built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts**, and **`@google/genai`** (`gemini-4-hydrogen` with `gemini-3.5-flash-lite` fallback), backed by the 11-sheet `Attendee Dataset.xlsx` workbook as its immutable baseline.

---

## 1. Live Architecture & Local Setup

### Architecture
- **Build-Time Data Ingestion (`scripts/build-dataset.py`):** Parses all 11 sheets of `Attendee Dataset.xlsx` into a pre-aggregated, compact JSON snapshot index at [`src/data/baseline.json`](src/data/baseline.json) (< 100 KB, covering 96 daily IST snapshots from `2025-01-15` to `2025-04-20` + 481 deduplicated `Daily Marketing` rows). Zero runtime Excel parsing overhead; raw person-level rows are never sent to the browser or LLM.
- **Persistent Client State (`localStorage`):** Campaign edits, custom campaigns, deleted campaigns, execution board tasks, and chat threads persist across refreshes under schema key `risa_growth_center_track_a_v1`, with a one-click **Reset Demo Changes** control.
- **Server-Side AI Analyst (`src/app/api/chat/route.ts`):** Uses `@google/genai` (`gemini-4-hydrogen`, fallback `gemini-3.5-flash-lite`) with `liveContext` (< 5 KB) containing the active snapshot KPIs, live campaign table, and current tasks.
- **Deployment Target:** Vercel (zero-config Next.js App Router + serverless `/api/chat` route).

### Local Setup
```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# Add your Gemini API key: GEMINI_API_KEY=your_api_key_here

# 3. (Optional) Rebuild baseline.json from Attendee Dataset.xlsx
npm run build-data

# 4. Verify baseline data integrity & time-travel isolation
npm run verify-data

# 5. Start the development server
npm run dev
```

Open `http://localhost:3000`.

---

## 2. Data Cleaning & Verification Methodology

All 11 sheets (`Read me`, `Field guide`, `Event`, `Targets`, `Campaigns`, `Daily Marketing`, `People`, `Interest and Engagement`, `Registrations`, `Registration History`, `Check-ins`) are processed strictly per the workbook `Read me` and `Field guide`:

1. **Retry Record Deduplication:**
   - `Daily Marketing`: deduplicated on `activity_id` (`483` → `481` unique rows)
   - `Registration History`: deduplicated on `history_id` (`5,911` → `5,907` unique rows)
   - `Check-ins`: deduplicated on `event_id` (`3,390` → `3,370` unique rows)
   - Unique keys also enforced on `person_id` (`3,685`), `interaction_id` (`11,650`), and `registration_id` (`2,840`).
2. **External Audience Filtering:**
   - `People` contains `3,625 external`, `40 internal`, `10 staff`, and `10 test` records.
   - Core KPIs count **only `person_type === "external"`** (`40` non-external registrations excluded → `2,800` external registrations). Non-external counts are surfaced in the **Data & Methodology** tab.
3. **Actual Visitor Definition:**
   - Distinct external `person_id` in `Check-ins` where `result === "admitted"` AND `verification === "verified"`.
   - Excludes `50` `denied` check-ins, `30` `pending/unverified` check-ins, and `40` non-external check-ins.
4. **IST Time-Travel Snapshot Logic (`23:59:59+05:30`):**
   - Zero future leakage across `Targets` (Launch Plan on `2025-01-15` → Revised Plan on `2025-03-15`), `Daily Marketing`, `People`, `Registrations`, `Registration History` (latest state as of `asOfDate`), and `Check-ins`.
5. **Attribution & Walk-In Transparency:**
   - Campaign-attributed verified visitors sum to **1,925**, while total unique external verified visitors is **2,050** (**125 unattributed walk-ins** with null `campaign_id`/`registration_id`, never force-reconciled).
   - Platform `impressions` (`1,032,918`), `clicks` (`32,188`), and `reported_reach` (`668,711`) are labeled explicitly as directional, not globally deduplicated people.

### Verified Baseline Table (As of `2025-04-20`, Revised Plan)

| Campaign | ID | Owner | Spend (₹) | External Regs | Confirmed | Verified Visitors | Show-up % | CAC (₹) |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Campus Ambassadors | C01 | Meera Iyer | ₹42,000 | 520 | 480 | 390 | 81.2% | ₹107.7 |
| Paid Social | C02 | Arjun Verma | ₹93,000 | 680 | 580 | 340 | 58.6% | ₹273.5 |
| Creator Partners | C03 | Nisha Rao | ₹59,000 | 350 | 290 | 175 | 60.3% | ₹337.1 |
| College Partnerships | C04 | Meera Iyer | ₹31,000 | 450 | 420 | 385 | 91.7% | ₹80.5 |
| Student Referrals | C05 | Dev Malhotra | ₹19,000 | 350 | 320 | 275 | 85.9% | ₹69.1 |
| Organic Search | C06 | Arjun Verma | ₹14,000 | 250 | 225 | 195 | 86.7% | ₹71.8 |
| Community Groups | C07 | Nisha Rao | ₹16,000 | 200 | 185 | 165 | 89.2% | ₹97.0 |
| **Attributed Total** | — | — | **₹2,74,000** | **2,800** | **2,500** | **1,925** | — | — |
| **Event Total (+125 walk-ins)** | — | — | **₹2,74,000** | **2,800** | **2,500** | **2,050** | **82.0%** | **₹133.7** |

- **Targets (Revised Plan, Mar 15):** Identified External `3,600` (Actual `3,625`) · Registrations `3,200` (Actual `2,800`) · Unique External Visitors `2,200` (Actual `2,050`) · Budget `₹3,00,000` (Actual `₹2,74,000`, `₹26,000` unspent).
- **Attendance Split:** Day 1 (`2025-04-12`): `1,430` · Day 2 (`2025-04-13`): `1,345` · Both days: `725`.
- **Registration Statuses:** `2,500` confirmed · `183` cancelled · `88` waitlisted · `29` interested.

---

## 3. Growth Strategy Summary

- **City Choice (Bengaluru):** Ideal density of engineering/design campuses, active student clubs, and dense peer-referral networks suited to high-show-up campus/referral loops.
- **Base vs. Stretch Funnel:**
  - *Base Plan (Jan 15 Launch):* `3,200` identified external → `2,800` registrations → `1,800` verified visitors on `₹2,40,000` budget (`₹133.3` target CAC).
  - *Stretch Plan (Mar 15 Revised):* `3,600` identified external → `3,200` registrations → `2,200` verified visitors on `₹3,00,000` budget (`₹136.4` target CAC). Actuals missed the stretch registration goal by `400` and visitor goal by `150` primarily because **55.5% of spend (`₹1,52,000`) went to Paid Social & Creator Partners**, which delivered only **25.1% (`515`)** of visitors and **355 confirmed no-shows**.
- **Scale / Pivot / Kill Thresholds:**
  - **SCALE (`CAC < ₹100` & `Show-up ≥ 85%`):** `College Partnerships` (`₹80.5`, `91.7%`), `Student Referrals` (`₹69.1`, `85.9%`), `Organic Search` (`₹71.8`, `86.7%`), `Community Groups` (`₹97.0`, `89.2%`).
  - **STOP / CUT (`CAC > ₹200` or `Show-up < 65%`):** `Paid Social` (`₹273.5`, `58.6%`) and `Creator Partners` (`₹337.1`, `60.3%`).
  - **RECOVER:** Re-engage `88` waitlisted + `29` interested + `183` cancelled external registrants (`300` warm leads) via automated confirmation workflows.
- **RICE Prioritization:**
  1. **College Club Co-Host Push (`C04`):** Highest reach-adjusted impact (`91.7%` show-up) + low effort.
  2. **Referral Squad Pass & Waitlist Recovery (`C05`):** Converts `117` waitlisted/interested leads at `₹69.1` historical CAC.
  3. **Cap Paid Social Prospecting & Reallocate (`C02` → `C04`/`C05`):** Frees high-CAC spend (`₹273.5`) into sub-`₹85` channels.

---

## 4. AI Copilot Design

- **Strict Grounding & Live-State Injection:** Every `/api/chat` call sends a compact (`< 5 KB`) `liveContext` snapshot reflecting the currently selected `asOfDate`, all live campaign edits/additions/deletions, recalculated KPIs, and Execution Board tasks.
- **Exact Math & Fact/Assumption Separation:** The system prompt enforces showing formulas (e.g., CAC, confirmed no-shows = `confirmed - visitors`) and separating observed baseline metrics from linear reallocation projections.
- **Confirmation-Gated Execution (Function Calling):** `propose_create_task` and `propose_update_campaign` return structured proposals rendered as interactive **Action Confirmation Cards**. No state mutates until the user clicks **Confirm & Apply**.
- **Mandatory Uncertainty Refusal:** Questions outside the dataset (creative/Reel-level performance, email open-rate causality, sponsor uplift, attendee demographics/colleges, NPS, post-event retention) trigger an explicit refusal stating what data is missing.

---

## 5. Tools Used & Known Limitations

- **Tools:** Next.js App Router, React, TypeScript, Tailwind CSS, Recharts, Lucide Icons, `@google/genai`, Python 3 (`scripts/build-dataset.py`), Node.js (`scripts/verify-data.mjs`).
- **Known Limitations:**
  - Single-browser `localStorage` persistence (no multi-user database or auth).
  - Reallocation simulator assumes linear marginal CAC without diminishing returns.
  - Synthetic dataset lacks creative-level ad metrics, attendee demographics, college identifiers, NPS, and post-event retention.
