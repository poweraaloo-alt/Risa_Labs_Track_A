"use client";

import React, { useState } from "react";
import { Bot, Edit3, Plus, Trash2, X } from "lucide-react";
import type {
  CampaignRow,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from "@/types/growth";

interface ExecutionBoardTabProps {
  tasks: TaskItem[];
  campaigns: CampaignRow[];
  onAddTask: (task: Omit<TaskItem, "id">) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onDeleteTask: (id: string) => void;
}

export function ExecutionBoardTab({
  tasks,
  campaigns,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}: ExecutionBoardTabProps) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const visibleTasks = tasks.filter(
    (t) => statusFilter === "ALL" || t.status === statusFilter
  );

  const counts = {
    todo: tasks.filter((t) => t.status === "To Do").length,
    inProgress: tasks.filter((t) => t.status === "In Progress").length,
    done: tasks.filter((t) => t.status === "Done").length,
    ai: tasks.filter((t) => t.aiAssisted).length,
  };

  const priorityBadge = (p: TaskPriority) => {
    if (p === "High") return "bg-rose-500/15 text-rose-400 border-rose-500/30";
    if (p === "Medium") return "bg-amber-500/15 text-amber-400 border-amber-500/30";
    return "bg-slate-500/15 text-slate-400 border-slate-500/30";
  };

  return (
    <div className="space-y-6">
      {/* Header Controls & Summary */}
      <div
        className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <FilterChip label={`All (${tasks.length})`} active={statusFilter === "ALL"} onClick={() => setStatusFilter("ALL")} />
          <FilterChip label={`To Do (${counts.todo})`} active={statusFilter === "To Do"} onClick={() => setStatusFilter("To Do")} />
          <FilterChip label={`In Progress (${counts.inProgress})`} active={statusFilter === "In Progress"} onClick={() => setStatusFilter("In Progress")} />
          <FilterChip label={`Done (${counts.done})`} active={statusFilter === "Done"} onClick={() => setStatusFilter("Done")} />
          <span className="ml-2 inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-400 border border-violet-500/30">
            <Bot className="w-3 h-3" /> {counts.ai} AI-Assisted
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Action Task
        </button>
      </div>

      {/* Task List */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleTasks.map((task) => (
          <div
            key={task.id}
            className="rounded-xl border p-4 flex flex-col justify-between gap-3"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-500/15">
                    {task.id}
                  </span>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${priorityBadge(task.priority)}`}>
                    {task.priority}
                  </span>
                  {task.aiAssisted && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400 border border-violet-500/30">
                      <Bot className="w-3 h-3" />
                      AI-Assisted
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingTask(task)}
                    className="p-1 rounded hover:bg-blue-500/15 text-blue-400 cursor-pointer"
                    title="Edit task"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="p-1 rounded hover:bg-rose-500/15 text-rose-400 cursor-pointer"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="text-sm font-semibold leading-snug">{task.title}</h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {task.rationale}
              </p>
            </div>

            <div className="pt-3 border-t space-y-2.5 text-xs" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex flex-wrap items-center justify-between gap-2" style={{ color: "var(--text-secondary)" }}>
                <span>
                  Owner: <strong style={{ color: "var(--text-primary)" }}>{task.owner}</strong>
                </span>
                <span>
                  Due: <strong style={{ color: "var(--text-primary)" }}>{task.dueDate}</strong>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-400">
                  {task.campaignName}
                </span>
                <select
                  value={task.status}
                  onChange={(e) =>
                    onUpdateTask(task.id, { status: e.target.value as TaskStatus })
                  }
                  className="rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-2)",
                  }}
                >
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Done">Done</option>
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Task Modal */}
      {showAddModal && (
        <TaskModal
          title="Create Action Task"
          campaigns={campaigns}
          initial={{
            title: "",
            owner: "Meera Iyer",
            campaignId: campaigns[0]?.id ?? "C01",
            campaignName: campaigns[0]?.name ?? "Campus Ambassadors",
            dueDate: "2025-04-10",
            priority: "High",
            status: "To Do",
            aiAssisted: false,
            rationale: "",
          }}
          onClose={() => setShowAddModal(false)}
          onSave={(form) => {
            onAddTask(form);
            setShowAddModal(false);
          }}
        />
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <TaskModal
          title={`Edit ${editingTask.id}`}
          campaigns={campaigns}
          initial={{
            title: editingTask.title,
            owner: editingTask.owner,
            campaignId: editingTask.campaignId,
            campaignName: editingTask.campaignName,
            dueDate: editingTask.dueDate,
            priority: editingTask.priority,
            status: editingTask.status,
            aiAssisted: editingTask.aiAssisted,
            rationale: editingTask.rationale,
          }}
          onClose={() => setEditingTask(null)}
          onSave={(form) => {
            onUpdateTask(editingTask.id, form);
            setEditingTask(null);
          }}
        />
      )}
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
        active
          ? "bg-blue-600 text-white"
          : "border hover:bg-slate-500/10"
      }`}
      style={active ? undefined : { borderColor: "var(--border-subtle)" }}
    >
      {label}
    </button>
  );
}

function TaskModal({
  title,
  campaigns,
  initial,
  onClose,
  onSave,
}: {
  title: string;
  campaigns: CampaignRow[];
  initial: Omit<TaskItem, "id">;
  onClose: () => void;
  onSave: (task: Omit<TaskItem, "id">) => void;
}) {
  const [form, setForm] = useState(initial);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        className="w-full max-w-lg rounded-xl border p-5 shadow-2xl"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold">{title}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-500/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave(form);
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block mb-1 font-medium">Task Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Launch WhatsApp reminder for waitlisted students"
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 font-medium">Owner</label>
              <input
                required
                value={form.owner}
                onChange={(e) => setForm({ ...form, owner: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 bg-transparent"
                style={{ borderColor: "var(--border-subtle)" }}
              />
            </div>
            <div>
              <label className="block mb-1 font-medium">Due Date</label>
              <input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 bg-transparent"
                style={{ borderColor: "var(--border-subtle)" }}
              />
            </div>
            <div>
              <label className="block mb-1 font-medium">Campaign</label>
              <select
                value={form.campaignName}
                onChange={(e) => {
                  const found = campaigns.find((c) => c.name === e.target.value);
                  setForm({
                    ...form,
                    campaignName: e.target.value,
                    campaignId: found?.id ?? form.campaignId,
                  });
                }}
                className="w-full rounded-lg border px-3 py-2"
                style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-2)" }}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block mb-1 font-medium">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
                className="w-full rounded-lg border px-3 py-2"
                style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-2)" }}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block mb-1 font-medium">Rationale</label>
            <textarea
              rows={2}
              value={form.rationale}
              onChange={(e) => setForm({ ...form, rationale: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border hover:bg-slate-500/10 cursor-pointer"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
            >
              Save Task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
