"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  PlusCircle,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { formatINR } from "@/lib/dataset";
import type { DiagnosticSignal, LiveSnapshotView } from "@/types/growth";

interface OverviewTabProps {
  view: LiveSnapshotView;
  isDark: boolean;
  onCreateTaskFromSignal: (signal: DiagnosticSignal) => void;
  onInvestigateWithAi: (prompt: string) => void;
}

export function OverviewTab({
  view,
  isDark,
  onCreateTaskFromSignal,
  onInvestigateWithAi,
}: OverviewTabProps) {
  const { actuals, targets, campaigns, pacingSeries, signals } = view;

  const axisColor = isDark ? "#94a3b8" : "#475569";
  const gridColor = isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(71, 85, 105, 0.14)";
  const tooltipBg = isDark ? "#0f172a" : "#ffffff";
  const tooltipBorder = isDark ? "#334155" : "#cbd5e1";

  const spendPct = targets.budget > 0 ? (actuals.spend / targets.budget) * 100 : 0;
  const idPct = targets.identified > 0 ? (actuals.identifiedExternal / targets.identified) * 100 : 0;
  const regPct = targets.registrations > 0 ? (actuals.registrations / targets.registrations) * 100 : 0;
  const visPct = targets.visitors > 0 ? (actuals.visitors / targets.visitors) * 100 : 0;

  const directionalSteps = [
    { name: "Impressions", value: actuals.impressions, group: "Anonymous Platform" },
    { name: "Clicks", value: actuals.clicks, group: "Anonymous Platform" },
    { name: "LP Sessions", value: actuals.sessions, group: "Anonymous Platform" },
    { name: "Reg Starts", value: actuals.regStarts, group: "Anonymous Platform" },
  ];

  const personFunnelSteps = [
    { name: "Identified External", value: actuals.identifiedExternal, color: "#3b82f6" },
    { name: "Registered", value: actuals.registrations, color: "#6366f1" },
    { name: "Confirmed", value: actuals.confirmed, color: "#8b5cf6" },
    { name: "Verified Visitors", value: actuals.visitors, color: "#10b981" },
  ];

  const scatterData = campaigns
    .filter((c) => c.cac !== null && c.confirmed > 0)
    .map((c) => ({
      name: c.name,
      id: c.id,
      showUpPct: c.showUpPct,
      cac: c.cac ?? 0,
      visitors: c.visitors,
      spend: c.spend,
      status: c.status,
      fill:
        c.cac !== null && c.cac > 200
          ? "#f43f5e"
          : c.cac !== null && c.cac < 100 && c.showUpPct >= 85
          ? "#10b981"
          : "#3b82f6",
    }));

  const signalStyles: Record<
    DiagnosticSignal["kind"],
    { badge: string; border: string; icon: React.ReactNode }
  > = {
    SCALE: {
      badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
      border: "border-emerald-500/30",
      icon: <TrendingUp className="w-4 h-4 text-emerald-400" />,
    },
    STOP: {
      badge: "bg-rose-500/15 text-rose-400 border-rose-500/30",
      border: "border-rose-500/30",
      icon: <TrendingDown className="w-4 h-4 text-rose-400" />,
    },
    RECOVER: {
      badge: "bg-amber-500/15 text-amber-400 border-amber-500/30",
      border: "border-amber-500/30",
      icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
    },
    WATCH: {
      badge: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
      border: "border-indigo-500/30",
      icon: <Users className="w-4 h-4 text-indigo-400" />,
    },
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          title="Marketing Spend"
          value={formatINR(actuals.spend)}
          subValue={`Goal: ${formatINR(targets.budget)} (${spendPct.toFixed(1)}%)`}
          badge={`${formatINR(view.unspentBudget)} ${view.unspentBudget >= 0 ? "unspent" : "over"}`}
          badgeTone={view.unspentBudget >= 0 ? "neutral" : "danger"}
          icon={<Wallet className="w-4 h-4 text-blue-400" />}
        />
        <KpiCard
          title="Identified External"
          value={actuals.identifiedExternal.toLocaleString("en-IN")}
          subValue={`Goal: ${targets.identified.toLocaleString("en-IN")} (${idPct.toFixed(1)}%)`}
          badge={`${actuals.identifiedUnattributed} unattributed`}
          badgeTone={idPct >= 100 ? "good" : "neutral"}
          icon={<Users className="w-4 h-4 text-sky-400" />}
        />
        <KpiCard
          title="External Registrations"
          value={actuals.registrations.toLocaleString("en-IN")}
          subValue={`Goal: ${targets.registrations.toLocaleString("en-IN")} (${regPct.toFixed(1)}%)`}
          badge={`${actuals.confirmed.toLocaleString("en-IN")} conf · ${actuals.cancelled} canc · ${actuals.waitlisted} wait`}
          badgeTone={regPct >= 95 ? "good" : "warn"}
          icon={<CheckCircle2 className="w-4 h-4 text-indigo-400" />}
        />
        <KpiCard
          title="Verified Visitors"
          value={actuals.visitors.toLocaleString("en-IN")}
          subValue={`Goal: ${targets.visitors.toLocaleString("en-IN")} (${visPct.toFixed(1)}%)`}
          badge={`${actuals.attributedVisitors.toLocaleString("en-IN")} attr + ${actuals.walkIns} walk-ins`}
          badgeTone={visPct >= 100 ? "good" : "warn"}
          icon={<ArrowUpRight className="w-4 h-4 text-emerald-400" />}
        />
        <KpiCard
          title="Blended CAC"
          value={view.blendedCac !== null ? `₹${view.blendedCac.toFixed(1)}` : "—"}
          subValue={`Spend / ${actuals.visitors.toLocaleString("en-IN")} verified visitors`}
          badge={`D1 ${actuals.day1Visitors} · D2 ${actuals.day2Visitors} · Both ${actuals.bothDaysVisitors}`}
          badgeTone="neutral"
          icon={<Wallet className="w-4 h-4 text-violet-400" />}
        />
        <KpiCard
          title="Show-Up Rate"
          value={`${view.overallShowUpPct.toFixed(1)}%`}
          subValue={`${actuals.visitors.toLocaleString("en-IN")} visitors / ${actuals.confirmed.toLocaleString("en-IN")} confirmed`}
          badge={`${Math.max(0, actuals.confirmed - actuals.visitors)} net gap`}
          badgeTone={view.overallShowUpPct >= 80 ? "good" : "warn"}
          icon={<TrendingUp className="w-4 h-4 text-teal-400" />}
        />
      </div>

      {/* Funnel + Channel Efficiency */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Directional Growth Funnel */}
        <div
          className="xl:col-span-7 rounded-xl border p-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold">Directional Growth Funnel</h2>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Top-of-funnel platform counts are directional (not deduplicated people); bottom stages are external person-level counts.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
              +{actuals.walkIns} Unattributed Walk-ins Included in Visitors
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Anonymous Platform Stage */}
            <div
              className="rounded-lg border p-3.5"
              style={{
                backgroundColor: "var(--bg-surface-2)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Directional · Anonymous Platform
                </span>
                <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  Reach: {actuals.reach.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="space-y-3">
                {directionalSteps.map((step, idx) => {
                  const maxVal = Math.max(1, directionalSteps[0].value);
                  const pct = Math.max(4, (step.value / maxVal) * 100);
                  const prevVal = idx > 0 ? directionalSteps[idx - 1].value : null;
                  const stepConv = prevVal && prevVal > 0 ? ((step.value / prevVal) * 100).toFixed(1) : null;
                  return (
                    <div key={step.name}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">{step.name}</span>
                        <span>
                          <span className="font-semibold">{step.value.toLocaleString("en-IN")}</span>
                          {stepConv && (
                            <span className="ml-1.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                              ({stepConv}%)
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-700/30 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500/80 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Person-Level External Stage */}
            <div
              className="rounded-lg border p-3.5"
              style={{
                backgroundColor: "var(--bg-surface-2)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  External Person-Level Funnel
                </span>
                <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  {actuals.attributedVisitors.toLocaleString("en-IN")} attr + {actuals.walkIns} walk-in
                </span>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={personFunnelSteps}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={118}
                      tick={{ fill: axisColor, fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                      formatter={(val: unknown) => [Number(val).toLocaleString("en-IN"), "External People"]}
                    />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                      {personFunnelSteps.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                <span>Confirmed: {actuals.confirmed.toLocaleString("en-IN")}</span>
                <span>·</span>
                <span>Cancelled: {actuals.cancelled}</span>
                <span>·</span>
                <span>Waitlisted: {actuals.waitlisted}</span>
                <span>·</span>
                <span>Interested: {actuals.interested}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Channel Efficiency Matrix */}
        <div
          className="xl:col-span-5 rounded-xl border p-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="mb-3">
            <h2 className="text-base font-semibold">Channel Efficiency Matrix</h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Confirmed-to-Visitor Show-up % (X) vs. CAC ₹ (Y). Bottom-right = Scale zone.
            </p>
          </div>
          <div className="h-64">
            {scatterData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm" style={{ color: "var(--text-secondary)" }}>
                No check-ins recorded yet as of {view.asOfDate}.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 12, right: 16, bottom: 16, left: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis
                    type="number"
                    dataKey="showUpPct"
                    name="Show-up %"
                    domain={[45, 100]}
                    unit="%"
                    tick={{ fill: axisColor, fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="cac"
                    name="CAC"
                    unit="₹"
                    tick={{ fill: axisColor, fontSize: 11 }}
                  />
                  <ZAxis type="number" dataKey="visitors" range={[90, 420]} name="Visitors" />
                  <ReferenceLine y={200} stroke="#f43f5e" strokeDasharray="4 4" label={{ value: "₹200 Cut", fill: "#f43f5e", fontSize: 10 }} />
                  <ReferenceLine x={85} stroke="#10b981" strokeDasharray="4 4" label={{ value: "85% Scale", fill: "#10b981", fontSize: 10 }} />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div
                          className="rounded-lg border px-3 py-2 text-xs shadow-lg"
                          style={{ backgroundColor: tooltipBg, borderColor: tooltipBorder }}
                        >
                          <div className="font-semibold mb-1">{d.name}</div>
                          <div>CAC: ₹{d.cac.toFixed(1)}</div>
                          <div>Show-up: {d.showUpPct.toFixed(1)}%</div>
                          <div>Visitors: {d.visitors}</div>
                          <div>Spend: {formatINR(d.spend)}</div>
                        </div>
                      );
                    }}
                  />
                  <Scatter data={scatterData} name="Campaigns">
                    {scatterData.map((entry) => (
                      <Cell key={entry.id} fill={entry.fill} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px]" style={{ color: "var(--text-secondary)" }}>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Scale (CAC &lt; ₹100, Show-up ≥ 85%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> Core / Watch
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Cut / Pivot (CAC &gt; ₹200)
            </span>
          </div>
        </div>
      </div>

      {/* Daily Pacing Chart */}
      <div
        className="rounded-xl border p-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold">Daily Pacing: Marketing Spend & External Registrations</h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Strictly bounded up to {view.asOfDate} (IST). Vertical line marks the March 15 target revision.
            </p>
          </div>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={pacingSeries} margin={{ top: 10, right: 20, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis
                dataKey="date"
                tick={{ fill: axisColor, fontSize: 11 }}
                tickFormatter={(v: string) => v.slice(5)}
                minTickGap={18}
              />
              <YAxis yAxisId="left" tick={{ fill: axisColor, fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: axisColor, fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  borderColor: tooltipBorder,
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                formatter={(val: unknown, name: unknown) => {
                  const n = String(name);
                  if (n.includes("Spend")) return [formatINR(Number(val)), n];
                  return [Number(val).toLocaleString("en-IN"), n];
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              {view.asOfDate >= "2025-03-15" && (
                <ReferenceLine
                  yAxisId="left"
                  x="2025-03-15"
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{ value: "Mar 15 Plan Revised", fill: "#f59e0b", fontSize: 11, position: "top" }}
                />
              )}
              <Bar
                yAxisId="left"
                dataKey="dailySpend"
                name="Daily Spend (₹)"
                fill="#3b82f6"
                fillOpacity={0.65}
                radius={[3, 3, 0, 0]}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="dailyRegistrations"
                name="Daily External Registrations"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Automated Diagnostic Signals */}
      <div
        className="rounded-xl border p-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold">Automated Diagnostic Signals (Scale / Pivot / Kill)</h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Live rules computed from current campaign CAC, show-up rates, and non-confirmed funnel drop-offs.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {signals.map((sig) => {
            const st = signalStyles[sig.kind];
            return (
              <div
                key={sig.id}
                className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${st.border}`}
                style={{ backgroundColor: "var(--bg-surface-2)" }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      {st.icon}
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${st.badge}`}>
                        {sig.kind}
                      </span>
                      <h3 className="text-sm font-semibold">{sig.title}</h3>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed mb-2" style={{ color: "var(--text-secondary)" }}>
                    {sig.detail}
                  </p>
                  <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded bg-slate-500/10">
                    {sig.metricBadge}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: "var(--border-subtle)" }}>
                  <button
                    type="button"
                    onClick={() => onCreateTaskFromSignal(sig)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 text-xs font-medium transition cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    Create Action Task
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onInvestigateWithAi(
                        `Analyze ${sig.campaignName}: ${sig.detail} What concrete steps and budget adjustments do you recommend?`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-slate-500/10 transition cursor-pointer"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <Bot className="w-3.5 h-3.5 text-violet-400" />
                    Investigate with AI
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subValue,
  badge,
  badgeTone,
  icon,
}: {
  title: string;
  value: string;
  subValue: string;
  badge: string;
  badgeTone: "good" | "warn" | "danger" | "neutral";
  icon: React.ReactNode;
}) {
  const badgeColor =
    badgeTone === "good"
      ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
      : badgeTone === "warn"
      ? "text-amber-400 bg-amber-500/10 border-amber-500/20"
      : badgeTone === "danger"
      ? "text-rose-400 bg-rose-500/10 border-rose-500/20"
      : "text-sky-400 bg-sky-500/10 border-sky-500/20";

  return (
    <div
      className="rounded-xl border p-4 flex flex-col justify-between gap-2"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
          {title}
        </span>
        {icon}
      </div>
      <div className="text-2xl font-bold tracking-tight">{value}</div>
      <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
        {subValue}
      </div>
      <div className={`text-[11px] font-medium px-2 py-0.5 rounded border w-fit ${badgeColor}`}>
        {badge}
      </div>
    </div>
  );
}
