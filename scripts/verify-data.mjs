#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const baselinePath = path.resolve(__dirname, "../src/data/baseline.json");

const stats = fs.statSync(baselinePath);
assert.ok(
  stats.size < 100 * 1024,
  `baseline.json must be < 100 KB, got ${(stats.size / 1024).toFixed(1)} KB`
);

const data = JSON.parse(fs.readFileSync(baselinePath, "utf8"));

const AC = {
  sp: 0, im: 1, cl: 2, rc: 3, se: 4, rs: 5,
  id: 6, iu: 7, rg: 8, cf: 9, cn: 10, wl: 11, in: 12,
  v: 13, va: 14, wi: 15, d1: 16, d2: 17, db: 18,
};
const CC = {
  sp: 0, im: 1, cl: 2, rc: 3, se: 4, rs: 5,
  id: 6, rg: 7, cf: 8, cn: 9, wl: 10, in: 11, v: 12,
};

// 1. Metadata & deduplication counts
const dq = data.metadata.dataQuality;
assert.equal(dq.sheetsParsed, 11, "Must parse all 11 sheets");
assert.equal(dq.deduplication.dailyMarketing.raw, 483);
assert.equal(dq.deduplication.dailyMarketing.unique, 481);
assert.equal(dq.deduplication.registrationHistory.raw, 5911);
assert.equal(dq.deduplication.registrationHistory.unique, 5907);
assert.equal(dq.deduplication.checkIns.raw, 3390);
assert.equal(dq.deduplication.checkIns.unique, 3370);
assert.equal(dq.personTypes.external, 3625);
assert.equal(dq.personTypes.internal, 40);
assert.equal(dq.personTypes.staff, 10);
assert.equal(dq.personTypes.test, 10);
assert.equal(dq.checkInExclusions.deniedExcluded, 50);
assert.equal(dq.checkInExclusions.unverifiedOrPendingExcluded, 30);

// 2. Final 2025-04-20 ground truth (including deduped top-of-funnel and 77.0% confirmed show-up)
const finalSnap = data.dailySnapshots["2025-04-20"];
assert.ok(finalSnap, "Missing 2025-04-20 snapshot");
const finalTarget = data.metadata.targets[finalSnap.ti];
assert.equal(finalTarget.targetVersion, "Attendee revised plan");
assert.equal(finalTarget.identified, 3600);
assert.equal(finalTarget.registrations, 3200);
assert.equal(finalTarget.visitors, 2200);
assert.equal(finalTarget.budget, 300000);

assert.equal(finalSnap.ac[AC.sp], 274000, "Total marketing spend must be 274000");
assert.equal(finalSnap.ac[AC.im], 1029015, "Deduped impressions must be 1029015");
assert.equal(finalSnap.ac[AC.cl], 32070, "Deduped clicks must be 32070");
assert.equal(finalSnap.ac[AC.rc], 666297, "Deduped reported reach must be 666297");
assert.equal(finalSnap.ac[AC.se], 24645, "Deduped landing sessions must be 24645");
assert.equal(finalSnap.ac[AC.rs], 5548, "Deduped reg starts must be 5548");
assert.equal(finalSnap.ac[AC.id], 3625, "Identified external people must be 3625");
assert.equal(finalSnap.ac[AC.iu], 125, "Unattributed external identified must be 125");
assert.equal(finalSnap.ac[AC.rg], 2800, "External registrations must be 2800");
assert.equal(finalSnap.ac[AC.cf], 2500, "Confirmed external registrations must be 2500");
assert.equal(finalSnap.ac[AC.cn], 183, "Cancelled external registrations must be 183");
assert.equal(finalSnap.ac[AC.wl], 88, "Waitlisted external registrations must be 88");
assert.equal(finalSnap.ac[AC.in], 29, "Interested external registrations must be 29");
assert.equal(finalSnap.ac[AC.v], 2050, "Unique external verified visitors must be 2050");
assert.equal(finalSnap.ac[AC.va], 1925, "Attributed visitors must be 1925");
assert.equal(finalSnap.ac[AC.wi], 125, "Unattributed walk-ins must be 125");
assert.equal(finalSnap.ac[AC.d1], 1430, "Day 1 visitors must be 1430");
assert.equal(finalSnap.ac[AC.d2], 1345, "Day 2 visitors must be 1345");
assert.equal(finalSnap.ac[AC.db], 725, "Both days visitors must be 725");

