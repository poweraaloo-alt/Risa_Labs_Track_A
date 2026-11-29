import { NextResponse } from "next/server";
import { GoogleGenAI, Type, type FunctionDeclaration } from "@google/genai";
import type {
  CampaignStatus,
  LiveContextPayload,
  ProposedAction,
  TaskPriority,
} from "@/types/growth";

const PRIMARY_MODEL = "gemini-4-hydrogen";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequestBody {
  messages: IncomingMessage[];
  snapshotDate: string;
  liveContext: LiveContextPayload;
}

const proposeCreateTaskDecl: FunctionDeclaration = {
  name: "propose_create_task",
  description:
    "Propose creating a new execution task on the Execution Board. Does NOT mutate state until the user clicks Confirm & Apply.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: "Clear actionable task title.",
      },
      owner: {
        type: Type.STRING,
        description: "Team member assigned (e.g., Meera Iyer, Arjun Verma, Nisha Rao, Dev Malhotra).",
      },
      campaign_name: {
        type: Type.STRING,
        description: "Exact campaign name from liveContext.campaigns.",
      },
      due_date: {
        type: Type.STRING,
        description: "Due date in YYYY-MM-DD format (e.g., 2025-04-10).",
      },
      priority: {
        type: Type.STRING,
        description: "One of: High, Medium, Low.",
      },
      rationale: {
        type: Type.STRING,
        description: "Short data-backed rationale citing observed metrics.",
      },
    },
    required: ["title", "owner", "campaign_name", "due_date", "priority", "rationale"],
  },
};

const proposeUpdateCampaignDecl: FunctionDeclaration = {
  name: "propose_update_campaign",
  description:
    "Propose updating an existing campaign's spend or status. Does NOT mutate state until the user clicks Confirm & Apply.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      campaign_id: {
        type: Type.STRING,
        description: "Campaign ID from liveContext.campaigns (e.g., C01, C02).",
      },
      campaign_name: {
        type: Type.STRING,
        description: "Campaign name from liveContext.campaigns.",
      },
      new_spend_inr: {
        type: Type.NUMBER,
        description: "Proposed total spend in whole INR (optional if only changing status).",
      },
      new_status: {
        type: Type.STRING,
        description: "Proposed status: Active, Scaling, Paused, or Stopped (optional).",
      },
      rationale: {
        type: Type.STRING,
        description: "Short data-backed rationale citing observed metrics.",
      },
    },
    required: ["campaign_id", "campaign_name", "rationale"],
  },
};

function buildSystemInstruction(
  snapshotDate: string,
  liveContext: LiveContextPayload
): string {
  return `You are the RISA Growth Analyst for CampusFest 2025 (Track A: Attendee Growth).
You must answer STRICTLY from the LIVE_CONTEXT JSON below (active snapshot date: ${snapshotDate}, Asia/Kolkata IST).

CRITICAL GROUNDING & MATH RULES:
1. NEVER fabricate metrics, percentages, dates, creative names, or records not present in LIVE_CONTEXT.
2. Perform exact arithmetic from LIVE_CONTEXT and briefly show the formula (e.g., "CAC = ₹1,86,000 / 340 = ₹547.1", "Confirmed no-shows = 580 - 340 = 240", "Show-up % = 340 / 580 = 58.6%").
3. Explicitly separate **Observed Source Facts** from **Assumptions/Projections** (for example, when simulating shifting ₹40,000 from Paid Social to Student Referrals at current CAC, label linear marginal CAC as an assumption).
4. Note the 125 unattributed walk-ins caveat when discussing total visitors (${liveContext.actuals.attributedVisitors} campaign-attributed + ${liveContext.actuals.unattributedWalkIns} unattributed walk-ins = ${liveContext.actuals.uniqueVerifiedVisitors} total unique external verified visitors) and remember top-of-funnel impressions/clicks/reach are directional, not deduplicated people.
5. MANDATORY UNCERTAINTY REFUSAL: If the user asks about anything NOT present in LIVE_CONTEXT — including creative-level Instagram/Reel/ad-set performance, email open-rate causality, sponsor activation uplift, attendee demographics/college names/locations, NPS/satisfaction scores, or post-event retention — you MUST explicitly state:
   "The current dataset does not contain [X], so I cannot support that conclusion."
   Then briefly explain what additional data would be required.
6. ACTION EXECUTION: When the user asks to create a task or update a campaign's spend/status, call \`propose_create_task\` or \`propose_update_campaign\` instead of claiming you already changed it. Wait for user confirmation.

LIVE_CONTEXT:
${JSON.stringify(liveContext)}`;
}

