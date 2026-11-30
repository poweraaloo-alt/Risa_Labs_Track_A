"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/dataset";
import type {
  ChatMessage,
  LiveContextPayload,
  ProposedAction,
} from "@/types/growth";

interface AiAnalystPanelProps {
  messages: ChatMessage[];
  liveContext: LiveContextPayload;
  onSendMessage: (text: string) => Promise<void>;
  onConfirmAction: (messageId: string, action: ProposedAction) => void;
  onCancelAction: (messageId: string) => void;
  onClearChat: () => void;
  isLoading: boolean;
  compact?: boolean;
}

const STARTER_PROMPTS = [
  "Diagnose why we missed the 2,200 visitor goal",
  "What if we shift ₹40K from Paid Social to Student Referrals?",
  "Which channel has the worst show-up rate?",
  "Spin up a new ₹26,000 Bengaluru College Ambassador Sprint campaign",
  "Create a task for Meera Iyer to scale College Partnerships by April 10",
  "Which Instagram Reel drove the most check-ins?",
];

export function AiAnalystPanel({
  messages,
  liveContext,
  onSendMessage,
  onConfirmAction,
  onCancelAction,
  onClearChat,
  isLoading,
  compact = false,
}: AiAnalystPanelProps) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const contextBytes = JSON.stringify(liveContext).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput("");
    await onSendMessage(trimmed);
  };

  return (
    <div
      className={`flex flex-col rounded-xl border overflow-hidden ${
        compact ? "h-full border-0 rounded-none" : "h-[calc(100vh-220px)] min-h-[540px]"
      }`}
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Live Context Status Strip */}
      <div
        className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{
          backgroundColor: "var(--bg-surface-2)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Bot className="w-4 h-4 text-violet-400" />
          <span className="font-semibold">AI Growth Analyst</span>
          <span className="text-[11px] px-2 py-0.5 rounded bg-violet-500/15 text-violet-400">
            gemini-4-hydrogen
          </span>
          <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
            As of {liveContext.snapshotDate} · Spend {formatINR(liveContext.actuals.spendInr)} ·{" "}
            {liveContext.actuals.uniqueVerifiedVisitors.toLocaleString("en-IN")} visitors · Context{" "}
            {(contextBytes / 1024).toFixed(1)} KB
          </span>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded hover:bg-slate-500/15 cursor-pointer"
            style={{ color: "var(--text-secondary)" }}
          >
            <Trash2 className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-violet-400" />
              </div>
              <div className="space-y-1.5 text-sm">
                <p className="font-semibold">
                  Grounded in live CampusFest 2025 metrics ({liveContext.snapshotDate})
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  Ask for root-cause diagnostics, live CAC/budget reallocation math, multi-turn
                  channel drill-downs, or propose new campaigns &amp; Execution Board tasks
                  (confirmation-gated before any state mutation). Unsupported questions outside the
                  workbook are explicitly flagged.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
                Try a prompt
              </div>
              <div className="flex flex-wrap gap-2">
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={isLoading}
                    onClick={() => onSendMessage(p)}
                    className="text-left text-xs px-3 py-2 rounded-lg border hover:border-blue-500/50 hover:bg-blue-500/10 transition cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-surface-2)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "assistant" && (
                <div className="w-7 h-7 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-violet-400" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed space-y-3 ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white"
                    : "border"
                }`}
                style={
                  msg.role === "assistant"
                    ? {
                        backgroundColor: "var(--bg-surface-2)",
                        borderColor: "var(--border-subtle)",
                      }
                    : undefined
                }
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {msg.modelUsed && msg.role === "assistant" && (
                  <div className="text-[10px] opacity-60">Model: {msg.modelUsed}</div>
                )}

                {/* Confirmation Card for Proposed Action */}
                {msg.proposedAction && (
                  <ActionConfirmationCard
                    record={msg.proposedAction}
                    onConfirm={() => onConfirmAction(msg.id, msg.proposedAction!.action)}
                    onCancel={() => onCancelAction(msg.id)}
                  />
                )}
              </div>

              {msg.role === "user" && (
                <div className="w-7 h-7 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4 text-blue-400" />
                </div>
              )}
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
            <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
            <span>Analyzing live snapshot context...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t flex items-center gap-2"
        style={{
          backgroundColor: "var(--bg-surface-2)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about CAC, show-up drop-offs, budget shifts, or launch a campaign/task..."
          className="flex-1 rounded-lg border px-3 py-2 text-xs bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
          style={{ borderColor: "var(--border-subtle)" }}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </form>
    </div>
  );
}

function ActionConfirmationCard({
  record,
  onConfirm,
  onCancel,
}: {
  record: NonNullable<ChatMessage["proposedAction"]>;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { action, status } = record;
  const headerLabel =
    action.type === "create_task"
      ? "Proposed Action: Create Execution Task"
      : action.type === "create_campaign"
      ? "Proposed Action: Launch New Campaign"
      : "Proposed Action: Update Campaign";

  return (
    <div
      className="rounded-lg border p-3.5 space-y-2.5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor:
          status === "confirmed"
            ? "rgba(16, 185, 129, 0.4)"
            : status === "cancelled"
            ? "rgba(148, 163, 184, 0.3)"
            : "rgba(139, 92, 246, 0.45)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-violet-400">
          {headerLabel}
        </span>
        {status !== "pending" && (
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              status === "confirmed"
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-slate-500/20 text-slate-400"
            }`}
          >
            {status === "confirmed" ? "Confirmed & Applied" : "Cancelled"}
          </span>
        )}
      </div>

      {action.type === "create_task" ? (
        <div className="space-y-1 text-xs">
          <div>
            <strong>Title:</strong> {action.title}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ color: "var(--text-secondary)" }}>
            <span>
              <strong>Owner:</strong> {action.owner}
            </span>
            <span>
              <strong>Campaign:</strong> {action.campaignName}
            </span>
            <span>
              <strong>Due:</strong> {action.dueDate}
            </span>
            <span>
              <strong>Priority:</strong> {action.priority}
            </span>
          </div>
          <div style={{ color: "var(--text-secondary)" }}>
            <strong>Rationale:</strong> {action.rationale}
          </div>
        </div>
      ) : action.type === "create_campaign" ? (
        <div className="space-y-1 text-xs">
          <div>
            <strong>Campaign:</strong> {action.name} ({action.channel})
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ color: "var(--text-secondary)" }}>
            <span>
              <strong>Owner:</strong> {action.owner}
            </span>
            <span>
              <strong>Spend:</strong> {formatINR(action.spendInr)}
            </span>
            <span>
              <strong>Proj. Regs:</strong> {action.projectedRegistrations}
            </span>
            <span>
              <strong>Proj. Confirmed:</strong> {action.projectedConfirmed}
            </span>
            <span>
              <strong>Proj. Visitors:</strong> {action.projectedVisitors}
            </span>
            <span>
              <strong>Status:</strong> {action.status}
            </span>
          </div>
          <div style={{ color: "var(--text-secondary)" }}>
            <strong>Rationale:</strong> {action.rationale}
          </div>
        </div>
      ) : (
        <div className="space-y-1 text-xs">
          <div>
            <strong>Campaign:</strong> {action.campaignName} ({action.campaignId})
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ color: "var(--text-secondary)" }}>
            {action.newSpendInr !== undefined && (
              <span>
                <strong>New Spend:</strong> {formatINR(action.newSpendInr)}
              </span>
            )}
            {action.newStatus && (
              <span>
                <strong>New Status:</strong> {action.newStatus}
              </span>
            )}
          </div>
          <div style={{ color: "var(--text-secondary)" }}>
            <strong>Rationale:</strong> {action.rationale}
          </div>
        </div>
      )}

      {status === "pending" && (
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Confirm &amp; Apply
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-slate-500/15 transition cursor-pointer"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