const confirmedShowUpPct = Math.round((finalSnap.ac[AC.va] / finalSnap.ac[AC.cf]) * 1000) / 10;
assert.equal(confirmedShowUpPct, 77.0, "Confirmed show-up rate must be 77.0% (1925/2500)");
const totalConfirmedNoShows = finalSnap.ac[AC.cf] - finalSnap.ac[AC.va];
assert.equal(totalConfirmedNoShows, 575, "Confirmed no-shows must equal 575");

// 3. Per-campaign ground truth on 2025-04-20 + no-show reconciliation
const expectedCampaigns = {
  C01: { sp: 42000, rg: 520, cf: 480, v: 390 },
  C02: { sp: 93000, rg: 680, cf: 580, v: 340 },
  C03: { sp: 59000, rg: 350, cf: 290, v: 175 },
  C04: { sp: 31000, rg: 450, cf: 420, v: 385 },
  C05: { sp: 19000, rg: 350, cf: 320, v: 275 },
  C06: { sp: 14000, rg: 250, cf: 225, v: 195 },
  C07: { sp: 16000, rg: 200, cf: 185, v: 165 },
};
let sumCampaignNoShows = 0;
for (const [cid, exp] of Object.entries(expectedCampaigns)) {
  const actual = finalSnap.c[cid];
  assert.ok(actual, `Missing campaign ${cid}`);
  assert.equal(actual[CC.sp], exp.sp, `${cid} spend`);
  assert.equal(actual[CC.rg], exp.rg, `${cid} regs`);
  assert.equal(actual[CC.cf], exp.cf, `${cid} confirmed`);
  assert.equal(actual[CC.v], exp.v, `${cid} visitors`);
  sumCampaignNoShows += actual[CC.cf] - actual[CC.v];
}
assert.equal(sumCampaignNoShows, 575, "Campaign no-shows sum must equal 575");

// 4. Time-travel snapshot isolation (zero future leakage)
const feb15 = data.dailySnapshots["2025-02-15"];
assert.ok(feb15, "Missing 2025-02-15 snapshot");
const febTarget = data.metadata.targets[feb15.ti];
assert.equal(febTarget.targetVersion, "Attendee launch plan");
assert.equal(febTarget.identified, 3200);
assert.equal(febTarget.registrations, 2800);
assert.equal(febTarget.visitors, 1800);
assert.equal(febTarget.budget, 240000);
assert.equal(feb15.ac[AC.v], 0, "Zero check-ins before event on Feb 15");
assert.equal(feb15.ac[AC.d1], 0);
assert.equal(feb15.ac[AC.d2], 0);

const mar15 = data.dailySnapshots["2025-03-15"];
assert.equal(data.metadata.targets[mar15.ti].targetVersion, "Attendee revised plan");
assert.equal(data.metadata.targets[mar15.ti].visitors, 2200);
assert.equal(mar15.ac[AC.v], 0, "Zero check-ins on Mar 15");

const apr11 = data.dailySnapshots["2025-04-11"];
assert.equal(apr11.ac[AC.v], 0, "Zero check-ins on Apr 11 (pre-event)");

const apr12 = data.dailySnapshots["2025-04-12"];
assert.equal(apr12.ac[AC.d1], 1430, "Day 1 visitors on Apr 12");
assert.equal(apr12.ac[AC.d2], 0, "Zero Day 2 visitors on Apr 12");

console.log(
  `PASS: baseline.json (${(stats.size / 1024).toFixed(1)} KB) verified — 77.0% confirmed show-up (1,925/2,500, 575 no-shows), 1,029,015 impressions, 32,070 clicks, 666,297 reach.`
);
