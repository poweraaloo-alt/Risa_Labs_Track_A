import type {
  CampaignRow,
  DiagnosticSignal,
  SnapshotActuals,
  TargetPlan,
} from "@/types/growth";

/**
 * Rule-based Scale / Pivot / Kill diagnostic signals computed dynamically from live metrics.
 * Evaluates post-event show-up + CAC when visitors > 0, and pre-event cost-per-confirmed + pacing before event days.
 */
export function computeDiagnosticSignals(
  campaigns: CampaignRow[],
  actuals: SnapshotActuals,
  targets: TargetPlan,
  asOfDate: string
): DiagnosticSignal[] {
  const signals: DiagnosticSignal[] = [];
  const hasEventCheckIns = actuals.visitors > 0 || asOfDate >= "2025-04-12";

  for (const c of campaigns) {
    if (c.status === "Stopped") continue;

    if (hasEventCheckIns) {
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
    } else if (c.spend > 0) {
      // Pre-event pacing diagnostics (Cost per Confirmed Registration & Confirmation Rate)
      const cpcr = c.confirmed > 0 ? c.spend / c.confirmed : null;
      if (cpcr !== null && cpcr > 150) {
        signals.push({
          id: `sig-pre-stop-${c.id}`,
          kind: "STOP",
          title: `High Pre-Event CPCR on ${c.name}`,
          detail: `As of ${asOfDate} (pre-event), ${c.name} has spent ₹${c.spend.toLocaleString("en-IN")} for ${c.confirmed} confirmed registrants (₹${cpcr.toFixed(1)} cost/confirmed). Tighten targeting before event day.`,
          metricBadge: `CPCR ₹${cpcr.toFixed(1)} · ${c.regToConfirmedPct.toFixed(1)}% reg→conf`,
          campaignId: c.id,
          campaignName: c.name,
          suggestedOwner: c.owner,
          suggestedTaskTitle: `Cap ${c.name} spend before event day and audit lead quality`,
          suggestedPriority: "High",
        });
      } else if (cpcr !== null && cpcr < 85 && c.regToConfirmedPct >= 85 && c.confirmed >= 40) {
        signals.push({
          id: `sig-pre-scale-${c.id}`,
          kind: "SCALE",
          title: `Scale Pre-Event Winner: ${c.name}`,
          detail: `As of ${asOfDate}, ${c.name} converts ${c.regToConfirmedPct.toFixed(1)}% of registrations to confirmed at ₹${cpcr.toFixed(1)} cost/confirmed.`,
          metricBadge: `CPCR ₹${cpcr.toFixed(1)} · ${c.confirmed} confirmed`,
          campaignId: c.id,
          campaignName: c.name,
          suggestedOwner: c.owner,
          suggestedTaskTitle: `Accelerate ${c.name} budget allocation ahead of event`,
          suggestedPriority: "High",
        });
      }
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

  const confirmedNoShows = Math.max(0, actuals.confirmed - actuals.attributedVisitors);
  const visitorGap = targets.visitors - actuals.visitors;
  if (hasEventCheckIns && visitorGap > 0) {
    signals.push({
      id: "sig-watch-gap",
      kind: "WATCH",
      title: `Goal Shortfall: ${visitorGap.toLocaleString("en-IN")} Visitors Below Revised Plan`,
      detail: `Verified external attendance reached ${actuals.visitors.toLocaleString("en-IN")} (${actuals.attributedVisitors.toLocaleString("en-IN")} attributed + ${actuals.walkIns} walk-ins) vs ${targets.visitors.toLocaleString("en-IN")} target, with ${confirmedNoShows} confirmed no-shows and ₹${Math.max(0, targets.budget - actuals.spend).toLocaleString("en-IN")} unspent budget.`,
      metricBadge: `${confirmedNoShows} no-shows · +${actuals.walkIns} walk-ins · ₹${Math.max(0, targets.budget - actuals.spend).toLocaleString("en-IN")} unspent`,
      campaignId: "C01",
      campaignName: "Campus Ambassadors",
      suggestedOwner: "Meera Iyer",
      suggestedTaskTitle: "Instrument walk-in gate QR attribution & deploy unspent budget reserve",
      suggestedPriority: "Medium",
    });
  } else if (!hasEventCheckIns && actuals.registrations < targets.registrations) {
    const regGap = targets.registrations - actuals.registrations;
    signals.push({
      id: "sig-watch-pacing",
      kind: "WATCH",
      title: `Pre-Event Pacing: ${regGap.toLocaleString("en-IN")} Registrations Needed to Hit Goal`,
      detail: `As of ${asOfDate}, ${actuals.registrations.toLocaleString("en-IN")} / ${targets.registrations.toLocaleString("en-IN")} external registrations logged (${((actuals.registrations / targets.registrations) * 100).toFixed(1)}%) with ₹${Math.max(0, targets.budget - actuals.spend).toLocaleString("en-IN")} budget remaining under ${targets.targetVersion}.`,
      metricBadge: `${actuals.confirmed} confirmed · ₹${Math.max(0, targets.budget - actuals.spend).toLocaleString("en-IN")} remaining`,
      campaignId: "C04",
      campaignName: "College Partnerships",
      suggestedOwner: "Meera Iyer",
      suggestedTaskTitle: "Deploy remaining pre-event budget into high-confirmation college chapters",
      suggestedPriority: "Medium",
    });
  }

  return signals;
}
