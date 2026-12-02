"use client";

import { useMemo, useState } from "react";
import {
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Image as ImageIcon,
  Lock,
  Pencil,
} from "lucide-react";
import {
  formatDisplayDate,
  isFutureSlotDate,
  resolveDefaultActiveSlot,
  validateStartDate,
} from "@/lib/date-engine";
import type {
  SerializedDaySlot,
  SerializedPlacement,
  SerializedWeek,
} from "@/lib/placement-service";
import { AppHeader } from "./AppHeader";
import { DailyEntryEditor } from "./DailyEntryEditor";
import { WeeklyDiagramStudio } from "./WeeklyDiagramStudio";

interface DashboardShellProps {
  initialPlacement: SerializedPlacement;
  userEmail: string;
  lagosTodayIso: string;
  cloudinaryConfigured: boolean;
  initialWeekNumber?: number | null;
  initialDayNumber?: number | null;
}

export function DashboardShell({
  initialPlacement,
  userEmail,
  lagosTodayIso,
  cloudinaryConfigured,
  initialWeekNumber,
  initialDayNumber,
}: DashboardShellProps) {
  const defaultSlot = useMemo(
    () => resolveDefaultActiveSlot(initialPlacement.weeks, lagosTodayIso),
    [initialPlacement.weeks, lagosTodayIso]
  );

  const [placement, setPlacement] = useState(initialPlacement);
  const [activeWeekNumber, setActiveWeekNumber] = useState(
    initialWeekNumber &&
      initialWeekNumber >= 1 &&
      initialWeekNumber <= initialPlacement.weeks.length
      ? initialWeekNumber
      : defaultSlot.weekNumber
  );
  const [activeDayNumber, setActiveDayNumber] = useState(
    initialDayNumber && initialDayNumber >= 1 && initialDayNumber <= 6
      ? initialDayNumber
      : defaultSlot.dayNumber
  );

  const [editingDate, setEditingDate] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState(
    initialPlacement.startDate
  );
  const [dateError, setDateError] = useState<string | null>(null);
  const [savingDate, setSavingDate] = useState(false);

  const activeWeek =
    placement.weeks.find((w) => w.weekNumber === activeWeekNumber) ??
    placement.weeks[0];

  const activeEntry =
    activeWeek?.entries.find((e) => e.dayNumber === activeDayNumber) ??
    activeWeek?.entries[0];

  const totalSlots = placement.weeks.reduce(
    (sum, w) => sum + w.entries.length,
    0
  );

  function handleSelectWeek(weekNumber: number) {
    setActiveWeekNumber(weekNumber);
    const targetWeek = placement.weeks.find((w) => w.weekNumber === weekNumber);
    if (!targetWeek) return;
    const todayInWeek = targetWeek.entries.find(
      (e) => e.activityDate === lagosTodayIso
    );
    if (todayInWeek) {
      setActiveDayNumber(todayInWeek.dayNumber);
    } else if (
      !targetWeek.entries.some((e) => e.dayNumber === activeDayNumber)
    ) {
      setActiveDayNumber(1);
    }
  }

  function handleEntrySaved(
    updatedEntry: SerializedDaySlot,
    loggedEntryCount: number,
    startDateLocked: boolean
  ) {
    setPlacement((prev) => ({
      ...prev,
      loggedEntryCount,
      startDateLocked,
      weeks: prev.weeks.map((week) =>
        week.weekNumber !== activeWeek.weekNumber
          ? week
          : {
              ...week,
              entries: week.entries.map((entry) =>
                entry.id === updatedEntry.id ? updatedEntry : entry
              ),
            }
      ),
    }));
  }

  function handleWeekUpdated(updatedWeek: SerializedWeek) {
    setPlacement((prev) => ({
      ...prev,
      weeks: prev.weeks.map((week) =>
        week.weekNumber === updatedWeek.weekNumber ? updatedWeek : week
      ),
    }));
  }

  async function handleSaveStartDate(e: React.FormEvent) {
    e.preventDefault();
    setDateError(null);

    const check = validateStartDate(draftStartDate);
    if (!check.ok) {
      setDateError(check.error);
      return;
    }

    setSavingDate(true);
    try {
      const res = await fetch("/api/placement", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: check.isoDate }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        placement?: SerializedPlacement;
        error?: string;
      };

      if (!res.ok || !data.placement) {
        setDateError(data.error ?? "Unable to update start date.");
        setSavingDate(false);
        return;
      }

      setPlacement(data.placement);
      setDraftStartDate(data.placement.startDate);
      const nextDefault = resolveDefaultActiveSlot(
        data.placement.weeks,
        lagosTodayIso
      );
      setActiveWeekNumber(nextDefault.weekNumber);
      setActiveDayNumber(nextDefault.dayNumber);
      setEditingDate(false);
    } catch {
      setDateError("Network error while updating start date.");
    } finally {
      setSavingDate(false);
    }
  }

  const progressPercent =
    totalSlots > 0
      ? Math.min(100, Math.round((placement.loggedEntryCount / totalSlots) * 100))
      : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-background)]">
      <AppHeader activeTab="logbook" userEmail={userEmail} />

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-6"
      >
        {/* Clean Page Header (directly on canvas — no outer box or noisy status pills) */}
        <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 px-0.5">
          <div>
            <h1 className="text-[26px] sm:text-[32px] font-semibold tracking-tight text-[var(--color-text-primary)] leading-tight">
              {placement.companyName}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
              {placement.studentName}
              <span aria-hidden="true" className="mx-2 text-[var(--color-border-strong)]">
                ·
              </span>
              <span className="font-mono text-[13px]">{placement.matricNo}</span>
              <span aria-hidden="true" className="mx-2 text-[var(--color-border-strong)]">
                ·
              </span>
              {placement.department}
              <span aria-hidden="true" className="mx-2 text-[var(--color-border-strong)]">
                ·
              </span>
              Supervisor:{" "}
              <span className="font-medium text-[var(--color-text-primary)]">
                {placement.industrySupervisorName}
              </span>
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                {placement.loggedEntryCount} of {totalSlots} days logged
              </span>
              <div
                aria-hidden="true"
                className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--color-input-bg)] border border-[var(--color-border)]"
              >
                <div
                  className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>
                  {formatDisplayDate(placement.startDate)} –{" "}
                  {formatDisplayDate(
                    placement.weeks[placement.weeks.length - 1]?.endDate ?? ""
                  )}
                </span>
              </span>

              {placement.startDateLocked ? (
                <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                  <Lock className="h-3 w-3" strokeWidth={1.75} />
                  <span>Start date locked</span>
                </span>
              ) : !editingDate ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraftStartDate(placement.startDate);
                    setDateError(null);
                    setEditingDate(true);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-[var(--color-primary)] hover:underline"
                >
                  <Pencil className="h-3 w-3" strokeWidth={1.75} />
                  <span>Edit start date</span>
                </button>
              ) : (
                <form
                  onSubmit={handleSaveStartDate}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <label htmlFor="editStartDate" className="sr-only">
                    SIWES Start Date
                  </label>
                  <input
                    id="editStartDate"
                    type="date"
                    value={draftStartDate}
                    onChange={(e) => setDraftStartDate(e.target.value)}
                    className="min-h-[32px] rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-2.5 py-1 font-mono text-xs text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingDate}
                    className="min-h-[32px] rounded-lg bg-[var(--color-primary)] px-2.5 py-1 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
                  >
                    {savingDate ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingDate(false)}
                    className="min-h-[32px] rounded-lg px-2 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-input-bg)]"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>

            {dateError && (
              <p
                role="alert"
                className="text-xs font-medium text-[var(--color-danger-text)]"
              >
                {dateError}
              </p>
            )}
          </div>
        </section>

        {/* Main 2-Column Workspace: Left Week Rail + Unified Writing Surface */}
        <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-6 items-start">
          {/* Mobile Compact Week Strip */}
          <section
            aria-label="16-week schedule selector"
            className="lg:hidden space-y-2"
          >
            <div className="flex items-center justify-between px-0.5">
              <span className="text-xs font-medium text-[var(--color-text-muted)]">
                Weeks 1–16
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveWeekNumber(defaultSlot.weekNumber);
                  setActiveDayNumber(defaultSlot.dayNumber);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)]"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Active Day</span>
              </button>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 snap-x">
              {placement.weeks.map((week) => {
                const isSelected = week.weekNumber === activeWeek.weekNumber;
                const loggedInWeek = week.entries.filter((e) =>
                  Boolean(e.loggedAt || e.activitySummary?.trim())
                ).length;

                return (
                  <button
                    key={week.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectWeek(week.weekNumber)}
                    className={`snap-start shrink-0 min-h-[42px] rounded-[10px] px-3 py-1.5 text-left transition-colors duration-150 ${
                      isSelected
                        ? "bg-[var(--color-text-primary)] text-white"
                        : "bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-primary)]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold">
                        W{week.weekNumber}
                      </span>
                      <span
                        className={`text-[10px] font-mono ${
                          isSelected ? "text-white/75" : "text-[var(--color-text-muted)]"
                        }`}
                      >
                        {loggedInWeek}/6
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Desktop 16-Week Rail (all 16 weeks visible without scrolling) */}
          <aside
            aria-label="16-week schedule"
            className="hidden lg:block surface-panel p-4 sticky top-[76px] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                Schedule
              </h2>
              <button
                type="button"
                onClick={() => {
                  setActiveWeekNumber(defaultSlot.weekNumber);
                  setActiveDayNumber(defaultSlot.dayNumber);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Today</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {placement.weeks.map((week) => {
                const isSelected = week.weekNumber === activeWeek.weekNumber;
                const loggedInWeek = week.entries.filter((e) =>
                  Boolean(e.loggedAt || e.activitySummary?.trim())
                ).length;

                return (
                  <button
                    key={week.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectWeek(week.weekNumber)}
                    className={`min-h-[50px] rounded-[10px] px-2.5 py-2 text-left transition-colors duration-150 ${
                      isSelected
                        ? "bg-[var(--color-text-primary)] text-white"
                        : "bg-[var(--color-input-bg)]/60 text-[var(--color-text-primary)] hover:bg-[var(--color-input-bg)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold">
                        W{week.weekNumber}
                      </span>
                      <span
                        className={`text-[10px] font-mono ${
                          isSelected
                            ? "text-white/75"
                            : loggedInWeek === 6
                              ? "text-[var(--color-success-text)]"
                              : "text-[var(--color-text-muted)]"
                        }`}
                      >
                        {loggedInWeek}/6
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 flex items-center justify-between text-[10px] ${
                        isSelected
                          ? "text-white/75"
                          : "text-[var(--color-text-muted)]"
                      }`}
                    >
                      <span>{formatDisplayDate(week.startDate).slice(0, 6)}</span>
                      {week.diagramUrl && (
                        <ImageIcon
                          aria-label="Weekly diagram attached"
                          className="h-2.5 w-2.5 shrink-0"
                          strokeWidth={1.75}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Week Unified Workspace */}
          {activeWeek && activeEntry && (
            <section className="surface-panel overflow-hidden">
              {/* Week Header + Clean Segmented Mon–Sat Selector */}
              <div className="px-5 sm:px-8 pt-6 pb-5 border-b border-[var(--color-border)] space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--color-text-primary)]">
                    Week {activeWeek.weekNumber}
                  </h2>
                  <p className="text-xs font-mono text-[var(--color-text-muted)]">
                    {formatDisplayDate(activeWeek.startDate)} —{" "}
                    {formatDisplayDate(activeWeek.endDate)}
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label={`Week ${activeWeek.weekNumber} working days`}
                  className="grid grid-cols-3 sm:grid-cols-6 gap-1 rounded-[11px] bg-[var(--color-input-bg)] p-1"
                >
                  {activeWeek.entries.map((entry) => {
                    const isSelected = entry.dayNumber === activeEntry.dayNumber;
                    const isToday = entry.activityDate === lagosTodayIso;
                    const isLocked = isFutureSlotDate(
                      entry.activityDate,
                      lagosTodayIso
                    );
                    const isLogged = Boolean(
                      entry.loggedAt || entry.activitySummary?.trim()
                    );

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setActiveDayNumber(entry.dayNumber)}
                        className={`min-h-[48px] rounded-[8px] px-2.5 py-1.5 text-left transition-all duration-150 ${
                          isSelected
                            ? "bg-[var(--color-surface)] shadow-[0_1px_2px_rgba(0,0,0,0.07)]"
                            : "hover:bg-[var(--color-surface)]/60"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-xs font-semibold ${
                              isSelected
                                ? "text-[var(--color-text-primary)]"
                                : isLocked
                                  ? "text-[var(--color-text-muted)]"
                                  : "text-[var(--color-text-secondary)]"
                            }`}
                          >
                            {entry.weekdayName.slice(0, 3)}
                          </span>
                          {isLocked ? (
                            <Lock
                              aria-label="Locked"
                              className="h-3 w-3 text-[var(--color-text-muted)]"
                              strokeWidth={1.75}
                            />
                          ) : isLogged ? (
                            <CheckCircle2
                              aria-label="Logged"
                              className="h-3.5 w-3.5 text-[var(--color-success-text)]"
                              strokeWidth={1.85}
                            />
                          ) : isToday ? (
                            <span className="text-[10px] font-semibold text-[var(--color-primary)]">
                              Today
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--color-text-muted)]">
                          {formatDisplayDate(entry.activityDate).slice(0, 6)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Seamless Daily Entry Editor */}
              <div className="px-5 sm:px-8 py-6">
                <DailyEntryEditor
                  key={activeEntry.id}
                  entry={activeEntry}
                  weekNumber={activeWeek.weekNumber}
                  lagosTodayIso={lagosTodayIso}
                  onEntrySaved={handleEntrySaved}
                />
              </div>

              {/* Seamless Weekly Diagram Section */}
              <div className="px-5 sm:px-8 py-6 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                <WeeklyDiagramStudio
                  key={`${activeWeek.id}-${activeWeek.diagramUrl ?? "empty"}`}
                  week={activeWeek}
                  cloudinaryConfigured={cloudinaryConfigured}
                  onWeekUpdated={handleWeekUpdated}
                />
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
