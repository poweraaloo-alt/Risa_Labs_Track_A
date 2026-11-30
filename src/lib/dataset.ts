import baselineRaw from "@/data/baseline.json";
import { computeDiagnosticSignals } from "@/lib/diagnostics";
import type {
  CampaignEdit,
  CampaignMeta,
  CampaignRow,
  CampaignStatus,
  CustomCampaign,
  DailyPacingPoint,
  LiveContextPayload,
  LiveSnapshotView,
  PersistedState,
  SnapshotActuals,
  TargetPlan,
  TaskItem,
} from "@/types/growth";

interface RawSnapshot {
  ti: number;
  ac: number[];
  c: Record<string, number[]>;
}

interface BaselineFile {
  metadata: {
    eventName: string;
    historyStart: string;
    historyEnd: string;
    eventStartsAt: string;
    eventEndsAt: string;
    timezone: string;
    currency: string;
    fictional: boolean;
    targets: TargetPlan[];
    campaigns: CampaignMeta[];
    dataQuality: {
      sheetsParsed: number;
      sheetNames: string[];
      deduplication: Record<
        string,
        { raw: number; unique: number; removed: number; key: string }
      >;
      personTypes: Record<string, number>;
      nonExternalRegistrationsExcluded: number;
      checkInExclusions: Record<string, number>;
      externalEngagementEvents: Record<string, number>;
    };
    initialTasks: TaskItem[];
  };
  dailySnapshots: Record<string, RawSnapshot>;
  dailyMarketing: Array<[string, string, number, number, number, number, number, number]>;
}

const baseline = baselineRaw as unknown as BaselineFile;

export const STORAGE_KEY = "risa_growth_center_track_a_v2";
export const SCHEMA_VERSION = 2;
export const DEFAULT_AS_OF_DATE = baseline.metadata.historyEnd; // 2025-04-20

export const QUICK_SNAPSHOT_PILLS = [
  { date: "2025-02-15", label: "Feb 15 (Launch Plan)" },
  { date: "2025-03-15", label: "Mar 15 (Plan Revised)" },
  { date: "2025-04-11", label: "Apr 11 (Pre-Event)" },
  { date: "2025-04-20", label: "Apr 20 (Final)" },
] as const;

export function getBaselineMetadata() {
  return baseline.metadata;
}

export function getInitialPersistedState(): PersistedState {
  return {
    schemaVersion: SCHEMA_VERSION,
    asOfDate: DEFAULT_AS_OF_DATE,
    campaignEditsByDate: {},
    customCampaignsByDate: {},
    deletedCampaignIdsByDate: {},
    tasks: baseline.metadata.initialTasks.map((t) => ({ ...t })),
    chatMessages: [],
  };
}

function decodeActuals(ac: number[]): SnapshotActuals {
  return {
    spend: ac[0] ?? 0,
    impressions: ac[1] ?? 0,
    clicks: ac[2] ?? 0,
    reach: ac[3] ?? 0,
    sessions: ac[4] ?? 0,
    regStarts: ac[5] ?? 0,
    identifiedExternal: ac[6] ?? 0,
    identifiedUnattributed: ac[7] ?? 0,
    registrations: ac[8] ?? 0,
    confirmed: ac[9] ?? 0,
    cancelled: ac[10] ?? 0,
    waitlisted: ac[11] ?? 0,
    interested: ac[12] ?? 0,
    visitors: ac[13] ?? 0,
    attributedVisitors: ac[14] ?? 0,
    walkIns: ac[15] ?? 0,
    day1Visitors: ac[16] ?? 0,
    day2Visitors: ac[17] ?? 0,
    bothDaysVisitors: ac[18] ?? 0,
  };
}

