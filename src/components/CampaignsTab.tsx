"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpDown,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/dataset";
import type {
  CampaignEdit,
  CampaignRow,
  CampaignStatus,
  CustomCampaign,
} from "@/types/growth";

interface CampaignsTabProps {
  campaigns: CampaignRow[];
  onEditCampaign: (id: string, edit: CampaignEdit) => void;
  onAddCampaign: (campaign: Omit<CustomCampaign, "id">) => void;
  onDeleteCampaign: (id: string) => void;
}

type SortKey =
  | "name"
  | "spend"
  | "registrations"
  | "confirmed"
  | "visitors"
  | "showUpPct"
  | "cac";

export function CampaignsTab({
  campaigns,
  onEditCampaign,
  onAddCampaign,
  onDeleteCampaign,
}: CampaignsTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("visitors");
  const [sortAsc, setSortAsc] = useState(false);

  const [editing, setEditing] = useState<CampaignRow | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Budget simulator state
  const [fromId, setFromId] = useState("C02");
  const [toId, setToId] = useState("C05");
  const [shiftAmount, setShiftAmount] = useState(40000);

  const filtered = useMemo(() => {
    return campaigns
      .filter((c) => {
        const matchesSearch =
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.owner.toLowerCase().includes(search.toLowerCase()) ||
          c.channel.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        const va = sortKey === "name" ? a.name : (a[sortKey] ?? 999999);
        const vb = sortKey === "name" ? b.name : (b[sortKey] ?? 999999);
        if (typeof va === "string" && typeof vb === "string") {
          return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
        }
        return sortAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
      });
  }, [campaigns, search, statusFilter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const fromCampaign = campaigns.find((c) => c.id === fromId) ?? campaigns[0];
  const toCampaign = campaigns.find((c) => c.id === toId) ?? campaigns[1] ?? campaigns[0];

  const simProjection = useMemo(() => {
    if (!fromCampaign || !toCampaign || fromCampaign.id === toCampaign.id) {
      return null;
    }
    const clampedShift = Math.min(shiftAmount, fromCampaign.spend);
    const lostVisitors =
      fromCampaign.cac && fromCampaign.cac > 0
        ? Math.round(clampedShift / fromCampaign.cac)
        : 0;
    const gainedVisitors =
      toCampaign.cac && toCampaign.cac > 0
        ? Math.round(clampedShift / toCampaign.cac)
        : 0;
    return {
      clampedShift,
      lostVisitors,
      gainedVisitors,
      netLift: gainedVisitors - lostVisitors,
    };
  }, [fromCampaign, toCampaign, shiftAmount]);

  const handleApplyReallocation = () => {
    if (!fromCampaign || !toCampaign || !simProjection || simProjection.clampedShift <= 0) return;
    onEditCampaign(fromCampaign.id, {
      spend: Math.max(0, fromCampaign.spend - simProjection.clampedShift),
    });
    onEditCampaign(toCampaign.id, {
      spend: toCampaign.spend + simProjection.clampedShift,
      status: "Scaling",
    });
  };

  const statusColor = (status: CampaignStatus) => {
    switch (status) {
      case "Scaling":
        return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
      case "Paused":
        return "bg-amber-500/15 text-amber-400 border-amber-500/30";
      case "Stopped":
        return "bg-rose-500/15 text-rose-400 border-rose-500/30";
      default:
        return "bg-blue-500/15 text-blue-400 border-blue-500/30";
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div
        className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter campaign, owner, channel..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border bg-transparent focus:outline-none"
            style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-2)" }}
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Scaling">Scaling</option>
            <option value="Paused">Paused</option>
            <option value="Stopped">Stopped</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Campaign
        </button>
      </div>

      {/* Campaigns Table */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead
              className="border-b uppercase tracking-wider text-[11px]"
              style={{ backgroundColor: "var(--bg-surface-2)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
            >
              <tr>
                <SortTh label="Campaign" onClick={() => toggleSort("name")} />
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Channel</th>
                <SortTh label="Spend" onClick={() => toggleSort("spend")} align="right" />
                <th className="px-4 py-3 text-right">Allocation</th>
                <SortTh label="Regs" onClick={() => toggleSort("registrations")} align="right" />
                <SortTh label="Confirmed" onClick={() => toggleSort("confirmed")} align="right" />
                <SortTh label="Visitors" onClick={() => toggleSort("visitors")} align="right" />
                <SortTh label="Show-up %" onClick={() => toggleSort("showUpPct")} align="right" />
                <SortTh label="CAC" onClick={() => toggleSort("cac")} align="right" />
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-500/5 transition">
                  <td className="px-4 py-3 font-semibold">
                    <div className="flex items-center gap-2">
                      <span>{c.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-500/15">
                        {c.id}
                      </span>
                      {c.isCustom && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400">
                          Custom
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">{c.owner}</td>
                  <td className="px-4 py-3 font-mono text-[11px]" style={{ color: "var(--text-secondary)" }}>
                    {c.channel}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{formatINR(c.spend)}</td>
                  <td className="px-4 py-3 text-right" style={{ color: "var(--text-secondary)" }}>
                    {formatINR(c.budgetAllocation)}
                  </td>
                  <td className="px-4 py-3 text-right">{c.registrations.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3 text-right">{c.confirmed.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3 text-right font-semibold">{c.visitors.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={
                        c.showUpPct >= 85
                          ? "text-emerald-400 font-semibold"
                          : c.showUpPct < 65
                          ? "text-rose-400 font-semibold"
                          : ""
                      }
                    >
                      {c.showUpPct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={
                        c.cac !== null && c.cac > 200
                          ? "text-rose-400 font-semibold"
                          : c.cac !== null && c.cac < 100
                          ? "text-emerald-400 font-semibold"
                          : ""
                      }
                    >
                      {c.cac !== null ? `₹${c.cac.toFixed(1)}` : "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusColor(c.status)}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditing(c)}
                        title={`Edit ${c.name}`}
                        className="p-1.5 rounded-lg hover:bg-blue-500/15 text-blue-400 transition cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCampaign(c.id)}
                        title={`Delete ${c.name}`}
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Budget Simulator / Reallocator */}
      <div
        className="rounded-xl border p-5"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center gap-2 mb-1">
          <ArrowLeftRight className="w-4 h-4 text-violet-400" />
          <h3 className="text-base font-semibold">Budget Reallocation Simulator</h3>
        </div>
        <p className="text-xs mb-4" style={{ color: "var(--text-secondary)" }}>
          Simulate shifting spend at current observed channel CAC (assumes linear marginal CAC; actual diminishing returns may apply).
        </p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Shift Budget From
            </label>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border bg-transparent"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-2)" }}
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (CAC {c.cac !== null ? `₹${c.cac.toFixed(1)}` : "—"})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Reallocate To
            </label>
            <select
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border bg-transparent"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-2)" }}
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (CAC {c.cac !== null ? `₹${c.cac.toFixed(1)}` : "—"})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Amount to Shift: <span className="font-bold text-blue-400">{formatINR(shiftAmount)}</span>
            </label>
            <input
              type="range"
              min={5000}
              max={90000}
              step={5000}
              value={shiftAmount}
              onChange={(e) => setShiftAmount(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <button
              type="button"
              disabled={!simProjection || simProjection.clampedShift <= 0}
              onClick={handleApplyReallocation}
              className="w-full rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white px-4 py-2 text-xs font-semibold transition cursor-pointer"
            >
              Apply Spend Reallocation
            </button>
          </div>
        </div>

        {simProjection && (
          <div
            className="mt-4 rounded-lg border p-3.5 flex flex-wrap items-center gap-6 text-xs"
            style={{ backgroundColor: "var(--bg-surface-2)", borderColor: "var(--border-subtle)" }}
          >
            <div>
              Shifting <strong>{formatINR(simProjection.clampedShift)}</strong> from{" "}
              <strong>{fromCampaign?.name}</strong> to <strong>{toCampaign?.name}</strong>
            </div>
            <div className="text-rose-400">
              Projected drop in {fromCampaign?.name}: <strong>-{simProjection.lostVisitors} visitors</strong>
            </div>
            <div className="text-emerald-400">
              Projected gain in {toCampaign?.name}: <strong>+{simProjection.gainedVisitors} visitors</strong>
            </div>
            <div className={simProjection.netLift >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
              Net Projected Lift: {simProjection.netLift >= 0 ? `+${simProjection.netLift}` : simProjection.netLift} visitors
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editing && (
        <CampaignModal
          title={`Edit ${editing.name}`}
          initial={{
            name: editing.name,
            channel: editing.channel,
            owner: editing.owner,
            status: editing.status,
            spend: editing.spend,
            budgetAllocation: editing.budgetAllocation,
            registrations: editing.registrations,
            confirmed: editing.confirmed,
            visitors: editing.visitors,
          }}
          onClose={() => setEditing(null)}
          onSave={(form) => {
            onEditCampaign(editing.id, form);
            setEditing(null);
          }}
        />
      )}

      {/* Add Modal */}
      {showAddModal && (
        <CampaignModal
          title="Add New Campaign"
          initial={{
            name: "Squad Pass Drive",
            channel: "squad_pass",
            owner: "Meera Iyer",
            status: "Active",
            spend: 15000,
            budgetAllocation: 20000,
            registrations: 160,
            confirmed: 140,
            visitors: 120,
          }}
          onClose={() => setShowAddModal(false)}
          onSave={(form) => {
            onAddCampaign(form);
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
}

function SortTh({
  label,
  onClick,
  align = "left",
}: {
  label: string;
  onClick: () => void;
  align?: "left" | "right";
}) {
  return (
    <th className={`px-4 py-3 ${align === "right" ? "text-right" : ""}`}>
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1 hover:text-blue-400 transition cursor-pointer"
      >
        {label}
        <ArrowUpDown className="w-3 h-3" />
      </button>
    </th>
  );
}

function CampaignModal({
  title,
  initial,
  onClose,
  onSave,
}: {
  title: string;
  initial: Omit<CustomCampaign, "id">;
  onClose: () => void;
  onSave: (data: Omit<CustomCampaign, "id">) => void;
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
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <div className="col-span-2 sm:col-span-1">
            <label className="block mb-1 font-medium">Campaign Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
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
            <label className="block mb-1 font-medium">Channel</label>
            <input
              required
              value={form.channel}
              onChange={(e) => setForm({ ...form, channel: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <div>
            <label className="block mb-1 font-medium">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as CampaignStatus })}
              className="w-full rounded-lg border px-3 py-2"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-2)" }}
            >
              <option value="Active">Active</option>
              <option value="Scaling">Scaling</option>
              <option value="Paused">Paused</option>
              <option value="Stopped">Stopped</option>
            </select>
          </div>
          <div>
            <label className="block mb-1 font-medium">Spend (₹)</label>
            <input
              type="number"
              min={0}
              required
              value={form.spend}
              onChange={(e) => setForm({ ...form, spend: Number(e.target.value) })}
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <div>
            <label className="block mb-1 font-medium">Budget Allocation (₹)</label>
            <input
              type="number"
              min={0}
              required
              value={form.budgetAllocation}
              onChange={(e) => setForm({ ...form, budgetAllocation: Number(e.target.value) })}
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <div>
            <label className="block mb-1 font-medium">Registrations</label>
            <input
              type="number"
              min={0}
              required
              value={form.registrations}
              onChange={(e) => setForm({ ...form, registrations: Number(e.target.value) })}
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <div>
            <label className="block mb-1 font-medium">Confirmed</label>
            <input
              type="number"
              min={0}
              required
              value={form.confirmed}
              onChange={(e) => setForm({ ...form, confirmed: Number(e.target.value) })}
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>
          <div className="col-span-2">
            <label className="block mb-1 font-medium">Verified External Visitors</label>
            <input
              type="number"
              min={0}
              required
              value={form.visitors}
              onChange={(e) => setForm({ ...form, visitors: Number(e.target.value) })}
              className="w-full rounded-lg border px-3 py-2 bg-transparent"
              style={{ borderColor: "var(--border-subtle)" }}
            />
          </div>

          <div className="col-span-2 flex justify-end gap-2 mt-3">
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
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