function normalizePriority(val: unknown): TaskPriority {
  const s = String(val ?? "Medium").toLowerCase();
  if (s === "high") return "High";
  if (s === "low") return "Low";
  return "Medium";
}

function normalizeStatus(val: unknown): CampaignStatus | undefined {
  const s = String(val ?? "").toLowerCase();
  if (s === "active") return "Active";
  if (s === "scaling") return "Scaling";
  if (s === "paused") return "Paused";
  if (s === "stopped") return "Stopped";
  return undefined;
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY=your_key to .env.local (or Vercel environment variables) and restart the server.",
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as ChatRequestBody;
    if (!body?.liveContext || !Array.isArray(body.messages)) {
      return NextResponse.json(
        { error: "Invalid request payload: expected messages and liveContext." },
        { status: 400 }
      );
    }

    const liveContextBytes = Buffer.byteLength(
      JSON.stringify(body.liveContext),
      "utf8"
    );
    if (liveContextBytes > 5120) {
      return NextResponse.json(
        { error: `liveContext payload too large (${liveContextBytes} bytes > 5120 byte limit).` },
        { status: 413 }
      );
    }

    const recentMessages = body.messages.slice(-10);
    const contents = recentMessages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = buildSystemInstruction(
      body.snapshotDate || body.liveContext.snapshotDate,
      body.liveContext
    );

    let modelUsed = PRIMARY_MODEL;
    let response;
    try {
      response = await ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents,
        config: {
          systemInstruction,
          temperature: 0.2,
          tools: [
            {
              functionDeclarations: [
                proposeCreateTaskDecl,
                proposeUpdateCampaignDecl,
              ],
            },
          ],
        },
      });
    } catch (primaryErr) {
      console.warn(
        `Primary model ${PRIMARY_MODEL} failed, falling back to ${FALLBACK_MODEL}:`,
        primaryErr
      );
      modelUsed = FALLBACK_MODEL;
      response = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents,
        config: {
          systemInstruction,
          temperature: 0.2,
          tools: [
            {
              functionDeclarations: [
                proposeCreateTaskDecl,
                proposeUpdateCampaignDecl,
              ],
            },
          ],
        },
      });
    }

    let proposedAction: ProposedAction | undefined;
    const fc = response.functionCalls?.[0];
    if (fc) {
      const args = (fc.args ?? {}) as Record<string, unknown>;
      if (fc.name === "propose_create_task") {
        const campaignName = String(args.campaign_name ?? "General");
        const matchedCampaign = body.liveContext.campaigns.find(
          (c) => c.name.toLowerCase() === campaignName.toLowerCase()
        );
        proposedAction = {
          type: "create_task",
          title: String(args.title ?? "Follow-up growth action"),
          owner: String(args.owner ?? matchedCampaign?.owner ?? "Meera Iyer"),
          campaignName: matchedCampaign?.name ?? campaignName,
          campaignId: matchedCampaign?.id,
          dueDate: String(args.due_date ?? "2025-04-10"),
          priority: normalizePriority(args.priority),
          rationale: String(args.rationale ?? "Recommended by AI Growth Analyst."),
        };
      } else if (fc.name === "propose_update_campaign") {
        const campaignId = String(args.campaign_id ?? "");
        const campaignName = String(args.campaign_name ?? "");
        const matched = body.liveContext.campaigns.find(
          (c) =>
            c.id.toLowerCase() === campaignId.toLowerCase() ||
            c.name.toLowerCase() === campaignName.toLowerCase()
        );
        proposedAction = {
          type: "update_campaign",
          campaignId: matched?.id ?? campaignId,
          campaignName: matched?.name ?? campaignName,
          newSpendInr:
            typeof args.new_spend_inr === "number"
              ? Math.round(args.new_spend_inr)
              : undefined,
          newStatus: normalizeStatus(args.new_status),
          rationale: String(args.rationale ?? "Recommended by AI Growth Analyst."),
        };
      }
    }

    let reply = response.text?.trim() ?? "";
    if (!reply && proposedAction) {
      reply =
        proposedAction.type === "create_task"
          ? `I've prepared a task proposal for **${proposedAction.owner}** on **${proposedAction.campaignName}**. Review the details below and click **Confirm & Apply** to add it to the Execution Board.`
          : `I've prepared a campaign update proposal for **${proposedAction.campaignName}**. Review the details below and click **Confirm & Apply** to update the live dashboard.`;
    }

    return NextResponse.json({
      reply,
      proposedAction,
      modelUsed,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unexpected error calling AI Growth Analyst.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
