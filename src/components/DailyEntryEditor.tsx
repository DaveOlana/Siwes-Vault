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
    <div className="space-y-5">
      {/* Slot Header & Live Save Status */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            Day {entry.dayNumber} of 6
            {isToday && (
              <span className="ml-2 text-[var(--color-primary)] font-semibold">
                · Today
              </span>
            )}
          </p>
          <h3 className="mt-0.5 text-lg font-semibold tracking-tight text-[var(--color-text-primary)]">
            {entry.weekdayName}, {formatDisplayDate(entry.activityDate)}
          </h3>
        </div>

        {!isFutureLocked && (
          <div aria-live="polite" className="flex items-center text-xs">
            {saveState === "saving" && (
              <span className="inline-flex items-center gap-1.5 text-[var(--color-primary)] font-medium">
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                <span>Saving...</span>
              </span>
            )}
            {saveState === "saved" && (
              <span className="inline-flex items-center gap-1.5 text-[var(--color-success-text)] font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>
                  Saved{lastSavedAt ? ` at ${formatShortTime(lastSavedAt)}` : ""}
                </span>
              </span>
            )}
            {saveState === "dirty" && (
              <span className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)] font-medium">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Unsaved changes</span>
              </span>
            )}
            {saveState === "error" && (
              <span className="inline-flex items-center gap-1.5 text-[var(--color-danger-text)] font-medium">
                <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Save failed</span>
              </span>
            )}
          </div>
        )}
      </div>

      {isFutureLocked ? (
        <div className="rounded-xl bg-[var(--color-input-bg)] p-5 text-sm text-[var(--color-text-secondary)] flex items-start gap-3">
          <Lock
            className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-text-muted)]"
            strokeWidth={1.75}
          />
          <div>
            <p className="font-medium text-[var(--color-text-primary)]">
              This date is locked until {formatDisplayDate(entry.activityDate)}.
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Select Today or an earlier working day to log your activity.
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
              className="rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-danger-text)] flex items-center justify-between gap-3"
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
              className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
            >
              Work Summary *
            </label>
            <textarea
              id="activitySummary"
              rows={5}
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
              className="field-input px-3.5 py-3 text-sm leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="toolsInput"
                className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
              >
                Tools &amp; Skills Used
              </label>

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
                  placeholder="e.g. PostgreSQL, Multimeter"
                  className="field-input flex-1 min-h-[42px] px-3.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => addToolTag(toolDraft)}
                  className="inline-flex items-center gap-1 min-h-[42px] rounded-[10px] bg-[var(--color-input-bg)] px-3.5 py-2 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[#e8e8ed] transition-colors duration-150"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Add</span>
                </button>
              </div>

              {toolsUsed.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {toolsUsed.map((tool) => (
                    <span
                      key={tool}
                      className="inline-flex items-center gap-1 min-h-[26px] rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-text-primary)]"
                    >
                      <span>{tool}</span>
                      <button
                        type="button"
                        onClick={() => removeToolTag(tool)}
                        aria-label={`Remove ${tool}`}
                        className="inline-flex h-4 w-4 items-center justify-center rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                      >
                        <X className="h-3 w-3" strokeWidth={1.75} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="keyTakeaway"
                className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5"
              >
                Key Takeaway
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
                placeholder="One key lesson from today..."
                className="field-input min-h-[42px] px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-xs text-[var(--color-text-muted)]">
              Changes save automatically after you pause typing.
            </p>
            <button
              type="submit"
              disabled={saveState === "saving"}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-[10px] bg-[var(--color-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60 transition-colors duration-150"
            >
              <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Save Entry</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
