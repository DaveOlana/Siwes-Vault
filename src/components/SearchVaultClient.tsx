"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  Image as ImageIcon,
  Search,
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
    <div className="min-h-screen flex flex-col bg-[var(--color-background)]">
      <AppHeader activeTab="vault" userEmail={userEmail} />

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-6"
      >
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 px-0.5">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-tight text-[var(--color-text-primary)] leading-tight">
              Search &amp; Vault
            </h1>
            <p
              aria-live="polite"
              className="mt-1 text-sm text-[var(--color-text-secondary)]"
            >
              Search across {results.totalLoggedDays} logged days and{" "}
              {results.totalDiagrams} weekly diagrams.
            </p>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="self-start inline-flex items-center gap-1.5 min-h-[34px] rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-input-bg)] transition-colors duration-150"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Clear filters</span>
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <section className="surface-panel p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-text-muted)]"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search logged entries and diagrams"
                placeholder="Search by task, tool, takeaway, or date..."
                className="field-input min-h-[42px] pl-10 pr-3.5 py-2 text-sm"
              />
            </div>

            <select
              aria-label="Filter by week"
              value={weekNumber ?? ""}
              onChange={(e) =>
                setWeekNumber(e.target.value ? Number(e.target.value) : null)
              }
              className="field-input min-h-[42px] px-3.5 py-2 text-sm"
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
            <div className="inline-flex rounded-[10px] bg-[var(--color-input-bg)] p-1">
              {[
                { id: "all", label: "All Logged" },
                { id: "logged", label: "Entries Only" },
                { id: "diagrams", label: "Diagrams Only" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id as VaultFilterScope)}
                  className={`min-h-[32px] rounded-[7px] px-3 py-1 text-xs font-medium transition-all duration-150 ${
                    scope === tab.id
                      ? "bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tool Filter Chips */}
          {results.allTools.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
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
                      aria-pressed={active}
                      onClick={() => setSelectedTool(active ? "" : tool)}
                      className={`inline-flex items-center gap-1 min-h-[30px] rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                        active
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                          : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      <Wrench className="h-3 w-3" strokeWidth={1.75} />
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
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)] px-0.5">
              Weekly Diagrams ({results.diagrams.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {results.diagrams.map((item) => (
                <div
                  key={item.weekNumber}
                  className="surface-panel p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                      Week {item.weekNumber} Diagram
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
                      <ImageIcon className="h-3 w-3" strokeWidth={1.75} />
                      {item.diagramSource === "sketchpad"
                        ? "Sketchpad"
                        : "Upload"}
                    </span>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.diagramUrl}
                    alt={`Week ${item.weekNumber} diagram`}
                    className="h-40 w-full object-contain rounded-md border border-[var(--color-border)] bg-white"
                  />
                  <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)]">
                    <span className="font-mono">
                      {formatDisplayDate(item.startDate)}
                    </span>
                    <Link
                      href={`/dashboard?week=${item.weekNumber}`}
                      className="inline-flex items-center gap-1 font-medium text-[var(--color-primary)] hover:underline"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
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
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)] px-0.5">
              Daily Entries ({results.entries.length})
            </h2>

            {results.entries.length === 0 ? (
              <div className="surface-panel p-8 text-center space-y-2.5">
                <Search
                  className="h-5 w-5 text-[var(--color-text-muted)] mx-auto"
                  strokeWidth={1.75}
                />
                <p className="text-sm font-medium text-[var(--color-text-primary)]">
                  {hasFilters
                    ? "No matching entries found."
                    : "No logged entries yet."}
                </p>
                <p className="text-xs text-[var(--color-text-secondary)] max-w-[46ch] mx-auto">
                  {hasFilters
                    ? "Try a different keyword or clear your active filters."
                    : "Open your Logbook to record your first daily work summary."}
                </p>
                {!hasFilters && (
                  <div className="pt-2">
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center justify-center min-h-[38px] rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)] transition-colors duration-150"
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
                    className="surface-panel p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-primary)]">
                          <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Week {wk} · Day {entry.dayNumber} ({entry.weekdayName})
                        </span>
                        <span className="font-mono text-[var(--color-text-muted)]">
                          {formatDisplayDate(entry.activityDate)}
                        </span>
                      </div>

                      <p className="text-sm text-[var(--color-text-primary)] leading-relaxed whitespace-pre-line">
                        {entry.activitySummary}
                      </p>

                      {entry.keyTakeaway && (
                        <p className="rounded-md bg-[var(--color-surface-subtle)] border border-[var(--color-border)] px-3 py-2 text-xs text-[var(--color-text-secondary)]">
                          <strong className="text-[var(--color-text-primary)]">
                            Takeaway:
                          </strong>{" "}
                          {entry.keyTakeaway}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--color-border)]">
                      <div className="flex flex-wrap gap-1.5">
                        {entry.toolsUsed.map((tool) => (
                          <span
                            key={tool}
                            className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>

                      <Link
                        href={`/dashboard?week=${wk}&day=${entry.dayNumber}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline ml-auto"
                      >
                        <span>Open in Logbook</span>
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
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
