"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bot,
  Calendar,
  CheckSquare,
  Database,
  Layers,
  Megaphone,
  Moon,
  RotateCcw,
  Sun,
  X,
} from "lucide-react";
import { AiAnalystPanel } from "@/components/AiAnalystPanel";
import { CampaignsTab } from "@/components/CampaignsTab";
import { ExecutionBoardTab } from "@/components/ExecutionBoardTab";
import { MethodologyTab } from "@/components/MethodologyTab";
import { OverviewTab } from "@/components/OverviewTab";
import {
  buildLiveContextPayload,
  buildLiveSnapshotView,
  countStateMutations,
  getBaselineMetadata,
  getInitialPersistedState,
  QUICK_SNAPSHOT_PILLS,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from "@/lib/dataset";
import type {
  CampaignEdit,
  ChatMessage,
  CustomCampaign,
  DiagnosticSignal,
  PersistedState,
  ProposedAction,
  TaskItem,
} from "@/types/growth";

type TabId = "overview" | "campaigns" | "board" | "analyst" | "methodology";

export function GrowthCenterApp() {
  const [state, setState] = useState<PersistedState>(() =>
    getInitialPersistedState()
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);

  const meta = getBaselineMetadata();

  // Hydrate persisted edits from localStorage on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && parsed.schemaVersion === SCHEMA_VERSION) {
          setState(parsed);
        }
      }
    } catch {
      // Ignore corrupt localStorage and keep baseline
    }
    setHydrated(true);
  }, []);

  // Persist every state change to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated]);

  // Toggle light/dark theme class on document root
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.remove("light-theme");
    else root.classList.add("light-theme");
  }, [isDark]);

  const view = useMemo(() => buildLiveSnapshotView(state), [state]);
  const liveContext = useMemo(
    () => buildLiveContextPayload(view, state.tasks),
    [view, state.tasks]
  );
  const mutationCount = useMemo(() => countStateMutations(state), [state]);

  const handleResetDemo = () => {
    const fresh = getInitialPersistedState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleEditCampaign = (id: string, edit: CampaignEdit) => {
    setState((prev) => {
      const d = view.asOfDate;
      const dateEdits = prev.campaignEditsByDate[d] ?? {};
      return {
        ...prev,
        campaignEditsByDate: {
          ...prev.campaignEditsByDate,
          [d]: {
            ...dateEdits,
            [id]: {
              ...dateEdits[id],
              ...edit,
            },
          },
        },
      };
    });
  };

  const handleAddCampaign = (campaign: Omit<CustomCampaign, "id">) => {
    setState((prev) => {
      const d = view.asOfDate;
      const existing = prev.customCampaignsByDate[d] ?? [];
      const nextNum = 8 + existing.length;
      const id = `C${String(nextNum).padStart(2, "0")}`;
      return {
        ...prev,
        customCampaignsByDate: {
          ...prev.customCampaignsByDate,
          [d]: [...existing, { ...campaign, id }],
        },
      };
    });
  };

  const handleDeleteCampaign = (id: string) => {
    setState((prev) => {
      const d = view.asOfDate;
      const existingCustom = prev.customCampaignsByDate[d] ?? [];
      const isCustom = existingCustom.some((c) => c.id === id);
      if (isCustom) {
        return {
          ...prev,
          customCampaignsByDate: {
            ...prev.customCampaignsByDate,
            [d]: existingCustom.filter((c) => c.id !== id),
          },
        };
      }
      const existingDeleted = prev.deletedCampaignIdsByDate[d] ?? [];
      return {
        ...prev,
        deletedCampaignIdsByDate: {
          ...prev.deletedCampaignIdsByDate,
          [d]: Array.from(new Set([...existingDeleted, id])),
        },
      };
    });
  };

  const handleApplyBudgetShift = (
    fromId: string,
    toId: string,
    shiftAmount: number
  ) => {
    const fromCamp = view.campaigns.find((c) => c.id === fromId);
    const toCamp = view.campaigns.find((c) => c.id === toId);
    if (!fromCamp || !toCamp || fromCamp.id === toCamp.id || shiftAmount <= 0) {
      return;
    }
    const clamped = Math.min(shiftAmount, fromCamp.spend);
    setState((prev) => {
      const d = view.asOfDate;
      const dateEdits = prev.campaignEditsByDate[d] ?? {};
      return {
        ...prev,
        campaignEditsByDate: {
          ...prev.campaignEditsByDate,
          [d]: {
            ...dateEdits,
            [fromCamp.id]: {
              ...dateEdits[fromCamp.id],
              spend: Math.max(0, fromCamp.spend - clamped),
            },
            [toCamp.id]: {
              ...dateEdits[toCamp.id],
              spend: toCamp.spend + clamped,
              status: "Scaling",
            },
          },
        },
      };
    });
  };

  const handleAddTask = (task: Omit<TaskItem, "id">) => {
    setState((prev) => {
      const nextId = `TSK-${String(prev.tasks.length + 1).padStart(2, "0")}`;
      return {
        ...prev,
        tasks: [{ ...task, id: nextId }, ...prev.tasks],
      };
    });
  };

  const handleUpdateTask = (id: string, patch: Partial<TaskItem>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  };

  const handleDeleteTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };

  const handleCreateTaskFromSignal = (signal: DiagnosticSignal) => {
    handleAddTask({
      title: signal.suggestedTaskTitle,
      owner: signal.suggestedOwner,
      campaignId: signal.campaignId,
      campaignName: signal.campaignName,
      dueDate: "2026-04-10",
      priority: signal.suggestedPriority,
      status: "To Do",
      aiAssisted: false,
      rationale: signal.detail,
    });
    setActiveTab("board");
  };

  const handleSendMessage = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...state.chatMessages, userMsg];
    setState((prev) => ({ ...prev, chatMessages: nextHistory }));
    setChatLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({
            role: m.role,
            content:
              m.proposedAction?.status === "confirmed"
                ? `${m.content}\n[Action confirmed and applied by user]`
                : m.content,
          })),
          snapshotDate: view.asOfDate,
          liveContext,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const errMsg: ChatMessage = {
          id: `msg-${Date.now()}-e`,
          role: "assistant",
          content: `AI Analyst Error: ${data.error ?? "Failed to reach /api/chat."}`,
          timestamp: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          chatMessages: [...prev.chatMessages, errMsg],
        }));
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        role: "assistant",
        content: data.reply || "No response generated.",
        timestamp: new Date().toISOString(),
        modelUsed: data.modelUsed,
        proposedAction: data.proposedAction
          ? {
              id: `act-${Date.now()}`,
              action: data.proposedAction,
              status: "pending",
            }
          : undefined,
      };

      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, assistantMsg],
      }));
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `msg-${Date.now()}-e`,
        role: "assistant",
        content: `Network error calling /api/chat: ${
          err instanceof Error ? err.message : "Unknown error"
        }`,
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, errMsg],
      }));
    } finally {
      setChatLoading(false);
    }
  };

  const handleConfirmAction = (messageId: string, action: ProposedAction) => {
    const d = view.asOfDate;

    if (action.type === "create_task") {
      const matchedCamp = view.campaigns.find(
        (c) => c.name.toLowerCase() === action.campaignName.toLowerCase()
      );
      const newTask: TaskItem = {
        id: `TSK-${String(state.tasks.length + 1).padStart(2, "0")}`,
        title: action.title,
        owner: action.owner,
        campaignId: action.campaignId ?? matchedCamp?.id ?? "C01",
        campaignName: matchedCamp?.name ?? action.campaignName,
        dueDate: action.dueDate,
        priority: action.priority,
        status: "To Do",
        aiAssisted: true,
        rationale: action.rationale,
      };
      const confirmMsg: ChatMessage = {
        id: `msg-${Date.now()}-c`,
        role: "assistant",
        content: `Confirmed & Applied: Added task **${newTask.id} — "${newTask.title}"** for **${newTask.owner}** (due ${newTask.dueDate}) to the Execution Board.`,
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        chatMessages: [
          ...prev.chatMessages.map((m) =>
            m.id === messageId && m.proposedAction
              ? {
                  ...m,
                  proposedAction: {
                    ...m.proposedAction,
                    status: "confirmed" as const,
                  },
                }
              : m
          ),
          confirmMsg,
        ],
      }));
    } else if (action.type === "create_campaign") {
      const existingCustom = state.customCampaignsByDate[d] ?? [];
      const nextNum = 8 + existingCustom.length;
      const newId = `C${String(nextNum).padStart(2, "0")}`;
      const newCampaign: CustomCampaign = {
        id: newId,
        name: action.name,
        channel: action.channel,
        owner: action.owner,
        status: action.status,
        spend: action.spendInr,
        budgetAllocation: action.budgetAllocationInr,
        registrations: action.projectedRegistrations,
        confirmed: action.projectedConfirmed,
        visitors: action.projectedVisitors,
      };
      const confirmMsg: ChatMessage = {
        id: `msg-${Date.now()}-c`,
        role: "assistant",
        content: `Confirmed & Applied: Launched **${newCampaign.name}** (${newCampaign.id}) on **${d}** with ₹${newCampaign.spend.toLocaleString("en-IN")} spend and ${newCampaign.visitors} projected visitors. All KPIs and the Campaigns table are updated.`,
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        customCampaignsByDate: {
          ...prev.customCampaignsByDate,
          [d]: [...(prev.customCampaignsByDate[d] ?? []), newCampaign],
        },
        chatMessages: [
          ...prev.chatMessages.map((m) =>
            m.id === messageId && m.proposedAction
              ? {
                  ...m,
                  proposedAction: {
                    ...m.proposedAction,
                    status: "confirmed" as const,
                  },
                }
              : m
          ),
          confirmMsg,
        ],
      }));
    } else if (action.type === "update_campaign") {
      const edit: CampaignEdit = {};
      if (action.newSpendInr !== undefined) edit.spend = action.newSpendInr;
      if (action.newStatus !== undefined) edit.status = action.newStatus;

      const confirmMsg: ChatMessage = {
        id: `msg-${Date.now()}-c`,
        role: "assistant",
        content: `Confirmed & Applied: Updated **${action.campaignName}** (${action.campaignId}) on **${d}**${
          action.newSpendInr !== undefined
            ? ` spend to ₹${action.newSpendInr.toLocaleString("en-IN")}`
            : ""
        }${action.newStatus ? ` status to ${action.newStatus}` : ""}. All KPIs and charts are updated.`,
        timestamp: new Date().toISOString(),
      };

      setState((prev) => {
        const dateEdits = prev.campaignEditsByDate[d] ?? {};
        return {
          ...prev,
          campaignEditsByDate: {
            ...prev.campaignEditsByDate,
            [d]: {
              ...dateEdits,
              [action.campaignId]: {
                ...dateEdits[action.campaignId],
                ...edit,
              },
            },
          },
          chatMessages: [
            ...prev.chatMessages.map((m) =>
              m.id === messageId && m.proposedAction
                ? {
                    ...m,
                    proposedAction: {
                      ...m.proposedAction,
                      status: "confirmed" as const,
                    },
                  }
                : m
            ),
            confirmMsg,
          ],
        };
      });
    }
  };

  const handleCancelAction = (messageId: string) => {
    setState((prev) => ({
      ...prev,
      chatMessages: prev.chatMessages.map((m) =>
        m.id === messageId && m.proposedAction
          ? { ...m, proposedAction: { ...m.proposedAction, status: "cancelled" } }
          : m
      ),
    }));
  };

  const handleInvestigateWithAi = (prompt: string) => {
    setDrawerOpen(true);
    void handleSendMessage(prompt);
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview", icon: <Activity className="w-4 h-4" /> },
    { id: "campaigns", label: "Campaigns", icon: <Megaphone className="w-4 h-4" /> },
    { id: "board", label: "Execution Board", icon: <CheckSquare className="w-4 h-4" /> },
    { id: "analyst", label: "AI Growth Analyst", icon: <Bot className="w-4 h-4" /> },
    { id: "methodology", label: "Data & Methodology", icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Global Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: isDark ? "rgba(9, 13, 22, 0.9)" : "rgba(255, 255, 255, 0.92)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white shadow">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight">
                    RISA Growth Center
                  </h1>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30">
                    Track A · {meta.eventName}
                  </span>
                </div>
                <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  15 Jan – 20 Apr 2026 (IST) · Active Target Plan:{" "}
                  <strong style={{ color: "var(--text-primary)" }}>{view.targetVersion}</strong>
                </p>
              </div>
            </div>

            {/* Right Global Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border ${
                  mutationCount > 0
                    ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                    : "border-slate-500/20"
                }`}
                style={mutationCount === 0 ? { color: "var(--text-secondary)" } : undefined}
              >
                {mutationCount} {mutationCount === 1 ? "local edit" : "local edits"}
              </span>

              <button
                type="button"
                onClick={handleResetDemo}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  mutationCount > 0
                    ? "bg-rose-600 hover:bg-rose-500 text-white"
                    : "border hover:bg-slate-500/10"
                }`}
                style={mutationCount === 0 ? { borderColor: "var(--border-subtle)" } : undefined}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo Changes
              </button>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                AI Analyst Drawer
              </button>

              <button
                type="button"
                onClick={() => setIsDark(!isDark)}
                title="Toggle Dark / Light Mode"
                className="p-2 rounded-lg border hover:bg-slate-500/10 transition cursor-pointer"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
              </button>
            </div>
          </div>

          {/* Snapshot Date Selector + Nav Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <nav className="flex flex-wrap items-center gap-1">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-blue-600 text-white shadow-sm"
                        : "hover:bg-slate-500/10"
                    }`}
                    style={!active ? { color: "var(--text-secondary)" } : undefined}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-400" />
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  As of:
                </span>
                <input
                  type="date"
                  aria-label="As of date"
                  min={meta.historyStart}
                  max={meta.historyEnd}
                  value={view.asOfDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      setState((prev) => ({ ...prev, asOfDate: e.target.value }));
                    }
                  }}
                  className="rounded-lg border px-2.5 py-1 text-xs font-medium bg-transparent"
                  style={{ borderColor: "var(--border-subtle)" }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {QUICK_SNAPSHOT_PILLS.map((pill) => {
                  const selected = view.asOfDate === pill.date;
                  return (
                    <button
                      key={pill.date}
                      type="button"
                      onClick={() =>
                        setState((prev) => ({ ...prev, asOfDate: pill.date }))
                      }
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                        selected
                          ? "bg-blue-500/20 text-blue-400 border border-blue-500/40"
                          : "border hover:bg-slate-500/10"
                      }`}
                      style={
                        !selected
                          ? {
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                            }
                          : undefined
                      }
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === "overview" && (
          <OverviewTab
            view={view}
            isDark={isDark}
            onCreateTaskFromSignal={handleCreateTaskFromSignal}
            onInvestigateWithAi={handleInvestigateWithAi}
            onApplyBudgetShift={handleApplyBudgetShift}
          />
        )}
        {activeTab === "campaigns" && (
          <CampaignsTab
            campaigns={view.campaigns}
            onEditCampaign={handleEditCampaign}
            onAddCampaign={handleAddCampaign}
            onDeleteCampaign={handleDeleteCampaign}
          />
        )}
        {activeTab === "board" && (
          <ExecutionBoardTab
            tasks={state.tasks}
            campaigns={view.campaigns}
            onAddTask={handleAddTask}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
          />
        )}
        {activeTab === "analyst" && (
          <AiAnalystPanel
            messages={state.chatMessages}
            liveContext={liveContext}
            onSendMessage={handleSendMessage}
            onConfirmAction={handleConfirmAction}
            onCancelAction={handleCancelAction}
            onClearChat={() => setState((prev) => ({ ...prev, chatMessages: [] }))}
            isLoading={chatLoading}
          />
        )}
        {activeTab === "methodology" && <MethodologyTab />}
      </main>

      {/* Slide-Over AI Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]">
          <div
            className="w-full max-w-xl h-full border-l flex flex-col shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div
              className="px-4 py-3 border-b flex items-center justify-between"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <span className="text-sm font-semibold">AI Analyst Quick Drawer</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-500/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <AiAnalystPanel
                messages={state.chatMessages}
                liveContext={liveContext}
                onSendMessage={handleSendMessage}
                onConfirmAction={handleConfirmAction}
                onCancelAction={handleCancelAction}
                onClearChat={() => setState((prev) => ({ ...prev, chatMessages: [] }))}
                isLoading={chatLoading}
                compact
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
