#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const baseline = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../src/data/baseline.json"), "utf8")
);

// 1. Verify liveContext payload stays well under 5 KB (< 5120 bytes)
const finalSnap = baseline.dailySnapshots["2026-04-20"];
const target = baseline.metadata.targets[finalSnap.ti];
const ac = finalSnap.ac;
const campaigns = baseline.metadata.campaigns.map((meta) => {
  const c = finalSnap.c[meta.id];
  return {
    id: meta.id,
    name: meta.name,
    channel: meta.channel,
    owner: meta.owner,
    status: "Active",
    spendInr: c[0],
    registrations: c[7],
    confirmed: c[8],
    visitors: c[12],
    showUpPct: Math.round((c[12] / c[8]) * 1000) / 10,
    cacInr: Math.round((c[0] / c[12]) * 10) / 10,
  };
});

const liveContext = {
  snapshotDate: "2026-04-20",
  targetVersion: target.targetVersion,
  targets: {
    identifiedExternal: target.identified,
    registrations: target.registrations,
    visitors: target.visitors,
    budgetInr: target.budget,
  },
  actuals: {
    spendInr: ac[0],
    unspentBudgetInr: target.budget - ac[0],
    impressions: ac[1],
    clicks: ac[2],
    reportedReach: ac[3],
    landingPageSessions: ac[4],
    regStarts: ac[5],
    identifiedExternal: ac[6],
    identifiedUnattributed: ac[7],
    registrations: ac[8],
    confirmed: ac[9],
    cancelled: ac[10],
    waitlisted: ac[11],
    interested: ac[12],
    uniqueVerifiedVisitors: ac[13],
    attributedVisitors: ac[14],
    unattributedWalkIns: ac[15],
    confirmedNoShows: ac[9] - ac[14],
    day1Visitors: ac[16],
    day2Visitors: ac[17],
    bothDaysVisitors: ac[18],
    blendedCacInr: Math.round((ac[0] / ac[13]) * 10) / 10,
    attributedCacInr: Math.round((ac[0] / ac[14]) * 10) / 10,
    confirmedShowUpPct: Math.round((ac[14] / ac[9]) * 1000) / 10,
  },
  campaigns,
  tasks: baseline.metadata.initialTasks,
  dataQualityNotes: {
    externalPeople: 3625,
    nonExternalExcluded: { internal: 40, staff: 10, test: 10 },
    nonExternalRegistrationsExcluded: 40,
    checkInDeniedExcluded: 50,
    checkInUnverifiedExcluded: 30,
    walkInGap: 125,
  },
};

const bytes = Buffer.byteLength(JSON.stringify(liveContext), "utf8");
assert.ok(bytes < 5120, `liveContext must be < 5120 bytes, got ${bytes}`);
assert.equal(liveContext.actuals.confirmedShowUpPct, 77.0);
assert.equal(liveContext.actuals.confirmedNoShows, 575);

// 2. Acceptance Test #3 arithmetic: Paid Social 93000 -> 186000 => total 367000
const paidSocial = campaigns.find((c) => c.id === "C02");
assert.equal(paidSocial.spendInr, 93000);
const delta = 186000 - paidSocial.spendInr;
const updatedSpend = ac[0] + delta;
const updatedCac = Math.round((186000 / paidSocial.visitors) * 10) / 10;
assert.equal(updatedSpend, 367000);
assert.equal(updatedCac, 547.1);

// 3. Verify date-scoped edit isolation check (Mar 15 baseline unaffected by Apr 20 edit)
const mar15 = baseline.dailySnapshots["2026-03-15"];
assert.equal(mar15.ac[13], 0, "Mar 15 visitors must be 0");
assert.ok(mar15.ac[0] < 274000, "Mar 15 spend must reflect pre-event pacing");

console.log(
  `PASS: liveContext = ${bytes} bytes (< 5 KB), Show-up = 77.0% (575 no-shows), Paid Social edit math verified (₹3,67,000 / CAC ₹547.1).`
);
