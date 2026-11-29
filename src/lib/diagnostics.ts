import type {
  CampaignRow,
  CampaignStatus,
  DiagnosticSignal,
  SnapshotActuals,
  TargetPlan,
} from "@/types/growth";

/**
 * Rule-based Scale / Pivot / Kill diagnostic signals computed dynamically from live metrics.
 */
export function computeDiagnosticSignals(
  campaigns: CampaignRow[],
  actuals: SnapshotActuals,
  targets: TargetPlan,
  asOfDate: string
): DiagnosticSignal[] {
  const signals: DiagnosticSignal[] = [];

  for (const c of campaigns) {
    if (c.status === "Stopped") continue;
    const isHighCac = c.cac !== null && c.cac > 200;
    const isLowShowUp = c.confirmed >= 20 && c.showUpPct < 65;

    if (isHighCac || isLowShowUp) {
      const lostConfirmed = Math.max(0, c.confirmed - c.visitors);
      signals.push({
        id: `sig-stop-${c.id}`,
        kind: "STOP",
        title: `Cut / Pivot ${c.name}`,
        detail: `${c.name} has ${
          c.cac !== null ? `CAC ₹${c.cac.toFixed(1)}` : "high cost"
        } and ${c.showUpPct.toFixed(1)}% show-up (${lostConfirmed} confirmed no-shows). Reallocate remaining spend to higher-converting channels.`,
        metricBadge: `CAC ₹${c.cac !== null ? c.cac.toFixed(1) : "—"} · ${c.showUpPct.toFixed(1)}% show-up`,
        campaignId: c.id,
        campaignName: c.name,
        suggestedOwner: c.owner,
        suggestedTaskTitle: `Cap ${c.name} spend and shift budget to top-converting channels`,
        suggestedPriority: "High",
      });
    } else if (
      c.cac !== null &&
      c.cac < 100 &&
      c.showUpPct >= 85 &&
      c.visitors >= 50
    ) {
      signals.push({
        id: `sig-scale-${c.id}`,
        kind: "SCALE",
        title: `Scale ${c.name}`,
        detail: `Top efficiency tier: ₹${c.cac.toFixed(1)} CAC with ${c.showUpPct.toFixed(1)}% confirmed-to-visitor conversion (${c.visitors} verified visitors).`,
        metricBadge: `CAC ₹${c.cac.toFixed(1)} · ${c.showUpPct.toFixed(1)}% show-up`,
        campaignId: c.id,
        campaignName: c.name,
        suggestedOwner: c.owner,
        suggestedTaskTitle: `Scale ${c.name} allocation to capture high-intent visitors`,
        suggestedPriority: "High",
      });
    }
  }

  const recoverable = actuals.cancelled + actuals.waitlisted + actuals.interested;
  if (recoverable > 0) {
    signals.push({
      id: "sig-recover-funnel",
      kind: "RECOVER",
      title: `Recover ${recoverable.toLocaleString("en-IN")} Non-Confirmed Registrants`,
      detail: `${actuals.waitlisted} waitlisted, ${actuals.interested} interested, and ${actuals.cancelled} cancelled external registrants can be targeted via automated confirmation & reminder workflows.`,
      metricBadge: `${actuals.waitlisted} waitlisted · ${actuals.interested} interested · ${actuals.cancelled} cancelled`,
      campaignId: "C05",
      campaignName: "Student Referrals",
      suggestedOwner: "Dev Malhotra",
      suggestedTaskTitle: `Run confirmation recovery campaign for ${actuals.waitlisted} waitlisted & ${actuals.interested} interested leads`,
      suggestedPriority: "High",
    });
  }

  const visitorGap = targets.visitors - actuals.visitors;
  if (visitorGap > 0 && asOfDate >= "2025-04-12") {
    signals.push({
      id: "sig-watch-gap",
      kind: "WATCH",
      title: `Goal Shortfall: ${visitorGap.toLocaleString("en-IN")} Visitors Below Revised Plan`,
      detail: `Verified external attendance reached ${actuals.visitors.toLocaleString("en-IN")} vs ${targets.visitors.toLocaleString("en-IN")} target (${((actuals.visitors / targets.visitors) * 100).toFixed(1)}%), despite ₹${Math.max(0, targets.budget - actuals.spend).toLocaleString("en-IN")} unspent budget and ${actuals.walkIns} unattributed walk-ins.`,
      metricBadge: `${actuals.walkIns} walk-ins · ₹${Math.max(0, targets.budget - actuals.spend).toLocaleString("en-IN")} unspent`,
      campaignId: "C01",
      campaignName: "Campus Ambassadors",
      suggestedOwner: "Meera Iyer",
      suggestedTaskTitle: "Instrument walk-in gate QR attribution & deploy unspent budget reserve",
      suggestedPriority: "Medium",
    });
  }

  return signals;
}
