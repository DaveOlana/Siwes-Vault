"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  Image as ImageIcon,
  Search,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { formatDisplayDate } from "@/lib/date-engine";
import type { SerializedPlacement } from "@/lib/placement-service";
import { searchVault } from "@/lib/search-vault";
import type { VaultFilterScope } from "@/lib/validators";
import { AppHeader } from "./AppHeader";

interface SearchVaultClientProps {
  placement: SerializedPlacement;
  userEmail: string;
}

export function SearchVaultClient({
  placement,
  userEmail,
}: SearchVaultClientProps) {
  const [query, setQuery] = useState("");
  const [weekNumber, setWeekNumber] = useState<number | null>(null);
  const [selectedTool, setSelectedTool] = useState("");
  const [scope, setScope] = useState<VaultFilterScope>("all");

  const results = useMemo(
    () =>
      searchVault(placement, {
        q: query,
        weekNumber,
        tool: selectedTool,
        scope,
      }),
    [placement, query, weekNumber, selectedTool, scope]
  );

  const hasFilters = Boolean(
    query.trim() || weekNumber !== null || selectedTool || scope !== "all"
  );

  function clearFilters() {
    setQuery("");
    setWeekNumber(null);
    setSelectedTool("");
    setScope("all");
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader activeTab="vault" userEmail={userEmail} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Search & Filter Panel */}
        <section className="crystalline-card rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
                Search &amp; Vault
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Search across {results.totalLoggedDays} logged days and{" "}
                {results.totalDiagrams} weekly diagrams.
              </p>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="self-start inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search logged entries and diagrams"
                placeholder="Search by task, tool, takeaway, or date..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0071e3] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/10 transition"
              />
            </div>

            <select
              aria-label="Filter by week"
              value={weekNumber ?? ""}
              onChange={(e) =>
                setWeekNumber(e.target.value ? Number(e.target.value) : null)
              }
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0071e3] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/10"
            >
              <option value="">All 16 Weeks</option>
              {placement.weeks.map((w) => (
                <option key={w.id} value={w.weekNumber}>
                  Week {w.weekNumber} ({formatDisplayDate(w.startDate).slice(0, 6)})
                </option>
              ))}
            </select>
          </div>

          {/* Scope Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {[
                { id: "all", label: "All Logged" },
                { id: "logged", label: "Entries Only" },
                { id: "diagrams", label: "Diagrams Only" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id as VaultFilterScope)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    scope === tab.id
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tool Filter Pills */}
          {results.allTools.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Filter by Tool or Skill
              </p>
              <div className="flex flex-wrap gap-1.5">
                {results.allTools.map((tool) => {
                  const active =
                    selectedTool.toLowerCase() === tool.toLowerCase();
                  return (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => setSelectedTool(active ? "" : tool)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-[#0071e3] bg-[#0071e3] text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <Wrench className="h-3 w-3" />
                      <span>{tool}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Weekly Diagrams Results */}
        {results.diagrams.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              Weekly Diagrams ({results.diagrams.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {results.diagrams.map((item) => (
                <div
                  key={item.weekNumber}
                  className="crystalline-card rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      Week {item.weekNumber} Diagram
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      <ImageIcon className="h-3 w-3" />
                      {item.diagramSource === "sketchpad"
                        ? "Sketchpad"
                        : "Upload"}
                    </span>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.diagramUrl}
                    alt={`Week ${item.weekNumber} diagram`}
                    className="h-40 w-full object-contain rounded-xl border border-slate-100 bg-white"
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono">
                      {formatDisplayDate(item.startDate)}
                    </span>
                    <Link
                      href={`/dashboard?week=${item.weekNumber}`}
                      className="inline-flex items-center gap-1 font-medium text-[#0071e3] hover:underline"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Daily Entry Results */}
        {scope !== "diagrams" && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              Daily Entries ({results.entries.length})
            </h2>

            {results.entries.length === 0 ? (
              <div className="crystalline-card rounded-3xl p-8 text-center space-y-2">
                <Sparkles className="h-6 w-6 text-slate-400 mx-auto" />
                <p className="text-sm font-medium text-slate-800">
                  {hasFilters
                    ? "No matching entries found."
                    : "No logged entries yet."}
                </p>
                <p className="text-xs text-slate-500">
                  {hasFilters
                    ? "Try a different keyword or clear your filters."
                    : "Open your Logbook to write your first daily activity entry."}
                </p>
                {!hasFilters && (
                  <div className="pt-2">
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0071e3] px-4 py-2 text-xs font-medium text-white hover:bg-[#0062c4]"
                    >
                      Open Logbook
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.entries.map(({ weekNumber: wk, entry }) => (
                  <article
                    key={entry.id}
                    className="crystalline-card rounded-2xl p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0071e3]">
                          <Calendar className="h-3.5 w-3.5" />
                          Week {wk} · Day {entry.dayNumber} ({entry.weekdayName})
                        </span>
                        <span className="font-mono text-slate-400">
                          {formatDisplayDate(entry.activityDate)}
                        </span>
                      </div>

                      <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                        {entry.activitySummary}
                      </p>

                      {entry.keyTakeaway && (
                        <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                          <strong className="text-slate-800">Takeaway:</strong>{" "}
                          {entry.keyTakeaway}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap gap-1.5">
                        {entry.toolsUsed.map((tool) => (
                          <span
                            key={tool}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>

                      <Link
                        href={`/dashboard?week=${wk}&day=${entry.dayNumber}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0071e3] hover:underline ml-auto"
                      >
                        <span>Open in Logbook</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
