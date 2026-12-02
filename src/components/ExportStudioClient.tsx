"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  Printer,
  Save,
  Sparkles,
} from "lucide-react";
import type {
  SerializedMonthlySummary,
  SerializedPlacement,
} from "@/lib/placement-service";
import {
  MONTHLY_SUMMARY_WINDOWS,
  draftMonthlySummaryFromWeeks,
} from "@/lib/report-builder";
import { AppHeader } from "./AppHeader";
import { FinalReportBuilderView } from "./FinalReportBuilderView";
import { OfficialLogbookPrintView } from "./OfficialLogbookPrintView";

interface ExportStudioClientProps {
  initialPlacement: SerializedPlacement;
  userEmail: string;
}

export function ExportStudioClient({
  initialPlacement,
  userEmail,
}: ExportStudioClientProps) {
  const [placement, setPlacement] = useState(initialPlacement);
  const [activeTab, setActiveTab] = useState<"logbook" | "report">("logbook");
  const [includeCoverSheet, setIncludeCoverSheet] = useState(true);
  const [includeEmptyWeeks, setIncludeEmptyWeeks] = useState(true);
  const [showMonthlyEditor, setShowMonthlyEditor] = useState(false);

  const [drafts, setDrafts] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    for (const win of MONTHLY_SUMMARY_WINDOWS) {
      const saved = initialPlacement.monthlySummaries.find(
        (m) => m.monthNumber === win.monthNumber
      );
      init[win.monthNumber] =
        saved?.summaryText ??
        draftMonthlySummaryFromWeeks(initialPlacement, win.monthNumber);
    }
    return init;
  });

  const [savingMonth, setSavingMonth] = useState<number | null>(null);
  const [savedMonth, setSavedMonth] = useState<number | null>(null);
  const [monthError, setMonthError] = useState<string | null>(null);

  async function handleSaveMonthlySummary(monthNumber: number) {
    setSavingMonth(monthNumber);
    setSavedMonth(null);
    setMonthError(null);

    try {
      const res = await fetch(`/api/monthly-summaries/${monthNumber}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ summaryText: drafts[monthNumber] ?? "" }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        monthlySummary?: SerializedMonthlySummary;
        error?: string;
      };

      if (!res.ok || !data.monthlySummary) {
        setMonthError(data.error ?? "Could not save monthly summary.");
        setSavingMonth(null);
        return;
      }

      const saved = data.monthlySummary;
      setPlacement((prev) => {
        const others = prev.monthlySummaries.filter(
          (m) => m.monthNumber !== saved.monthNumber
        );
        return {
          ...prev,
          monthlySummaries: [...others, saved].sort(
            (a, b) => a.monthNumber - b.monthNumber
          ),
        };
      });
      setSavedMonth(monthNumber);
    } catch {
      setMonthError("Network error while saving monthly summary.");
    } finally {
      setSavingMonth(null);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-background)]">
      <AppHeader activeTab="export" userEmail={userEmail} />

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-6"
      >
        {/* Page Heading (Hidden when printing) */}
        <div className="no-print flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 px-0.5">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-tight text-[var(--color-text-primary)] leading-tight">
              Export Studio
            </h1>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Print your A4 Official YABATECH Logbook PDF or export your Final Report starter (Chapters 2–4).
            </p>
          </div>

          <div className="inline-flex rounded-[10px] bg-[var(--color-input-bg)] p-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab("logbook")}
              className={`inline-flex items-center gap-1.5 min-h-[34px] rounded-[7px] px-3.5 py-1 text-xs font-medium transition-all duration-150 ${
                activeTab === "logbook"
                  ? "bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Official Logbook PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("report")}
              className={`inline-flex items-center gap-1.5 min-h-[34px] rounded-[7px] px-3.5 py-1 text-xs font-medium transition-all duration-150 ${
                activeTab === "report"
                  ? "bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Final Report Builder</span>
            </button>
          </div>
        </div>

        {/* Studio Controls (Hidden when printing) */}
        <section className="no-print surface-panel p-5 sm:p-6 space-y-4">
          {/* 5-Week Monthly Summaries Editor */}
          <div>
            <button
              type="button"
              aria-expanded={showMonthlyEditor}
              onClick={() => setShowMonthlyEditor((prev) => !prev)}
              className="w-full min-h-[48px] flex items-center justify-between text-left rounded-[10px] bg-[var(--color-input-bg)] px-4 py-3 hover:bg-[#ebebf0] transition-colors duration-150"
            >
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                  Monthly Summaries of Work Experience (After Every 5 Weeks)
                </p>
                <p className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
                  Edit or auto-draft summaries for Weeks 1–5, 6–10, 11–15, and Week 16 before exporting.
                </p>
              </div>
              {showMonthlyEditor ? (
                <ChevronUp
                  className="h-4 w-4 text-[var(--color-text-muted)] shrink-0"
                  strokeWidth={1.75}
                />
              ) : (
                <ChevronDown
                  className="h-4 w-4 text-[var(--color-text-muted)] shrink-0"
                  strokeWidth={1.75}
                />
              )}
            </button>

            {showMonthlyEditor && (
              <div className="mt-4 space-y-4">
                {monthError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2 text-xs font-medium text-[var(--color-danger-text)]"
                  >
                    {monthError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {MONTHLY_SUMMARY_WINDOWS.map((win) => (
                    <div
                      key={win.monthNumber}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold text-[var(--color-text-primary)]">
                          {win.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setDrafts((prev) => ({
                              ...prev,
                              [win.monthNumber]: draftMonthlySummaryFromWeeks(
                                placement,
                                win.monthNumber
                              ),
                            }))
                          }
                          className="inline-flex items-center gap-1 min-h-[28px] text-[11px] font-medium text-[var(--color-primary)] hover:underline"
                        >
                          <Sparkles className="h-3 w-3" strokeWidth={1.75} />
                          <span>Auto-Draft</span>
                        </button>
                      </div>

                      <textarea
                        rows={4}
                        aria-label={win.title}
                        value={drafts[win.monthNumber] ?? ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [win.monthNumber]: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                      />

                      <div className="flex items-center justify-between gap-2">
                        {savedMonth === win.monthNumber ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-success-text)]">
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                            <span>Saved</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-[var(--color-text-muted)]">
                            Included after Week {win.endWeek}
                          </span>
                        )}

                        <button
                          type="button"
                          disabled={savingMonth === win.monthNumber}
                          onClick={() =>
                            void handleSaveMonthlySummary(win.monthNumber)
                          }
                          className="inline-flex items-center gap-1 min-h-[34px] rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
                        >
                          {savingMonth === win.monthNumber ? (
                            <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.75} />
                          ) : (
                            <Save className="h-3 w-3" strokeWidth={1.75} />
                          )}
                          <span>Save Summary</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {activeTab === "logbook" && (
            <div className="border-t border-[var(--color-border)] pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--color-text-secondary)]">
                <label className="inline-flex items-center gap-2 min-h-[32px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCoverSheet}
                    onChange={(e) => setIncludeCoverSheet(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--color-border-strong)] text-[var(--color-primary)]"
                  />
                  <span>Include Cover Sheet (Page 01)</span>
                </label>

                <label className="inline-flex items-center gap-2 min-h-[32px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeEmptyWeeks}
                    onChange={(e) => setIncludeEmptyWeeks(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--color-border-strong)] text-[var(--color-primary)]"
                  />
                  <span>Include Unlogged Weeks</span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)] transition-colors duration-150"
              >
                <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Print / Save A4 Logbook PDF</span>
              </button>
            </div>
          )}
        </section>

        {/* Tab Body */}
        {activeTab === "logbook" ? (
          <OfficialLogbookPrintView
            placement={placement}
            includeCoverSheet={includeCoverSheet}
            includeEmptyWeeks={includeEmptyWeeks}
          />
        ) : (
          <FinalReportBuilderView placement={placement} />
        )}
      </main>
    </div>
  );
}
