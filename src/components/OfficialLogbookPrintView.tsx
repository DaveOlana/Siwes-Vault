"use client";

import { formatDisplayDate } from "@/lib/date-engine";
import type { SerializedPlacement } from "@/lib/placement-service";
import {
  MONTHLY_SUMMARY_WINDOWS,
  draftMonthlySummaryFromWeeks,
} from "@/lib/report-builder";

interface OfficialLogbookPrintViewProps {
  placement: SerializedPlacement;
  includeCoverSheet: boolean;
  includeEmptyWeeks: boolean;
}

const DAY_CODES = ["MON.", "TUES.", "WED.", "THU.", "FRI.", "SAT."] as const;

function SheetFooter({ pageLabel }: { pageLabel: string }) {
  return (
    <div className="mt-4 pt-2 border-t-2 border-black flex items-center justify-between text-[10px] font-bold tracking-wide uppercase text-black">
      <span>{placementInstitutionFallback}</span>
      <span className="px-2 py-0.5 border border-black font-mono">
        {pageLabel}
      </span>
      <span>STUDENTS INDUSTRIAL WORK EXPERIENCE SCHEME</span>
    </div>
  );
}

const placementInstitutionFallback = "YABA COLLEGE OF TECHNOLOGY";

export function OfficialLogbookPrintView({
  placement,
  includeCoverSheet,
  includeEmptyWeeks,
}: OfficialLogbookPrintViewProps) {
  const lastWeek = placement.weeks[placement.weeks.length - 1];

  const visibleWeeks = placement.weeks.filter((week) => {
    if (includeEmptyWeeks) return true;
    const hasEntry = week.entries.some(
      (e) => e.activitySummary && e.activitySummary.trim().length > 0
    );
    return hasEntry || Boolean(week.diagramUrl);
  });

  const weekSheets = (() => {
    let pageCursor = includeCoverSheet ? 2 : 6;
    return visibleWeeks.map((week) => {
      const progressPageCode = String(pageCursor++).padStart(2, "0");
      const diagramPageCode = String(pageCursor++).padStart(2, "0");
      const monthlyWindow = MONTHLY_SUMMARY_WINDOWS.find(
        (m) => m.endWeek === week.weekNumber
      );
      const monthlyPageCode = monthlyWindow
        ? String(pageCursor++).padStart(2, "0")
        : null;
      return {
        week,
        progressPageCode,
        diagramPageCode,
        monthlyWindow,
        monthlyPageCode,
      };
    });
  })();

  function getMonthlySummaryText(monthNumber: number): string {
    const saved = placement.monthlySummaries.find(
      (m) => m.monthNumber === monthNumber
    );
    if (saved && saved.summaryText.trim()) {
      return saved.summaryText.trim();
    }
    return draftMonthlySummaryFromWeeks(placement, monthNumber);
  }

  return (
    <div className="print-container space-y-6">
      {/* Page 01: Student & Organization Cover Identity Sheet */}
      {includeCoverSheet && (
        <section className="print-sheet bg-white text-black border border-slate-300 rounded-2xl p-6 sm:p-8">
          <div className="flex items-start justify-between border-b-2 border-black pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider">
                {placement.institutionName || "Yaba College of Technology"}
              </p>
              <h2 className="text-lg font-bold uppercase tracking-tight mt-0.5">
                S.I.W.E.S TRAINING LOGBOOK
              </h2>
              <p className="text-xs">
                Student &amp; Organization Particulars (16-Week Industrial Attachment)
              </p>
            </div>

            <div className="w-24 h-28 border border-black flex items-center justify-center text-[10px] font-bold uppercase text-center p-1">
              PHOTO
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="border border-black p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider">
                Student Name
              </p>
              <p className="mt-1 text-sm font-semibold">
                {placement.studentName}
              </p>
            </div>

            <div className="border border-black p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider">
                MATRIC NO
              </p>
              <p className="mt-1 font-mono text-sm font-semibold">
                {placement.matricNo}
              </p>
            </div>

            <div className="border border-black p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider">
                Department / Programme
              </p>
              <p className="mt-1 text-sm">
                {placement.department}
                {placement.levelOrProgramme
                  ? ` (${placement.levelOrProgramme})`
                  : ""}
              </p>
            </div>

            <div className="border border-black p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider">
                PLACEMENT LIST NO
              </p>
              <p className="mt-1 font-mono text-sm font-semibold">
                {placement.placementListNo || "________________________"}
              </p>
            </div>
          </div>

          <table className="mt-5 w-full border-collapse text-xs">
            <tbody>
              <tr>
                <th className="w-44 border border-black bg-slate-100 p-2 text-left font-bold uppercase">
                  Host Organization
                </th>
                <td className="border border-black p-2">
                  {placement.companyName}
                  {placement.companySector
                    ? ` — ${placement.companySector}`
                    : ""}
                </td>
              </tr>
              <tr>
                <th className="border border-black bg-slate-100 p-2 text-left font-bold uppercase">
                  Organization Address
                </th>
                <td className="border border-black p-2">
                  {placement.companyAddress || "—"}
                </td>
              </tr>
              <tr>
                <th className="border border-black bg-slate-100 p-2 text-left font-bold uppercase">
                  Assigned Unit
                </th>
                <td className="border border-black p-2">
                  {placement.assignedUnit || "—"}
                </td>
              </tr>
              <tr>
                <th className="border border-black bg-slate-100 p-2 text-left font-bold uppercase">
                  Industry Supervisor
                </th>
                <td className="border border-black p-2">
                  {placement.industrySupervisorName}
                </td>
              </tr>
              <tr>
                <th className="border border-black bg-slate-100 p-2 text-left font-bold uppercase">
                  Institution Supervisor
                </th>
                <td className="border border-black p-2">
                  {placement.institutionSupervisorName || "—"}
                </td>
              </tr>
              <tr>
                <th className="border border-black bg-slate-100 p-2 text-left font-bold uppercase">
                  Training Period
                </th>
                <td className="border border-black p-2 font-mono">
                  {formatDisplayDate(placement.startDate)} to{" "}
                  {formatDisplayDate(lastWeek?.endDate ?? placement.startDate)} (16
                  Weeks / 96 Mon–Sat Days)
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mt-8 pt-4 grid grid-cols-2 gap-6 text-xs">
            <div>
              <p className="border-b border-dotted border-black pb-5">
                Student&apos;s Signature:
              </p>
              <p className="mt-2">Date: ______________________</p>
            </div>
            <div>
              <p className="border-b border-dotted border-black pb-5">
                SIWES Coordinator Stamp / Signature:
              </p>
              <p className="mt-2">Date: ______________________</p>
            </div>
          </div>

          <SheetFooter pageLabel="01" />
        </section>
      )}

      {/* Per-Week Sheets: Progress Chart + Sketches/Diagrams + 5-Week Monthly Summary */}
      {weekSheets.map(
        ({
          week,
          progressPageCode,
          diagramPageCode,
          monthlyWindow,
          monthlyPageCode,
        }) => {

        return (
          <div key={week.id} className="space-y-6">
            {/* Sheet A: WEEKLY Progress Chart */}
            <section className="print-sheet bg-white text-black border border-slate-300 rounded-2xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="border-2 border-black px-3 py-1 font-bold text-sm">
                    WEEKLY Progress Chart
                  </div>
                  <span className="text-xs font-bold uppercase">
                    Week {week.weekNumber}
                  </span>
                </div>
                <div className="text-xs font-semibold">
                  <span>
                    (Week Ending:{" "}
                    <span className="font-mono underline">
                      {formatDisplayDate(week.endDate)}
                    </span>
                    )
                  </span>
                </div>
              </div>

              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className="w-24 border border-black bg-slate-200 p-2 text-center font-bold uppercase">
                      DAY
                    </th>
                    <th className="border border-black bg-slate-200 p-2 text-center font-bold uppercase">
                      DESCRIPTION OF WORK
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {week.entries.map((entry, idx) => (
                    <tr key={entry.id} className="print-avoid-break">
                      <td className="border border-black p-2.5 text-center align-top">
                        <div className="font-bold">
                          {DAY_CODES[idx] ?? entry.weekdayName.slice(0, 4).toUpperCase()}
                        </div>
                        <div className="mt-1 font-mono text-[10px]">
                          {formatDisplayDate(entry.activityDate)}
                        </div>
                      </td>
                      <td className="border border-black p-2.5 align-top min-h-[68px]">
                        <div className="min-h-[54px] whitespace-pre-line leading-relaxed">
                          {entry.activitySummary?.trim() || ""}
                        </div>
                        {entry.toolsUsed.length > 0 && (
                          <div className="mt-1.5 pt-1 border-t border-dotted border-slate-400 text-[10px]">
                            <strong>Tools/Tech:</strong>{" "}
                            {entry.toolsUsed.join(", ")}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <SheetFooter pageLabel={progressPageCode} />
            </section>

            {/* Sheet B: For Sketches, Diagrams and Graphs (Right after every week) */}
            <section className="print-sheet bg-white text-black border border-slate-300 rounded-2xl p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-black">
                <div>
                  <h3 className="text-sm font-bold">
                    For Sketches, Diagrams and Graphs
                  </h3>
                  <p className="text-[11px]">
                    (Additional drawing, maybe attached where necessary)
                  </p>
                </div>
                <div className="text-xs font-bold">
                  (WEEK NO:{" "}
                  <span className="font-mono underline px-2">
                    {week.weekNumber}
                  </span>
                  ) · S.I.W.E.S TRAINING LOGBOOK
                </div>
              </div>

              <div className="my-4 border border-black min-h-[360px] flex items-center justify-center p-4 bg-white">
                {week.diagramUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={week.diagramUrl}
                    alt={`Week ${week.weekNumber} diagram`}
                    className="max-h-[340px] w-full object-contain"
                  />
                ) : (
                  <p className="text-xs text-slate-500 italic">
                    Space reserved for Week {week.weekNumber} hand-drawn sketch or physical attachment.
                  </p>
                )}
              </div>

              <div className="print-avoid-break space-y-3 text-xs pt-2">
                <div className="flex flex-wrap justify-between gap-4">
                  <span className="flex-1 min-w-[220px] border-b border-dotted border-black pb-1">
                    Student&apos;s Signature:
                  </span>
                  <span className="w-44 border-b border-dotted border-black pb-1">
                    Date:
                  </span>
                </div>

                <div>
                  <p className="font-semibold">
                    Comments by Industry-Based Supervisor:
                  </p>
                  <div className="mt-3 border-b border-dotted border-black h-4" />
                  <div className="mt-3 border-b border-dotted border-black h-4" />
                  <div className="mt-3 border-b border-dotted border-black h-4" />
                </div>

                <div className="pt-2 flex flex-wrap items-end justify-between gap-4">
                  <span className="flex-1 min-w-[220px] border-b border-dotted border-black pb-1">
                    Name &amp; Signature ({placement.industrySupervisorName}):
                  </span>
                  <span className="w-40 border-b border-dotted border-black pb-1">
                    Date:
                  </span>
                  <span className="w-32 h-14 border border-black flex items-center justify-center text-[9px] font-bold uppercase text-center">
                    Company Stamp
                  </span>
                </div>
              </div>

              <SheetFooter pageLabel={diagramPageCode} />
            </section>

            {/* Sheet C: Monthly Summary of Work Experience (After every 5 weeks + closing W16) */}
            {monthlyWindow && monthlyPageCode && (
              <section className="print-sheet bg-white text-black border border-slate-300 rounded-2xl p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-black">
                  <div className="border-2 border-black px-3 py-1 font-bold text-xs uppercase">
                    MONTHLY SUMMARY OF WORK EXPERIENCE
                  </div>
                  <span className="text-xs font-bold uppercase">
                    {monthlyWindow.title} · S.I.W.E.S TRAINING LOGBOOK
                  </span>
                </div>

                <div className="mt-4 border border-black p-4 min-h-[340px] text-xs leading-relaxed whitespace-pre-line">
                  {getMonthlySummaryText(monthlyWindow.monthNumber)}
                </div>

                <div className="mt-5 border border-black p-4 print-avoid-break text-xs space-y-3">
                  <p className="font-bold uppercase text-[11px] border-b border-black pb-1">
                    TO BE COMPLETED BY VISITING SUPERVISOR FROM THE COLLEGE
                  </p>
                  <div>
                    <p className="font-semibold">COMMENT:</p>
                    <div className="mt-3 border-b border-dotted border-black h-4" />
                    <div className="mt-3 border-b border-dotted border-black h-4" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <span className="border-b border-dotted border-black pb-1">
                      NAME OF VISITING SUPERVISOR:{" "}
                      {placement.institutionSupervisorName || ""}
                    </span>
                    <span className="border-b border-dotted border-black pb-1">
                      RANK:
                    </span>
                    <span className="border-b border-dotted border-black pb-1">
                      SIGNATURE:
                    </span>
                    <span className="border-b border-dotted border-black pb-1">
                      DATE:
                    </span>
                  </div>
                </div>

                <SheetFooter pageLabel={monthlyPageCode} />
              </section>
            )}
          </div>
        );
      })}
    </div>
  );
}
