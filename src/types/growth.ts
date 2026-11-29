export type CampaignStatus = "Active" | "Scaling" | "Paused" | "Stopped";
export type TaskStatus = "To Do" | "In Progress" | "Done";
export type TaskPriority = "High" | "Medium" | "Low";

export interface TargetPlan {
  effectiveAt: string;
  effectiveDate: string;
  targetVersion: string;
  identified: number;
  registrations: number;
  visitors: number;
  budget: number;
}

export interface CampaignMeta {
  id: string;
  name: string;
  channel: string;
  owner: string;
  ownerId: string;
  targetAudience: string;
  objective: string;
  createdAt: string;
  plannedStart: string;
  plannedEnd: string;
}

export interface SnapshotActuals {
  spend: number;
  impressions: number;
  clicks: number;
  reach: number;
  sessions: number;
  regStarts: number;
  identifiedExternal: number;
  identifiedUnattributed: number;
  registrations: number;
  confirmed: number;
  cancelled: number;
  waitlisted: number;
  interested: number;
  visitors: number;
  attributedVisitors: number;
  walkIns: number;
  day1Visitors: number;
  day2Visitors: number;
  bothDaysVisitors: number;
}

export interface CampaignRow {
  id: string;
  name: string;
  channel: string;
  owner: string;
  status: CampaignStatus;
  isCustom: boolean;
  spend: number;
  budgetAllocation: number;
  impressions: number;
  clicks: number;
  reach: number;
  sessions: number;
  regStarts: number;
  identified: number;
  registrations: number;
  confirmed: number;
  cancelled: number;
  waitlisted: number;
  interested: number;
  visitors: number;
  showUpPct: number;
  cac: number | null;
  regToConfirmedPct: number;
}

export interface TaskItem {
  id: string;
  title: string;
  owner: string;
  campaignId: string;
  campaignName: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  aiAssisted: boolean;
  rationale: string;
}

export interface CampaignEdit {
  name?: string;
  channel?: string;
  owner?: string;
  status?: CampaignStatus;
  spend?: number;
  budgetAllocation?: number;
  registrations?: number;
  confirmed?: number;
  visitors?: number;
}

export interface CustomCampaign {
  id: string;
  name: string;
  channel: string;
  owner: string;
  status: CampaignStatus;
  spend: number;
  budgetAllocation: number;
  registrations: number;
  confirmed: number;
  visitors: number;
}

export interface ProposedTaskAction {
  type: "create_task";
  title: string;
  owner: string;
  campaignName: string;
  campaignId?: string;
  dueDate: string;
  priority: TaskPriority;
  rationale: string;
}

export interface ProposedCampaignAction {
  type: "update_campaign";
  campaignId: string;
  campaignName: string;
  newSpendInr?: number;
  newStatus?: CampaignStatus;
  rationale: string;
}

export type ProposedAction = ProposedTaskAction | ProposedCampaignAction;

export interface ChatActionRecord {
  id: string;
  action: ProposedAction;
  status: "pending" | "confirmed" | "cancelled";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  proposedAction?: ChatActionRecord;
  modelUsed?: string;
}

export interface PersistedState {
  schemaVersion: number;
  asOfDate: string;
  campaignEdits: Record<string, CampaignEdit>;
  customCampaigns: CustomCampaign[];
  deletedCampaignIds: string[];
  tasks: TaskItem[];
  chatMessages: ChatMessage[];
}

export interface DiagnosticSignal {
  id: string;
  kind: "SCALE" | "STOP" | "RECOVER" | "WATCH";
  title: string;
  detail: string;
  metricBadge: string;
  campaignId: string;
  campaignName: string;
  suggestedOwner: string;
  suggestedTaskTitle: string;
  suggestedPriority: TaskPriority;
}

export interface DailyPacingPoint {
  date: string;
  dailySpend: number;
  cumulativeSpend: number;
  dailyRegistrations: number;
  cumulativeRegistrations: number;
  cumulativeVisitors: number;
}

export interface LiveSnapshotView {
  asOfDate: string;
  targetVersion: string;
  targets: TargetPlan;
  actuals: SnapshotActuals;
  campaigns: CampaignRow[];
  blendedCac: number | null;
  overallShowUpPct: number;
  unspentBudget: number;
  pacingSeries: DailyPacingPoint[];
  signals: DiagnosticSignal[];
}

export interface LiveContextPayload {
  snapshotDate: string;
  targetVersion: string;
  targets: {
    identifiedExternal: number;
    registrations: number;
    visitors: number;
    budgetInr: number;
  };
  actuals: {
    spendInr: number;
    unspentBudgetInr: number;
    impressions: number;
    clicks: number;
    reportedReach: number;
    landingPageSessions: number;
    regStarts: number;
    identifiedExternal: number;
    identifiedUnattributed: number;
    registrations: number;
    confirmed: number;
    cancelled: number;
    waitlisted: number;
    interested: number;
    uniqueVerifiedVisitors: number;
    attributedVisitors: number;
    unattributedWalkIns: number;
    day1Visitors: number;
    day2Visitors: number;
    bothDaysVisitors: number;
    blendedCacInr: number | null;
    overallShowUpPct: number;
  };
  campaigns: Array<{
    id: string;
    name: string;
    channel: string;
    owner: string;
    status: CampaignStatus;
    spendInr: number;
    registrations: number;
    confirmed: number;
    visitors: number;
    showUpPct: number;
    cacInr: number | null;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    owner: string;
    campaignName: string;
    dueDate: string;
    priority: TaskPriority;
    status: TaskStatus;
    aiAssisted: boolean;
  }>;
  dataQualityNotes: {
    externalPeople: number;
    nonExternalExcluded: { internal: number; staff: number; test: number };
    nonExternalRegistrationsExcluded: number;
    checkInDeniedExcluded: number;
    checkInUnverifiedExcluded: number;
    walkInGap: number;
  };
}
