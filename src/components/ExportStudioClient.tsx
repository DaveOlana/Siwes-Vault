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
    <div className="min-h-screen flex flex-col">
      <AppHeader activeTab="export" userEmail={userEmail} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Studio Header & Tabs (Hidden when printing) */}
        <section className="no-print crystalline-card rounded-3xl p-5 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
                Export Studio
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Print your A4 Official YABATECH Logbook PDF or export your Final Report starter (Chapters 2–4).
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
              <button
                type="button"
                onClick={() => setActiveTab("logbook")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  activeTab === "logbook"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Official Logbook PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("report")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  activeTab === "report"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Final Report Builder</span>
              </button>
            </div>
          </div>

          {/* 5-Week Monthly Summaries Editor Toggle */}
          <div className="border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setShowMonthlyEditor((prev) => !prev)}
              className="w-full flex items-center justify-between text-left rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 hover:bg-slate-50 transition"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Monthly Summaries of Work Experience (After Every 5 Weeks)
                </p>
                <p className="text-[11px] text-slate-500">
                  Edit or auto-draft summaries for Weeks 1–5, 6–10, 11–15, and Week 16 before exporting.
                </p>
              </div>
              {showMonthlyEditor ? (
                <ChevronUp className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              )}
            </button>

            {showMonthlyEditor && (
              <div className="mt-4 space-y-4">
                {monthError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700"
                  >
                    {monthError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {MONTHLY_SUMMARY_WINDOWS.map((win) => (
                    <div
                      key={win.monthNumber}
                      className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold text-slate-900">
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
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0071e3] hover:underline"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Auto-Draft</span>
                        </button>
                      </div>

                      <textarea
                        rows={4}
                        value={drafts[win.monthNumber] ?? ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [win.monthNumber]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0071e3] focus:outline-none"
                      />

                      <div className="flex items-center justify-between gap-2">
                        {savedMonth === win.monthNumber ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Saved
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Included after Week {win.endWeek}
                          </span>
                        )}

                        <button
                          type="button"
                          disabled={savingMonth === win.monthNumber}
                          onClick={() =>
                            void handleSaveMonthlySummary(win.monthNumber)
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0071e3] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0062c4] disabled:opacity-60"
                        >
                          {savingMonth === win.monthNumber ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Save className="h-3 w-3" />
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

          {/* Print Options Bar for Official Logbook */}
          {activeTab === "logbook" && (
            <div className="border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCoverSheet}
                    onChange={(e) => setIncludeCoverSheet(e.target.checked)}
                    className="rounded border-slate-300 text-[#0071e3]"
                  />
                  <span>Include Cover Sheet (Page 01)</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeEmptyWeeks}
                    onChange={(e) => setIncludeEmptyWeeks(e.target.checked)}
                    className="rounded border-slate-300 text-[#0071e3]"
                  />
                  <span>Include Unlogged Weeks</span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0071e3] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#0062c4]"
              >
                <Printer className="h-3.5 w-3.5" />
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
