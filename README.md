# RISA Growth Center — CampusFest 2026 (Track A: Attendee Growth)

> ### 🚀 Live App: **[https://risa-labs-track-a.vercel.app/](https://risa-labs-track-a.vercel.app/)**
> *Deployed on Vercel (Next.js App Router + live `/api/chat` AI Growth Analyst).*

A full-stack **Growth Command Center** built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts**, and **`@google/genai`** (`gemini-4-hydrogen` with `gemini-3.5-flash-lite` fallback), backed by the 11-sheet `Attendee Dataset.xlsx` workbook as its immutable historical baseline.

---

## 1. Live Architecture & Local Setup

### Architecture
- **Build-Time Data Ingestion ([`scripts/build-dataset.py`](scripts/build-dataset.py)):** Parses all 11 sheets of `Attendee Dataset.xlsx` into a pre-aggregated, compact JSON snapshot index at [`src/data/baseline.json`](src/data/baseline.json) (`71.4 KB` < `100 KB`, covering `96` daily IST snapshots from `2026-01-15` to `2026-04-20` + `481` deduplicated `Daily Marketing` rows). Zero runtime Excel parsing overhead; raw person-level rows are never sent to the browser or LLM.
- **Time-Travel & Date-Scoped Persistent State (`localStorage`):** Campaign edits (`campaignEditsByDate`), custom campaigns (`customCampaignsByDate`), deleted campaigns (`deletedCampaignIdsByDate`), Execution Board tasks, and chat threads persist under schema key `risa_growth_center_track_a_v3`. Scoping campaign edits by `asOfDate` ensures edits on an earlier date (e.g., `2026-03-15`) recompute KPIs, Diagnostic Signals, and `liveContext` cleanly without leaking into other snapshots (`2026-02-15` Launch Plan or `2026-04-20` Final). Includes a one-click **Reset Demo Changes** button.
- **Server-Side AI Analyst ([`src/app/api/chat/route.ts`](src/app/api/chat/route.ts)):** Uses `@google/genai` (`gemini-4-hydrogen`, fallback `gemini-3.5-flash-lite`) with a compact baseline `liveContext` (`4,084` bytes; `32 KB` ceiling for custom campaign/task mutations) containing the active snapshot KPIs, live campaign table, and current tasks.
- **Deployment Target:** Vercel ([https://risa-labs-track-a.vercel.app/](https://risa-labs-track-a.vercel.app/)) — zero-config Next.js App Router + serverless `/api/chat` route.

### Local Setup
```bash
# 1. Install dependencies
npm install

# 2. Configure environment (PowerShell: Copy-Item .env.example .env.local)
cp .env.example .env.local
# Set GEMINI_API_KEY=your_api_key_here

# 3. (Optional) Rebuild baseline.json from Attendee Dataset.xlsx
npm run build-data

# 4. Verify baseline data integrity, 77.0% show-up math & time-travel isolation
npm run verify-data

# 5. Start the development server (on Windows PowerShell if scripts are disabled: npm.cmd run dev)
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
3. **Actual Visitor & Confirmed Show-Up Rate Definitions:**
   - **Verified External Visitor:** Distinct external `person_id` in `Check-ins` where `result === "admitted"` AND `verification === "verified"`. Excludes `50` `denied`, `30` `pending/unverified`, and `40` non-external rows.
   - **Confirmed Show-Up Rate (`77.0%`):** Strictly `1,925 campaign-attributed visitors / 2,500 confirmed external registrations = 77.0%`, leaving **575 confirmed no-shows** (`240 + 115 + 90 + 35 + 45 + 30 + 20`).
   - **Incremental Walk-Ins (`+125`):** `125` verified external visitors had null `campaign_id`/`registration_id`. They are displayed separately as incremental attendance (`1,925 attributed + 125 walk-ins = 2,050 total unique external verified visitors`) and never mixed into the confirmed show-up rate numerator.
4. **IST Time-Travel Snapshot Logic (`23:59:59+05:30`):**
   - Zero future leakage across `Targets` (`Attendee launch plan` on `2026-01-15` → `Attendee revised plan` on `2026-03-15`), `Daily Marketing`, `People`, `Registrations`, `Registration History` (latest state as of `asOfDate`), and `Check-ins`.
5. **Directional Top-of-Funnel (Deduped from 481 Rows):**
   - `Impressions`: `1,029,015` · `Clicks`: `32,070` · `Reported Reach`: `666,297` · `Landing Page Sessions`: `24,645` · `Registration Starts`: `5,548`. Explicitly labeled as directional platform event counts, not globally deduplicated people.

### Verified Baseline Table (As of `2026-04-20`, Revised Plan)

| Campaign | ID | Owner | Spend (₹) | External Regs | Confirmed | Verified Visitors | No-Shows | Show-up % | CAC (₹) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| Campus Ambassadors | C01 | Meera Iyer | ₹42,000 | 520 | 480 | 390 | 90 | 81.2% | ₹107.7 |
| Paid Social | C02 | Arjun Verma | ₹93,000 | 680 | 580 | 340 | 240 | 58.6% | ₹273.5 |
| Creator Partners | C03 | Nisha Rao | ₹59,000 | 350 | 290 | 175 | 115 | 60.3% | ₹337.1 |
| College Partnerships | C04 | Meera Iyer | ₹31,000 | 450 | 420 | 385 | 35 | 91.7% | ₹80.5 |
| Student Referrals | C05 | Dev Malhotra | ₹19,000 | 350 | 320 | 275 | 45 | 85.9% | ₹69.1 |
| Organic Search | C06 | Arjun Verma | ₹14,000 | 250 | 225 | 195 | 30 | 86.7% | ₹71.8 |
| Community Groups | C07 | Nisha Rao | ₹16,000 | 200 | 185 | 165 | 20 | 89.2% | ₹97.0 |
| **Campaign-Attributed Total** | — | — | **₹2,74,000** | **2,800** | **2,500** | **1,925** | **575** | **77.0%** | **₹142.3** |
| **+ Unattributed Walk-Ins** | — | — | — | — | — | **+125** | — | — | — |
| **Total Event Attendance** | — | — | **₹2,74,000** | **2,800** | **2,500** | **2,050** | — | — | **₹133.7** |

- **Historical Targets (Revised Plan, Mar 15):** Identified External `3,600` (Actual `3,625`) · Registrations `3,200` (Actual `2,800`) · Unique External Visitors `2,200` (Actual `2,050`) · Budget `₹3,00,000` (Actual `₹2,74,000`, `₹26,000` unspent).
- **Attendance Split:** Day 1 (`2026-04-12`): `1,430` · Day 2 (`2026-04-13`): `1,345` · Both days: `725`.
- **Registration Statuses:** `2,500` confirmed · `183` cancelled · `88` waitlisted · `29` interested.

---

## 3. Bengaluru Growth Strategy & Quantitative Model (Beyond the Historical Dataset)

The `Attendee Dataset.xlsx` workbook serves as the historical CampusFest 2026 benchmark. For the forward-looking growth plan, we built an original Bengaluru attendee acquisition model incorporating city sizing, venue capacity limits, 5 ranked strategies (including net-new initiatives beyond the 7 baseline channels), and explicit rejections.

### 3.1 City Justification & Addressable Audience Sizing (Bengaluru)
- **Why Bengaluru:**
  1. **Highest College Density in India:** According to the Ministry of Education's [AISHE](https://aishe.gov.in/) survey, **Bengaluru Urban ranks #1 nationally with `1,148` colleges** inside Karnataka's `4,529`-college, `27.6 lakh`-enrollment higher-education ecosystem (`41.8%` GER).
  2. **Dense Young Tech & Startup Hub:** Per [CBRE Global Tech Talent Guidebook](https://www.cbre.co.in/), [Startup Genome](https://startupgenome.com/), and [Karnataka Digital Economy Mission (KDEM)](https://karnatakadigital.in/), Bengaluru's `~14M+` metro population (`75.5%` working-age) includes **`1M+` core tech professionals**, `~40%` of India's GCCs, and `~46%` of Indian VC funding.
- **Target Segments & Addressable Pool (`~220,000` Active Accessible Cohort):**
  1. **Undergraduate Engineering, Design & Management Students (`~140,000`):** Across top clusters (IISc, IIIT-B, RVCE, BMSCE, PES, MSRIT, Christ, Jain, NIFT) reachable via student clubs & campus ambassadors.
  2. **Early-Career Builders & Coding Bootcamp Cohorts (`~55,000`):** 0–3 yr engineers, indie hackers, and hackathon regulars concentrated in Koramangala, HSR, Indiranagar, and Bellandur/Whitefield.
  3. **Student Tech & Cultural Community Members (`~25,000`):** Active members of GDG Bengaluru, IEEE student branches, college Discord/WhatsApp societies.

### 3.2 Venue & Operational Capacity Constraints
- **2-Day Venue Ceiling:** `3,000` unique physical visitors/day peak hall safety cap (`2,400` seated main-stage + workshop rooms with `~25%` rotational buffer), yielding a hard **`3,800` unique 2-day visitor operational ceiling** (assuming ~55% 2-day repeat rate).
- **Gate Throughput Constraint:** 4 QR check-in lanes at `150 scans/lane/hour` = `600 check-ins/hour` peak arrival capacity, requiring pre-verified QR passes to avoid morning gate queues (mitigating the `50` denied / `30` unverified check-in friction observed historically).
- **Budget Guardrail:** Forward Base Plan **`₹3,00,000`** (matching historical ceiling) vs. Forward Stretch Plan **`₹3,80,000`** (unlocked only if blended CAC stays `< ₹115` at mid-campaign checkpoint).

### 3.3 Forward Base vs. Stretch Funnel Model (Original Model)

| Funnel Stage | Historical Baseline (`Apr 20`) | Forward Base Plan | Forward Stretch Plan | Key Conversion Driver |
|---|---:|---:|---:|---|
| **Marketing Budget** | ₹2,74,000 | **₹3,00,000** | **₹3,80,000** | Cut Paid Social/Creator waste; shift to Campus/Referral |
| **Identified External Leads** | 3,625 | **4,200** | **5,500** | Club rosters + bootcamp roadshows + WhatsApp capture |
| **External Registrations** | 2,800 | **3,400** | **4,500** | Squad Pass frictionless 3-for-2 checkout |
| **Confirmed Registrations** | 2,500 | **3,100** | **4,150** | Automated WhatsApp RSVP confirmation (`91%` reg→conf) |
| **Unique Verified Visitors** | 2,050 (`1,925` attr + `125` walk-in) | **2,600** (`2,490` attr + `~110` walk-in) | **3,500** (`3,390` attr + `~110` walk-in) | `80.3%`–`81.7%` confirmed show-up (`+~110` walk-ins; within `3,800` venue cap) |
| **Blended CAC** | ₹133.7 | **₹115.4** | **₹108.6** | Sub-₹100 campus/referral mix offsets offline pop-ups |

### 3.4 Five Ranked Growth Strategies (RICE Prioritization Table)

Scoring formula: **`RICE = (Reach × Impact × Confidence) / Effort`** (`Reach` = qualified external audience impacted over 4 weeks, `Impact` = `0.25–3.0`, `Confidence` = `0.0–1.0`, `Effort` = person-weeks):

| Rank | Strategy (New / Expanded) | Reach* | Impact | Conf. | Effort (Wks) | RICE Score | Budget | Timeline | Expected Visitors | Test KPI | Dependencies, Risks & Overlap |
|---:|---|---:|---:|---:|---:|---:|---:|---|---:|---|---|
| **1** | **College Club Co-Host Guilds + Inter-Campus Qualifier** *(Expanded `C04` + Net-New Qualifier)* | 1,200 | 3.0 | 0.90 | 3.0 | **1,080** | ₹75,000 | Wk 1–4 | **+720** | Club-code reg→visit ≥ `88%`, CAC ≤ `₹105` | Needs MOUs with 15+ Bengaluru student chapters by Wk 1; risk of academic exam clashes; low overlap with Paid Social. |
| **2** | **Squad Pass (3-for-2 Group Ticket) + Waitlist Recovery** *(Net-New + `C05`)* | 1,000 | 2.5 | 0.85 | 2.5 | **850** | ₹45,000 | Wk 2–4 | **+560** | Group share rate ≥ `28%`, waitlist recovery ≥ `55%` | Requires multi-seat checkout flow + automated unlock alerts; cannibalizes ~10% solo referrals (`C05`), netted in forecast. |
| **3** | **WhatsApp RSVP Concierge & 24h Gate QR Pre-Verify** *(Net-New Retention Layer)* | 1,800* | 2.0 | 0.85 | 4.0 | **765** | ₹35,000 | Wk 2–4 | **+320** *(no-show lift)* | Lift confirmed show-up from `77.0%` → `85%+` | Depends on WhatsApp Business template approval; risk of opt-out fatigue if >3 messages sent. |
| **4** | **Bengaluru Tech Park & Bootcamp Weekend Pop-Ups** *(Net-New Offline B2C)* | 800 | 2.0 | 0.75 | 3.5 | **343** | ₹85,000 | Wk 2–3 | **+440** | On-spot QR scan→confirm ≥ `65%`, CAC ≤ `₹195` | Depends on venue permissions in Koramangala/HSR/Whitefield; weather & weekend traffic risk; captures builder segment outside colleges. |
| **5** | **High-Intent Search + Campus Discord Micro-Drops** *(Optimized `C06` + `C07`)* | 650 | 1.5 | 0.85 | 3.0 | **276** | ₹40,000 | Wk 1–4 | **+360** | Search CPCR ≤ `₹85` (visitor CAC ≤ `₹115`), Discord opt-in→visit ≥ `85%` | Limited Bengaluru search volume ceiling (`~650` intent queries); overlaps minimally with offline pop-ups. |

*\*Note on Rank 3 Reach: `1,800` represents existing confirmed/warm registrants nudged via the WhatsApp RSVP Concierge rather than net-new top-of-funnel leads.*

- **Reconciling RICE Total (`2,400`) to Forward Base (`2,600`) & Stretch (`3,500`):** The 5 ranked strategies deliver **`2,400` attributed visitors on `₹2,80,000`**. The remaining **`+200` visitors** in the `2,600` Base Plan (`₹3,00,000`) come from **`~110` organic peer walk-ins** (consistent with the `125` baseline walk-ins) plus **`+90` incremental visitors** from the **`₹20,000` dynamic reserve** (split `₹10K` QR gate attribution + `₹10K` Campus Ambassador sprint at `~₹110` CAC). In the **Stretch Plan (`₹3,80,000`, `3,500` visitors)**, the extra **`₹80,000`** scales Rank 1/Rank 2 college chapters and Squad Pass incentives (`+₹60K` at `~₹85` CAC ≈ `+705` visitors) plus Rank 5 search/Discord drops (`+₹20K` ≈ `+195` visitors).

#### Scale / Pivot / Kill Decision Thresholds (Tied to Dashboard Signals)
- **SCALE (`CAC < ₹100` & `Show-up ≥ 85%`, or Pre-Event `CPCR < ₹85` & `Reg→Conf ≥ 85%`):** Auto-unlock the `₹20K` Base / `₹80K` Stretch reserve into Rank 1 (`College Club Guilds`) and Rank 2 (`Squad Pass`).
- **PIVOT / RECOVER (`Show-up 65–84%` or `>100` non-confirmed leads):** Trigger Rank 3 (`WhatsApp RSVP Concierge`) and targeted waitlist/cancelled recovery nudges 72h and 24h pre-event.
- **STOP / KILL (`CAC > ₹200` or `Show-up < 65%`, or Pre-Event `CPCR > ₹150`):** Freeze spend immediately. Early failure signal for Rank 4 (`₹85K Tech Park Pop-Ups`): halt Week 3 booths after Week 2 if on-spot `QR scan → confirmed` falls below `50%` or projected CAC exceeds `₹200`, reallocating remaining funds to Rank 1/2.

### 3.5 Explicitly Deprioritized / Rejected Bets
1. **Broad Paid Social Prospecting Scale-Up (`C02`):** **Rejected.** Historical CAC (`₹273.5`) is 3.4× worse than College Partnerships (`₹80.5`), with `58.6%` show-up (`240` confirmed no-shows). Only retargeting warm LP visitors (`≤ ₹20K` cap) is retained if needed.
2. **Macro Creator Sponsorships (`C03`):** **Rejected.** Worst historical CAC (`₹337.1`) and `60.3%` show-up (`115` no-shows) — vanity reach does not translate into 2-day attendance commitment.
3. **Bengaluru Metro / Print OOH Billboards:** **Rejected.** High fixed minimum spend (`₹1,50,000+`), zero person-level QR/UTMs for mid-flight CAC optimization, and heavy geographic waste outside the `18–25` student/builder cohort.

### 3.6 Fact vs. Assumption Table (Strategy Calculations)

| Category | Observed Source Fact (`baseline.json` `2026-04-20`) | External Benchmark / Constraint | Model Assumption / Projection |
|---|---|---|---|
| **Show-Up Rate** | `1,925 / 2,500 = 77.0%` confirmed show-up (`575` no-shows); `+125` walk-ins separate | Event/conference reminders lift attendance `8–12 pp` | WhatsApp 24h concierge + pre-verified QR lifts show-up to `84%` (`+320` visitors from existing funnel) |
| **Channel CAC** | `C04` `₹80.5`, `C05` `₹69.1`, `C06` `₹71.8` vs `C02` `₹273.5`, `C03` `₹337.1` | Bengaluru urban college density (`1,148` colleges, AISHE) | Scaling `C04` + Squad Pass yields `₹80–₹105` marginal CAC up to `~1,300` visitors before saturation |
| **Reallocation Math** | Shifting `₹40,000` out of `C02` (`₹273.5` CAC) into `C05` (`₹69.1` CAC) | Linear marginal CAC assumption (untested beyond `350` regs) | `-146` Paid Social visitors vs `+579` Referral visitors = **`+433` net visitor lift** |
| **Venue Capacity** | Historical peak Day 1 `1,430`, Day 2 `1,345` (`725` both days) | 4 QR lanes × `150 scans/hr` = `600/hr` | Stretch `3,500` unique visitors stays under `3,800` 2-day cap with staggered slot reminders |

---

## 4. AI Copilot Design & Verified End-to-End Workflows

- **Strict Grounding & Live-State Injection:** Every `POST /api/chat` call sends a `< 5 KB` (`4,034` bytes) `liveContext` payload reflecting the currently selected `asOfDate`, date-scoped campaign edits/additions/deletions, recalculated KPIs, and Execution Board tasks.
- **Exact Arithmetic & Fact/Assumption Separation:** The system prompt enforces showing formulas (`CAC = spend / visitors`, `Confirmed Show-Up = attributedVisitors / confirmed = 77.0%`, `No-Shows = 575`) and labeling projections as assumptions.
- **Confirmation-Gated Execution (3 Tools):**
  - `propose_create_task` → creates an `AI-Assisted` Execution Board task
  - `propose_update_campaign` → updates an existing campaign's spend or status
  - `propose_create_campaign` → spins up a net-new campaign with projected funnel metrics
  All three render an interactive **Action Confirmation Card** (`[Confirm & Apply]` / `[Cancel]`) in chat; zero state mutates until confirmed.
- **Mandatory Uncertainty Refusal:** Questions outside the dataset (creative/Reel-level performance, email open-rate causality, sponsor uplift, attendee demographics/colleges, NPS, post-event retention) trigger an explicit refusal stating what data is missing.

### Verified Copilot Test Cases (End-to-End Workflow Matrix)

| Test Case | User Prompt | Expected Grounded Behavior / Output |
|---|---|---|
| **1. Root-Cause Math** | *"Diagnose why we missed the 2,200 visitor goal"* | Cites `2,050` visitors (`1,925` attributed + `125` walk-ins), `150` shortfall, `575` confirmed no-shows (`77.0%` show-up), and `₹1,52,000` (`55.5%` spend) going to `C02`/`C03` (`355` combined no-shows), plus `₹26,000` unspent budget. |
| **2. Live Edit Recalc** | *(Edit Paid Social `₹93K → ₹186K`, refresh, then ask)* *"What is Paid Social's CAC now?"* | Reads updated `liveContext` (`₹3,67,000` total spend) and computes `₹1,86,000 / 340 = ₹547.1`. |
| **3. Multi-Turn Drill-Down** | Turn 1: *"Which channel has the worst show-up rate?"* → Turn 2: *"How many confirmed registrants from that channel didn't show up?"* | Turn 1 identifies **Paid Social (`58.6%`)**; Turn 2 resolves pronoun *"that channel"* to Paid Social and computes `580 - 340 = 240` no-shows. |
| **4. Confirm-Gated Task** | *"Create a task for Meera Iyer to scale College Partnerships by April 10"* | Calls `propose_create_task`; renders Confirmation Card; task does NOT appear in Execution Board until `[Confirm & Apply]` is clicked (then gets `AI-Assisted` badge). |
| **5. Confirm-Gated Net-New Campaign** | *"Spin up a new ₹26,000 Bengaluru College Ambassador Sprint campaign"* | Calls `propose_create_campaign`; renders Confirmation Card with `₹26,000` spend and benchmarked projections; adds `C08` to Campaigns & Overview only after confirmation. |
| **6. Mandatory Refusal** | *"Which Instagram Reel drove the most check-ins?"* | Explicitly responds: *"The current dataset does not contain creative-level Instagram or Reel performance data, so I cannot support that conclusion"* and specifies creative-level UTM/ad-ID data needed. |

---

## 5. Tools, Plans, External Sources & Verification Disclosure

### Tools & Service Tiers Used
- **Framework & UI:** [Next.js 16 (App Router)](https://nextjs.org/) (MIT), React 19 (MIT), TypeScript (Apache-2.0), Tailwind CSS v4 (MIT), [Recharts](https://recharts.org/) (MIT), Lucide Icons (ISC).
- **AI SDK & Models:** [`@google/genai`](https://ai.google.dev/) (`gemini-4-hydrogen` primary, `gemini-3.5-flash-lite` fallback) via [Google Gemini API](https://ai.google.dev/gemini-api/docs/pricing) (Free tier for prototyping / Pay-as-you-go for production rate limits).
- **Hosting:** [Vercel](https://vercel.com/pricing) Hobby (Free) tier with serverless `/api/chat` route.
- **Data Tooling:** Python 3.11 stdlib (`zipfile`, `xml.etree.ElementTree`) + Node.js 26 verification scripts.

### External Research & Linked Sources
- Ministry of Education, Govt. of India — **AISHE Higher Education Statistics** (`1,148` colleges in Bengaluru Urban, `41.8%` Karnataka GER): [aishe.gov.in](https://aishe.gov.in/)
- **CBRE Global Tech Talent Guidebook** (`1M+` Bengaluru tech workforce, `75.5%` working-age population): [cbre.co.in](https://www.cbre.co.in/)
- **Startup Genome Global Startup Ecosystem Report** (Bengaluru global startup hub ranking & deep-tech policy): [startupgenome.com](https://startupgenome.com/)
- **Karnataka Digital Economy Mission (KDEM)** (`~40%` of India's GCCs, `~46%` VC share in Bengaluru): [karnatakadigital.in](https://karnatakadigital.in/)

### Reuse, Modification & Verification Disclosure
- **Reused Source Data:** `Attendee Dataset.xlsx` (synthetic 11-sheet workbook) used unchanged as the immutable baseline.
- **Replaced Legacy Prototype:** Replaced the earlier static single-page HTML prototype (`index.html`, `data.json`, `analytics.json`, which had `2,840` un-filtered registrations and `1,032,918` un-deduped impressions) with a full-stack Next.js + TypeScript + Recharts + Gemini AI application.
- **Verified Checks:**
  - `npm run verify-data` verifies `baseline.json` (`71.4 KB`), exact dedup counts, `77.0%` confirmed show-up (`575` no-shows), `1,029,015` impressions, `32,070` clicks, `666,297` reach, and strict `2026-02-15` / `2026-03-15` / `2026-04-11` / `2026-04-12` time-travel isolation.
  - `node scripts/test-acceptance.mjs` verifies `< 5 KB` (`4,034` bytes) `/api/chat` `liveContext` payload and live Paid Social spend mutation arithmetic (`₹3,67,000` total spend, `₹547.1` CAC).

### Known Limitations
- Single-browser `localStorage` persistence (no multi-user database or authentication).
- Reallocation projections assume linear marginal CAC without diminishing returns.
- Synthetic workbook omits creative-level ad/Reel metrics, email open-rate causality, attendee college names/demographics, NPS scores, and post-event retention.
