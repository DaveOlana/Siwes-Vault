"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, Printer } from "lucide-react";
import { formatDisplayDate } from "@/lib/date-engine";
import type { SerializedPlacement } from "@/lib/placement-service";
import {
  buildFinalReportData,
  formatFinalReportAsMarkdown,
  formatFinalReportAsPlainText,
} from "@/lib/report-builder";

interface FinalReportBuilderViewProps {
  placement: SerializedPlacement;
}

export function FinalReportBuilderView({
  placement,
}: FinalReportBuilderViewProps) {
  const report = useMemo(() => buildFinalReportData(placement), [placement]);
  const [copiedMode, setCopiedMode] = useState<"markdown" | "text" | null>(
    null
  );

  async function handleCopy(mode: "markdown" | "text") {
    const content =
      mode === "markdown"
        ? formatFinalReportAsMarkdown(report)
        : formatFinalReportAsPlainText(report);
    await navigator.clipboard.writeText(content);
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode(null), 2000);
  }

  function handleDownloadMarkdown() {
    const md = formatFinalReportAsMarkdown(report);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `siwes-final-report-${placement.matricNo.replace(/[^a-z0-9]/gi, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const c2 = report.chapter2;

  return (
    <div className="space-y-6">
      {/* Export Actions Bar */}
      <div className="no-print crystalline-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Final SIWES Report Starter (Chapters 2–4)
          </h2>
          <p className="text-xs text-slate-500">
            Compiled automatically from your placement setup, {c2.totalLoggedDays} logged days, diagrams, and monthly summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy("text")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copiedMode === "text" ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedMode === "text" ? "Copied Text" : "Copy Text"}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy("markdown")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copiedMode === "markdown" ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>
              {copiedMode === "markdown" ? "Copied Markdown" : "Copy Markdown"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download .md</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0071e3] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0062c4]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Report Document Body */}
      <article className="print-container bg-white text-slate-900 border border-slate-200 rounded-3xl p-6 sm:p-10 space-y-8">
        <header className="border-b border-slate-200 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            SIWES Technical Report Starter
          </p>
          <h1 className="mt-1 text-2xl font-bold text-black">
            {c2.companyName} — Industrial Training Report
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {c2.studentName} ({c2.matricNo}) · {c2.department}
          </p>
        </header>

        {/* Chapter 2 */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-black border-b border-slate-200 pb-1.5">
            Chapter 2 — Organization Profile &amp; Placement Particulars
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <strong>Host Organization:</strong> {c2.companyName}
            </div>
            <div>
              <strong>Industry Sector:</strong> {c2.companySector || "Not specified"}
            </div>
            <div>
              <strong>Organization Address:</strong>{" "}
              {c2.companyAddress || "Not specified"}
            </div>
            <div>
              <strong>Assigned Unit:</strong> {c2.assignedUnit || "Not specified"}
            </div>
            <div>
              <strong>Industry Supervisor:</strong> {c2.industrySupervisorName}
            </div>
            <div>
              <strong>Institution Supervisor:</strong>{" "}
              {c2.institutionSupervisorName || "Not specified"}
            </div>
            <div>
              <strong>Institution &amp; Level:</strong>{" "}
              {c2.institutionName || "Not specified"}
              {c2.levelOrProgramme ? ` (${c2.levelOrProgramme})` : ""}
            </div>
            <div>
              <strong>Training Window:</strong>{" "}
              {formatDisplayDate(c2.startDate)} – {formatDisplayDate(c2.endDate)}
            </div>
          </div>
        </section>

        {/* Chapter 3 */}
        <section className="space-y-5">
          <h2 className="text-lg font-bold text-black border-b border-slate-200 pb-1.5">
            Chapter 3 — Weekly Activities, Diagrams &amp; Monthly Summaries
          </h2>

          {report.chapter3.weeks.map((week) => {
            const monthlyAtBoundary = report.chapter3.monthlySummaries.find(
              (m) => m.endWeek === week.weekNumber
            );

            return (
              <div key={week.weekNumber} className="space-y-3">
                <div className="print-avoid-break rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-black">
                    Week {week.weekNumber} ({formatDisplayDate(week.startDate)} –{" "}
                    {formatDisplayDate(week.endDate)})
                  </h3>

                  {week.loggedEntries.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">
                      No activities logged for this week.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-slate-800 list-disc pl-4">
                      {week.loggedEntries.map((entry) => (
                        <li key={entry.dayNumber}>
                          <strong>
                            {entry.weekdayName} (
                            {formatDisplayDate(entry.activityDate)}):
                          </strong>{" "}
                          {entry.activitySummary}
                          {entry.toolsUsed.length > 0 && (
                            <span className="text-slate-500">
                              {" "}
                              [Tools: {entry.toolsUsed.join(", ")}]
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {week.diagramUrl && (
                    <div className="pt-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={week.diagramUrl}
                        alt={`Week ${week.weekNumber} diagram`}
                        className="max-h-56 object-contain rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  )}
                </div>

                {monthlyAtBoundary && (
                  <div className="print-avoid-break rounded-2xl border border-slate-300 bg-slate-50/80 p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                        {monthlyAtBoundary.title}
                      </h4>
                      {monthlyAtBoundary.isAutoDraft && (
                        <span className="no-print text-[10px] font-medium text-slate-500">
                          Auto-drafted from weekly logs
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                      {monthlyAtBoundary.summaryText}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Chapter 4 */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-black border-b border-slate-200 pb-1.5">
            Chapter 4 — Deduplicated Tools Inventory &amp; Key Takeaways
          </h2>

          <div>
            <h3 className="text-sm font-semibold text-black mb-2">
              4.1 Tools &amp; Technologies Applied
            </h3>
            {report.chapter4.toolsInventory.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No tools or technologies tagged yet.
              </p>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className="border border-slate-300 bg-slate-100 p-2 text-left">
                      Tool / Technology
                    </th>
                    <th className="border border-slate-300 bg-slate-100 p-2 text-left">
                      Days Used
                    </th>
                    <th className="border border-slate-300 bg-slate-100 p-2 text-left">
                      Weeks
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.chapter4.toolsInventory.map((tool) => (
                    <tr key={tool.name}>
                      <td className="border border-slate-300 p-2 font-medium">
                        {tool.name}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {tool.daysUsedCount}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {tool.weekNumbers.map((w) => `W${w}`).join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-black mb-2">
              4.2 Key Technical Takeaways
            </h3>
            {report.chapter4.keyTakeaways.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No key takeaways recorded yet.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-slate-800 list-disc pl-4">
                {report.chapter4.keyTakeaways.map((item, idx) => (
                  <li key={`${item.activityDate}-${idx}`}>
                    <strong>
                      W{item.weekNumber} · {formatDisplayDate(item.activityDate)}:
                    </strong>{" "}
                    {item.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </article>
    </div>
  );
}
