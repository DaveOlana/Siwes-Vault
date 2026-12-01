"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Plus,
  Save,
  X,
} from "lucide-react";
import { formatDisplayDate, isFutureSlotDate } from "@/lib/date-engine";
import type { SerializedDaySlot } from "@/lib/placement-service";

interface DailyEntryEditorProps {
  entry: SerializedDaySlot;
  weekNumber: number;
  lagosTodayIso: string;
  onEntrySaved: (
    updated: SerializedDaySlot,
    loggedEntryCount: number,
    startDateLocked: boolean
  ) => void;
}

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

function formatShortTime(isoTimestamp: string | null): string {
  if (!isoTimestamp) return "";
  try {
    return new Intl.DateTimeFormat("en-NG", {
      timeZone: "Africa/Lagos",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoTimestamp));
  } catch {
    return "";
  }
}

export function DailyEntryEditor({
  entry,
  weekNumber,
  lagosTodayIso,
  onEntrySaved,
}: DailyEntryEditorProps) {
  const isToday = entry.activityDate === lagosTodayIso;
  const isFutureLocked = isFutureSlotDate(entry.activityDate, lagosTodayIso);

  const [summary, setSummary] = useState(entry.activitySummary ?? "");
  const [toolsUsed, setToolsUsed] = useState<string[]>(entry.toolsUsed ?? []);
  const [toolDraft, setToolDraft] = useState("");
  const [takeaway, setTakeaway] = useState(entry.keyTakeaway ?? "");
  const [saveState, setSaveState] = useState<SaveState>(
    entry.loggedAt ? "saved" : "idle"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(entry.loggedAt);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeEntryIdRef = useRef(entry.id);

  useEffect(() => {
    activeEntryIdRef.current = entry.id;
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [entry.id]);

  const persistEntry = useCallback(
    async (
      snapshot: {
        entryId: string;
        summary: string;
        toolsUsed: string[];
        takeaway: string;
      },
      options?: { requireNonEmptyFeedback?: boolean }
    ) => {
      if (isFutureLocked) return;

      const trimmedSummary = snapshot.summary.trim();

      if (!trimmedSummary) {
        if (options?.requireNonEmptyFeedback) {
          setSaveState("error");
          setErrorMessage("Write a short summary of your work before saving.");
        }
        return;
      }

      setSaveState("saving");
      setErrorMessage(null);

      try {
        const res = await fetch(`/api/entries/${snapshot.entryId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            activitySummary: trimmedSummary,
            toolsUsed: snapshot.toolsUsed,
            keyTakeaway: snapshot.takeaway.trim() || null,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          entry?: SerializedDaySlot;
          loggedEntryCount?: number;
          startDateLocked?: boolean;
          error?: string;
        };

        if (!res.ok || !data.entry) {
          if (activeEntryIdRef.current === snapshot.entryId) {
            setSaveState("error");
            setErrorMessage(
              data.error ?? "Could not save your entry. Try again."
            );
          }
          return;
        }

        if (activeEntryIdRef.current === data.entry.id) {
          setSaveState("saved");
          setLastSavedAt(data.entry.loggedAt);
        }

        onEntrySaved(
          data.entry,
          data.loggedEntryCount ?? 1,
          data.startDateLocked ?? true
        );
      } catch {
        if (activeEntryIdRef.current === snapshot.entryId) {
          setSaveState("error");
          setErrorMessage("Network error while saving. Check your connection.");
        }
      }
    },
    [isFutureLocked, onEntrySaved]
  );

  const scheduleAutosave = useCallback(
    (nextSnapshot: {
      entryId: string;
      summary: string;
      toolsUsed: string[];
      takeaway: string;
    }) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setErrorMessage(null);
      setSaveState("dirty");

      if (!nextSnapshot.summary.trim()) return;

      timerRef.current = setTimeout(() => {
        void persistEntry(nextSnapshot, { requireNonEmptyFeedback: false });
      }, 900);
    },
    [persistEntry]
  );

  function addToolTag(raw: string) {
    const clean = raw.trim().replace(/,+$/, "").trim();
    if (!clean) return;
    const exists = toolsUsed.some(
      (t) => t.toLowerCase() === clean.toLowerCase()
    );
    if (exists) {
      setToolDraft("");
      return;
    }
    const next = [...toolsUsed, clean].slice(0, 20);
    setToolsUsed(next);
    setToolDraft("");
    scheduleAutosave({
      entryId: entry.id,
      summary,
      toolsUsed: next,
      takeaway,
    });
  }

  function removeToolTag(tagToRemove: string) {
    const next = toolsUsed.filter((t) => t !== tagToRemove);
    setToolsUsed(next);
    scheduleAutosave({
      entryId: entry.id,
      summary,
      toolsUsed: next,
      takeaway,
    });
  }

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 space-y-4">
      {/* Slot Header & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Week {weekNumber} · Day {entry.dayNumber} · Slot #{entry.slotIndex}
            </span>
            {isToday && (
              <span className="inline-flex items-center rounded-full bg-[#0071e3]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0071e3]">
                Today (WAT)
              </span>
            )}
            {isFutureLocked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                <Lock className="h-3 w-3" />
                Future Date Locked
              </span>
            )}
          </div>
          <h3 className="mt-1 text-base sm:text-lg font-semibold text-slate-900">
            {entry.weekdayName}, {formatDisplayDate(entry.activityDate)}
          </h3>
        </div>

        {/* Live Save Indicator */}
        {!isFutureLocked && (
          <div className="flex items-center gap-2 text-xs">
            {saveState === "saving" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 font-medium text-[#0071e3]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving...
              </span>
            )}
            {saveState === "saved" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved{lastSavedAt ? ` at ${formatShortTime(lastSavedAt)}` : ""}
              </span>
            )}
            {saveState === "dirty" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 font-medium text-amber-700">
                <Clock className="h-3.5 w-3.5" />
                Unsaved changes
              </span>
            )}
            {saveState === "error" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 font-medium text-red-700">
                <AlertCircle className="h-3.5 w-3.5" />
                Save failed
              </span>
            )}
          </div>
        )}
      </div>

      {isFutureLocked ? (
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-sm text-amber-900 flex items-start gap-3">
          <Lock className="h-4.5 w-4.5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">
              You cannot log future dates yet.
            </p>
            <p className="mt-0.5 text-xs text-amber-800">
              This slot opens on {formatDisplayDate(entry.activityDate)} (Africa/Lagos time). Select Today or an earlier day to log work.
            </p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (timerRef.current) clearTimeout(timerRef.current);
            void persistEntry(
              { entryId: entry.id, summary, toolsUsed, takeaway },
              { requireNonEmptyFeedback: true }
            );
          }}
          className="space-y-4"
        >
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 flex items-center justify-between gap-3"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() =>
                  void persistEntry(
                    { entryId: entry.id, summary, toolsUsed, takeaway },
                    { requireNonEmptyFeedback: true }
                  )
                }
                className="underline shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          <div>
            <label
              htmlFor="activitySummary"
              className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Work Summary *
            </label>
            <textarea
              id="activitySummary"
              rows={4}
              value={summary}
              onChange={(e) => {
                const next = e.target.value;
                setSummary(next);
                scheduleAutosave({
                  entryId: entry.id,
                  summary: next,
                  toolsUsed,
                  takeaway,
                });
              }}
              placeholder="Write what you worked on today, tasks completed, or systems observed..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0071e3] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/10 transition"
            />
          </div>

          <div>
            <label
              htmlFor="toolsInput"
              className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Tools &amp; Skills Used (Optional)
            </label>

            {toolsUsed.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {toolsUsed.map((tool) => (
                  <span
                    key={tool}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    <span>{tool}</span>
                    <button
                      type="button"
                      onClick={() => removeToolTag(tool)}
                      aria-label={`Remove ${tool}`}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                id="toolsInput"
                type="text"
                value={toolDraft}
                onChange={(e) => setToolDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addToolTag(toolDraft);
                  }
                }}
                placeholder="Type a tool (e.g. PostgreSQL, Multimeter) and press Enter"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0071e3] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/10 transition"
              />
              <button
                type="button"
                onClick={() => addToolTag(toolDraft)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="keyTakeaway"
              className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Key Takeaway (Optional)
            </label>
            <input
              id="keyTakeaway"
              type="text"
              maxLength={300}
              value={takeaway}
              onChange={(e) => {
                const next = e.target.value;
                setTakeaway(next);
                scheduleAutosave({
                  entryId: entry.id,
                  summary,
                  toolsUsed,
                  takeaway: next,
                });
              }}
              placeholder="Write one key lesson from today..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0071e3] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/10 transition"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-xs text-slate-400">
              Changes autosave shortly after you stop typing.
            </p>
            <button
              type="submit"
              disabled={saveState === "saving"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0071e3] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0062c4] disabled:opacity-60 transition"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Entry</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
