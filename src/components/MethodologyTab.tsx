"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Database, ShieldCheck } from "lucide-react";
import { getBaselineMetadata } from "@/lib/dataset";

export function MethodologyTab() {
  const meta = getBaselineMetadata();
  const dq = meta.dataQuality;

  const dedupRows = [
    { sheet: "Daily Marketing", ...dq.deduplication.dailyMarketing },
    { sheet: "People", ...dq.deduplication.people },
    { sheet: "Interest and Engagement", ...dq.deduplication.interestEngagement },
    { sheet: "Registrations", ...dq.deduplication.registrations },
    { sheet: "Registration History", ...dq.deduplication.registrationHistory },
    { sheet: "Check-ins", ...dq.deduplication.checkIns },
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div
        className="rounded-xl border p-5"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center gap-2 mb-2">
          <Database className="w-5 h-5 text-blue-400" />
          <h2 className="text-lg font-semibold">Data Pipeline, Integrity Rules & Methodology</h2>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          All metrics are pre-aggregated at build time from all <strong>{dq.sheetsParsed} sheets</strong> of{" "}
          <code>Attendee Dataset.xlsx</code> into a compact <code>baseline.json</code> snapshot index covering{" "}
          <strong>{meta.historyStart}</strong> to <strong>{meta.historyEnd}</strong> ({meta.timezone}).
          Raw row tables are never exposed to the browser or AI payload.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {dq.sheetNames.map((s) => (
            <span
              key={s}
              className="text-xs px-2.5 py-1 rounded-md border font-mono"
              style={{ backgroundColor: "var(--bg-surface-2)", borderColor: "var(--border-subtle)" }}
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Deduplication & Audience Filtering */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          className="rounded-xl border p-5"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h3 className="text-base font-semibold">1. Retry Record Deduplication</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead
                className="border-b uppercase text-[11px]"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
              >
                <tr>
                  <th className="py-2 pr-3">Sheet</th>
                  <th className="py-2 pr-3">Key</th>
                  <th className="py-2 pr-3 text-right">Raw</th>
                  <th className="py-2 pr-3 text-right">Unique</th>
                  <th className="py-2 text-right">Removed</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {dedupRows.map((r) => (
                  <tr key={r.sheet}>
                    <td className="py-2 pr-3 font-medium">{r.sheet}</td>
                    <td className="py-2 pr-3 font-mono text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      {r.key}
                    </td>
                    <td className="py-2 pr-3 text-right">{r.raw.toLocaleString("en-IN")}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{r.unique.toLocaleString("en-IN")}</td>
                    <td className="py-2 text-right text-amber-400 font-semibold">{r.removed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div
          className="rounded-xl border p-5 space-y-4"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-sky-400" />
            <h3 className="text-base font-semibold">2. External Audience & Check-in Filtering</h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <QualityTile label="External People" value={dq.personTypes.external ?? 0} tone="good" />
            <QualityTile label="Internal Excluded" value={dq.personTypes.internal ?? 0} tone="warn" />
            <QualityTile label="Staff Excluded" value={dq.personTypes.staff ?? 0} tone="warn" />
            <QualityTile label="Test Excluded" value={dq.personTypes.test ?? 0} tone="warn" />
          </div>

          <div
            className="rounded-lg border p-3.5 text-xs space-y-1.5"
            style={{ backgroundColor: "var(--bg-surface-2)", borderColor: "var(--border-subtle)" }}
          >
            <div>
              • <strong>Non-External Registrations Excluded:</strong>{" "}
              {dq.nonExternalRegistrationsExcluded} rows (leaving exactly <strong>2,800</strong> external registrations).
            </div>
            <div>
              • <strong>Qualifying Visitor Definition:</strong> Distinct external <code>person_id</code> in{" "}
              <code>Check-ins</code> where <code>result === &quot;admitted&quot;</code> AND{" "}
              <code>verification === &quot;verified&quot;</code>.
            </div>
            <div>
              • <strong>Check-ins Excluded:</strong>{" "}
              {dq.checkInExclusions.deniedExcluded} denied +{" "}
              {dq.checkInExclusions.unverifiedOrPendingExcluded} pending/unverified +{" "}
              {dq.checkInExclusions.nonExternalExcluded} non-external rows.
            </div>
          </div>
        </div>
      </div>

      {/* Time-Travel & Limitations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          className="rounded-xl border p-5 space-y-2.5 text-xs leading-relaxed"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <h3 className="text-base font-semibold">3. IST Time-Travel Snapshot Rules</h3>
          <p style={{ color: "var(--text-secondary)" }}>
            Every selected <code>asOfDate</code> evaluates at <strong>23:59:59+05:30</strong> (Asia/Kolkata) with strict zero future leakage:
          </p>
          <ul className="list-disc pl-5 space-y-1" style={{ color: "var(--text-secondary)" }}>
            <li>
              <strong>Targets:</strong> Latest version with <code>effective_at &lt;= asOfDate</code> (Launch Plan Jan 15 → Revised Plan Mar 15).
            </li>
            <li>
              <strong>Daily Marketing:</strong> Cumulative rows with <code>activity_date &lt;= asOfDate</code>.
            </li>
            <li>
              <strong>People & Registrations:</strong> Cumulative rows with <code>first_seen_at</code> / <code>registered_at &lt;= asOfDate</code>.
            </li>
            <li>
              <strong>Registration History:</strong> Latest full-state row per eligible <code>registration_id</code> where <code>effective_at &lt;= asOfDate</code>.
            </li>
            <li>
              <strong>Check-ins:</strong> Qualifying admitted &amp; verified external check-ins with <code>occurred_at &lt;= asOfDate</code>.
            </li>
          </ul>
        </div>

        <div
          className="rounded-xl border p-5 space-y-2.5 text-xs leading-relaxed"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400" />
            <h3 className="text-base font-semibold">4. Caveats & Known Dataset Limitations</h3>
          </div>
          <ul className="list-disc pl-5 space-y-1.5" style={{ color: "var(--text-secondary)" }}>
            <li>
              <strong>Directional Top-of-Funnel:</strong> Summed <code>impressions</code>, <code>clicks</code>, and{" "}
              <code>reported_reach</code> are platform-level counts, not globally deduplicated people.
            </li>
            <li>
              <strong>125 Unattributed Walk-ins Gap:</strong> Campaign-attributed visitors sum to{" "}
              <strong>1,925</strong> while total unique verified external visitors is <strong>2,050</strong>. The{" "}
              <strong>125 walk-ins</strong> have null <code>campaign_id</code>/<code>registration_id</code> and are never force-reconciled.
            </li>
            <li>
              <strong>Unsupported Questions:</strong> The dataset does not contain creative-level ad/Reel metrics, email open-rate causality, sponsor activation uplift, attendee college/demographic profiles, NPS scores, or post-event retention.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function QualityTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "good" | "warn";
}) {
  return (
    <div
      className="rounded-lg border p-3"
      style={{ backgroundColor: "var(--bg-surface-2)", borderColor: "var(--border-subtle)" }}
    >
      <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
        {label}
      </div>
      <div
        className={`text-lg font-bold mt-0.5 ${
          tone === "good" ? "text-emerald-400" : "text-amber-400"
        }`}
      >
        {value.toLocaleString("en-IN")}
      </div>
    </div>
  );
}