function getDefaultCampaignStatus(
  cac: number | null,
  showUpPct: number,
  visitors: number
): CampaignStatus {
  if (cac !== null && cac < 100 && showUpPct >= 85 && visitors >= 50) {
    return "Scaling";
  }
  return "Active";
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function buildLiveSnapshotView(state: PersistedState): LiveSnapshotView {
  const availableDates = Object.keys(baseline.dailySnapshots).sort();
  const safeDate = baseline.dailySnapshots[state.asOfDate]
    ? state.asOfDate
    : availableDates[availableDates.length - 1];

  const rawSnap = baseline.dailySnapshots[safeDate];
  const targetPlan = baseline.metadata.targets[rawSnap.ti] ?? baseline.metadata.targets[0];
  const baseActuals = decodeActuals(rawSnap.ac);

  const dateEdits = state.campaignEditsByDate[safeDate] ?? {};
  const dateCustom = state.customCampaignsByDate[safeDate] ?? [];
  const deletedSet = new Set(state.deletedCampaignIdsByDate[safeDate] ?? []);

  let deltaSpend = 0;
  let deltaRegs = 0;
  let deltaConfirmed = 0;
  let deltaVisitors = 0;

  const campaigns: CampaignRow[] = [];

  for (const meta of baseline.metadata.campaigns) {
    const arr = rawSnap.c[meta.id] ?? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const baseSpend = arr[0] ?? 0;
    const baseRegs = arr[7] ?? 0;
    const baseConfirmed = arr[8] ?? 0;
    const baseVisitors = arr[12] ?? 0;

    if (deletedSet.has(meta.id)) {
      deltaSpend -= baseSpend;
      deltaRegs -= baseRegs;
      deltaConfirmed -= baseConfirmed;
      deltaVisitors -= baseVisitors;
      continue;
    }

    const edit: CampaignEdit | undefined = dateEdits[meta.id];
    const spend = edit?.spend !== undefined ? edit.spend : baseSpend;
    const registrations = edit?.registrations !== undefined ? edit.registrations : baseRegs;
    const confirmed = edit?.confirmed !== undefined ? edit.confirmed : baseConfirmed;
    const visitors = edit?.visitors !== undefined ? edit.visitors : baseVisitors;

    deltaSpend += spend - baseSpend;
    deltaRegs += registrations - baseRegs;
    deltaConfirmed += confirmed - baseConfirmed;
    deltaVisitors += visitors - baseVisitors;

    const showUpPct = confirmed > 0 ? round1((visitors / confirmed) * 100) : 0;
    const cac = visitors > 0 ? round1(spend / visitors) : null;
    const regToConfirmedPct = registrations > 0 ? round1((confirmed / registrations) * 100) : 0;
    const defaultStatus = getDefaultCampaignStatus(cac, showUpPct, visitors);

    campaigns.push({
      id: meta.id,
      name: edit?.name ?? meta.name,
      channel: edit?.channel ?? meta.channel,
      owner: edit?.owner ?? meta.owner,
      status: edit?.status ?? defaultStatus,
      isCustom: false,
      spend,
      budgetAllocation: edit?.budgetAllocation ?? baseSpend,
      impressions: arr[1] ?? 0,
      clicks: arr[2] ?? 0,
      reach: arr[3] ?? 0,
      sessions: arr[4] ?? 0,
      regStarts: arr[5] ?? 0,
      identified: arr[6] ?? 0,
      registrations,
      confirmed,
      cancelled: arr[9] ?? 0,
      waitlisted: arr[10] ?? 0,
      interested: arr[11] ?? 0,
      visitors,
      showUpPct,
      cac,
      regToConfirmedPct,
    });
  }

  for (const custom of dateCustom) {
    if (deletedSet.has(custom.id)) continue;
    const edit = dateEdits[custom.id];
    const spend = edit?.spend ?? custom.spend;
    const registrations = edit?.registrations ?? custom.registrations;
    const confirmed = edit?.confirmed ?? custom.confirmed;
    const visitors = edit?.visitors ?? custom.visitors;

    deltaSpend += spend;
    deltaRegs += registrations;
    deltaConfirmed += confirmed;
    deltaVisitors += visitors;

    const showUpPct = confirmed > 0 ? round1((visitors / confirmed) * 100) : 0;
    const cac = visitors > 0 ? round1(spend / visitors) : null;
    const regToConfirmedPct = registrations > 0 ? round1((confirmed / registrations) * 100) : 0;

    campaigns.push({
      id: custom.id,
      name: edit?.name ?? custom.name,
      channel: edit?.channel ?? custom.channel,
      owner: edit?.owner ?? custom.owner,
      status: edit?.status ?? custom.status,
      isCustom: true,
      spend,
      budgetAllocation: edit?.budgetAllocation ?? custom.budgetAllocation,
      impressions: 0,
      clicks: 0,
      reach: 0,
      sessions: 0,
      regStarts: 0,
      identified: registrations,
      registrations,
      confirmed,
      cancelled: 0,
      waitlisted: 0,
      interested: 0,
      visitors,
      showUpPct,
      cac,
      regToConfirmedPct,
    });
  }

  const spend = Math.max(0, baseActuals.spend + deltaSpend);
  const registrations = Math.max(0, baseActuals.registrations + deltaRegs);
  const confirmed = Math.max(0, baseActuals.confirmed + deltaConfirmed);
  const attributedVisitors = Math.max(0, baseActuals.attributedVisitors + deltaVisitors);
  const visitors = Math.max(0, attributedVisitors + baseActuals.walkIns);

  const actuals: SnapshotActuals = {
    ...baseActuals,
    spend,
    registrations,
    confirmed,
    attributedVisitors,
    visitors,
  };

  const blendedCac = visitors > 0 ? round1(spend / visitors) : null;
  const attributedCac = attributedVisitors > 0 ? round1(spend / attributedVisitors) : null;
  // Confirmed Show-Up Rate strictly divides campaign-attributed visitors by confirmed registrations (excludes unattributed walk-ins)
  const overallShowUpPct = confirmed > 0 ? round1((attributedVisitors / confirmed) * 100) : 0;
  const confirmedNoShows = Math.max(0, confirmed - attributedVisitors);
  const unspentBudget = targetPlan.budget - spend;

  // Build daily pacing series up to safeDate
  const dailySpendByDate: Record<string, number> = {};
  for (const row of baseline.dailyMarketing) {
    const d = row[0];
    if (d <= safeDate) {
      dailySpendByDate[d] = (dailySpendByDate[d] ?? 0) + row[2];
    }
  }

  const pacingSeries: DailyPacingPoint[] = [];
  let prevRegs = 0;
  for (const d of availableDates) {
    if (d > safeDate) break;
    const snap = baseline.dailySnapshots[d];
    const snapAc = decodeActuals(snap.ac);
    const dailyRegs = Math.max(0, snapAc.registrations - prevRegs);
    prevRegs = snapAc.registrations;
    pacingSeries.push({
      date: d,
      dailySpend: dailySpendByDate[d] ?? 0,
      cumulativeSpend: snapAc.spend,
      dailyRegistrations: dailyRegs,
      cumulativeRegistrations: snapAc.registrations,
      cumulativeVisitors: snapAc.visitors,
    });
  }

  const signals = computeDiagnosticSignals(campaigns, actuals, targetPlan, safeDate);

  return {
    asOfDate: safeDate,
    targetVersion: targetPlan.targetVersion,
    targets: targetPlan,
    actuals,
    campaigns,
    blendedCac,
    attributedCac,
    overallShowUpPct,
    confirmedNoShows,
    unspentBudget,
    pacingSeries,
    signals,
  };
}

export function buildLiveContextPayload(
  view: LiveSnapshotView,
  tasks: TaskItem[]
): LiveContextPayload {
  const dq = baseline.metadata.dataQuality;
  return {
    snapshotDate: view.asOfDate,
    targetVersion: view.targetVersion,
    targets: {
      identifiedExternal: view.targets.identified,
      registrations: view.targets.registrations,
      visitors: view.targets.visitors,
      budgetInr: view.targets.budget,
    },
    actuals: {
      spendInr: view.actuals.spend,
      unspentBudgetInr: view.unspentBudget,
      impressions: view.actuals.impressions,
      clicks: view.actuals.clicks,
      reportedReach: view.actuals.reach,
      landingPageSessions: view.actuals.sessions,
      regStarts: view.actuals.regStarts,
      identifiedExternal: view.actuals.identifiedExternal,
      identifiedUnattributed: view.actuals.identifiedUnattributed,
      registrations: view.actuals.registrations,
      confirmed: view.actuals.confirmed,
      cancelled: view.actuals.cancelled,
      waitlisted: view.actuals.waitlisted,
      interested: view.actuals.interested,
      uniqueVerifiedVisitors: view.actuals.visitors,
      attributedVisitors: view.actuals.attributedVisitors,
      unattributedWalkIns: view.actuals.walkIns,
      confirmedNoShows: view.confirmedNoShows,
      day1Visitors: view.actuals.day1Visitors,
      day2Visitors: view.actuals.day2Visitors,
      bothDaysVisitors: view.actuals.bothDaysVisitors,
      blendedCacInr: view.blendedCac,
      attributedCacInr: view.attributedCac,
      confirmedShowUpPct: view.overallShowUpPct,
    },
    campaigns: view.campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      channel: c.channel,
      owner: c.owner,
      status: c.status,
      spendInr: c.spend,
      registrations: c.registrations,
      confirmed: c.confirmed,
      visitors: c.visitors,
      showUpPct: c.showUpPct,
      cacInr: c.cac,
    })),
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      owner: t.owner,
      campaignName: t.campaignName,
      dueDate: t.dueDate,
      priority: t.priority,
      status: t.status,
      aiAssisted: t.aiAssisted,
    })),
    dataQualityNotes: {
      externalPeople: dq.personTypes.external ?? 0,
      nonExternalExcluded: {
        internal: dq.personTypes.internal ?? 0,
        staff: dq.personTypes.staff ?? 0,
        test: dq.personTypes.test ?? 0,
      },
      nonExternalRegistrationsExcluded: dq.nonExternalRegistrationsExcluded,
      checkInDeniedExcluded: dq.checkInExclusions.deniedExcluded ?? 0,
      checkInUnverifiedExcluded: dq.checkInExclusions.unverifiedOrPendingExcluded ?? 0,
      walkInGap: view.actuals.walkIns,
    },
  };
}

export function countStateMutations(state: PersistedState): number {
  const editedCampaigns = Object.values(state.campaignEditsByDate).reduce(
    (sum, m) => sum + Object.keys(m).length,
    0
  );
  const customCampaigns = Object.values(state.customCampaignsByDate).reduce(
    (sum, arr) => sum + arr.length,
    0
  );
  const deletedCampaigns = Object.values(state.deletedCampaignIdsByDate).reduce(
    (sum, arr) => sum + arr.length,
    0
  );
  const baseTasks = baseline.metadata.initialTasks;
  const tasksChanged =
    JSON.stringify(state.tasks) !== JSON.stringify(baseTasks) ? 1 : 0;
  return editedCampaigns + customCampaigns + deletedCampaigns + tasksChanged;
}

export function formatINR(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toLocaleString("en-IN");
  return amount < 0 ? `-₹${formatted}` : `₹${formatted}`;
}
