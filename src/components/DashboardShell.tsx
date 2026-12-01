"use client";

import { useMemo, useState } from "react";
import {
  Calendar,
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
    // Prefer Today if inside this week; otherwise keep dayNumber or pick Day 1.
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

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader activeTab="logbook" userEmail={userEmail} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Placement Summary Glass Card */}
        <section className="crystalline-card rounded-3xl p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#0071e3]/10 px-2.5 py-0.5 text-xs font-medium text-[#0071e3]">
                  16-Week Active Placement
                </span>
                <span className="font-mono text-xs text-slate-500">
                  {placement.matricNo}
                </span>
              </div>
              <h1 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
                {placement.companyName}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {placement.studentName} · {placement.department} · Supervisor:{" "}
                <span className="text-slate-700 font-medium">
                  {placement.industrySupervisorName}
                </span>
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-2 shrink-0">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-left sm:text-right">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Logbook Progress
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                  {placement.loggedEntryCount} / {totalSlots} days logged
                </p>
              </div>
            </div>
          </div>

          {/* Start Date Bar + Lock Policy (OQ-07) */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>
                Start Date:{" "}
                <strong className="font-mono text-slate-900">
                  {formatDisplayDate(placement.startDate)}
                </strong>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Ends:{" "}
                <strong className="font-mono text-slate-900">
                  {formatDisplayDate(
                    placement.weeks[placement.weeks.length - 1]?.endDate ?? ""
                  )}
                </strong>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Today (WAT):{" "}
                <strong className="font-mono text-slate-900">
                  {formatDisplayDate(lagosTodayIso)}
                </strong>
              </span>
            </div>

            {placement.startDateLocked ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Lock className="h-3.5 w-3.5" />
                Start Date locked (entries logged)
              </span>
            ) : !editingDate ? (
              <button
                type="button"
                onClick={() => {
                  setDraftStartDate(placement.startDate);
                  setDateError(null);
                  setEditingDate(true);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0071e3] hover:underline self-start sm:self-auto"
              >
                <Pencil className="h-3 w-3" />
                Edit Start Date
              </button>
            ) : (
              <form
                onSubmit={handleSaveStartDate}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="date"
                  value={draftStartDate}
                  onChange={(e) => setDraftStartDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-[#0071e3] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingDate}
                  className="rounded-xl bg-[#0071e3] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0062c4] disabled:opacity-60"
                >
                  {savingDate ? "Saving..." : "Update"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingDate(false)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>

          {dateError && (
            <p className="mt-2 text-xs font-medium text-red-600">{dateError}</p>
          )}
        </section>

        {/* Horizontal 16-Week Progress Strip */}
        <section aria-label="16-week selector">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              16-Week Schedule (W1–W16)
            </h2>
            <span className="text-xs text-slate-400">
              {placement.weeks.length} weeks · {totalSlots} Mon–Sat slots
            </span>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 snap-x">
            {placement.weeks.map((week) => {
              const isSelected = week.weekNumber === activeWeek.weekNumber;
              const loggedInWeek = week.entries.filter(
                (e) => Boolean(e.loggedAt || e.activitySummary?.trim())
              ).length;

              return (
                <button
                  key={week.id}
                  type="button"
                  onClick={() => handleSelectWeek(week.weekNumber)}
                  className={`snap-start shrink-0 rounded-2xl px-3.5 py-2.5 text-left transition-all border ${
                    isSelected
                      ? "bg-[#0071e3] text-white border-[#0071e3] shadow-sm"
                      : "bg-white/85 text-slate-700 border-slate-200/80 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      W{week.weekNumber}
                    </span>
                    <span
                      className={`text-[10px] font-mono ${
                        isSelected ? "text-white/85" : "text-slate-400"
                      }`}
                    >
                      {loggedInWeek}/6
                    </span>
                  </div>
                  <div
                    className={`mt-0.5 flex items-center gap-1.5 font-mono text-[10px] ${
                      isSelected ? "text-white/80" : "text-slate-400"
                    }`}
                  >
                    <span>{formatDisplayDate(week.startDate).slice(0, 6)}</span>
                    {week.diagramUrl && (
                      <ImageIcon
                        aria-label="Has weekly diagram"
                        className="h-2.5 w-2.5"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Week Workspace: Mon-Sat Tabs + Editor + Diagram Studio */}
        {activeWeek && activeEntry && (
          <section className="crystalline-card rounded-3xl p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                  Week {activeWeek.weekNumber}
                </h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">
                  {formatDisplayDate(activeWeek.startDate)} —{" "}
                  {formatDisplayDate(activeWeek.endDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveWeekNumber(defaultSlot.weekNumber);
                  setActiveDayNumber(defaultSlot.dayNumber);
                }}
                className="self-start rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                Jump to Active Day
              </button>
            </div>

            {/* Day 1-6 Selector Tabs */}
            <div
              role="tablist"
              aria-label={`Week ${activeWeek.weekNumber} working days`}
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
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
                    className={`rounded-2xl border p-3 text-left transition ${
                      isSelected
                        ? "border-[#0071e3] bg-[#0071e3]/8 ring-2 ring-[#0071e3]/20"
                        : "border-slate-200/80 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-slate-900">
                        {entry.weekdayName.slice(0, 3)}
                      </span>
                      {isLocked ? (
                        <Lock className="h-3 w-3 text-amber-600" />
                      ) : isLogged ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : isToday ? (
                        <span className="h-2 w-2 rounded-full bg-[#0071e3]" />
                      ) : null}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      {formatDisplayDate(entry.activityDate).slice(0, 6)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {isToday
                        ? "Today"
                        : isLocked
                          ? "Locked"
                          : isLogged
                            ? "Logged"
                            : "Open"}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Day Editor */}
            <DailyEntryEditor
              key={activeEntry.id}
              entry={activeEntry}
              weekNumber={activeWeek.weekNumber}
              lagosTodayIso={lagosTodayIso}
              onEntrySaved={handleEntrySaved}
            />

            {/* Weekly Diagram Studio */}
            <WeeklyDiagramStudio
              key={`${activeWeek.id}-${activeWeek.diagramUrl ?? "empty"}`}
              week={activeWeek}
              cloudinaryConfigured={cloudinaryConfigured}
              onWeekUpdated={handleWeekUpdated}
            />
          </section>
        )}
      </main>
    </div>
  );
}
