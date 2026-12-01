import { describe, expect, it } from "vitest";
import { generateSiwesSchedule } from "./date-engine";
import type { SerializedPlacement } from "./placement-service";
import {
  MONTHLY_SUMMARY_WINDOWS,
  buildFinalReportData,
  draftMonthlySummaryFromWeeks,
  formatFinalReportAsMarkdown,
  formatFinalReportAsPlainText,
} from "./report-builder";
import { validateMonthlySummaryInput } from "./validators";

function makeFull16WeekPlacement(): SerializedPlacement {
  const schedule = generateSiwesSchedule("2026-11-30");

  return {
    id: "place_m3",
    studentName: "David Oladayo",
    matricNo: "F/ND/24/3210128",
    placementListNo: "1769",
    department: "Computer Science",
    companyName: "GIIT Africa",
    industrySupervisorName: "Kolawole Taiwo",
    startDate: "2026-11-30",
    institutionName: "Yaba College of Technology",
    levelOrProgramme: "ND II",
    companyAddress: "20 Bashiru Shittu Street, Lagos",
    companySector: "IT Training & Software",
    assignedUnit: "Web & Backend Engineering",
    institutionSupervisorName: "Dr. K. Adeyemi",
    loggedEntryCount: 3,
    startDateLocked: true,
    monthlySummaries: [
      {
        id: "ms_1",
        monthNumber: 1,
        startWeek: 1,
        endWeek: 5,
        summaryText: "Completed HTML, CSS, responsive layout, and video editing tasks.",
        updatedAt: "2026-12-31T10:00:00.000Z",
      },
    ],
    weeks: schedule.map((w) => ({
      id: `w_${w.weekNumber}`,
      weekNumber: w.weekNumber,
      startDate: w.startDate,
      endDate: w.endDate,
      diagramUrl:
        w.weekNumber === 1
          ? "https://res.cloudinary.com/demo/image/upload/v1/w1-diagram.png"
          : null,
      diagramSource: w.weekNumber === 1 ? "sketchpad" : null,
      entries: w.days.map((d) => {
        if (w.weekNumber === 1 && d.dayNumber === 1) {
          return {
            id: "e_w1d1",
            slotIndex: d.slotIndex,
            dayNumber: d.dayNumber,
            activityDate: d.activityDate,
            weekdayName: d.weekdayName,
            activitySummary: "Built multi-section web pages with HTML and CSS.",
            toolsUsed: ["HTML", "CSS", "VS Code"],
            keyTakeaway: "Semantic HTML improves accessibility.",
            loggedAt: "2026-11-30T15:00:00.000Z",
          };
        }
        if (w.weekNumber === 6 && d.dayNumber === 2) {
          return {
            id: "e_w6d2",
            slotIndex: d.slotIndex,
            dayNumber: d.dayNumber,
            activityDate: d.activityDate,
            weekdayName: d.weekdayName,
            activitySummary: "Tested responsive media queries on mobile.",
            toolsUsed: ["css", "Chrome DevTools"],
            keyTakeaway: "Always verify at 375px width.",
            loggedAt: "2027-01-05T15:00:00.000Z",
          };
        }
        return {
          id: `e_${d.slotIndex}`,
          slotIndex: d.slotIndex,
          dayNumber: d.dayNumber,
          activityDate: d.activityDate,
          weekdayName: d.weekdayName,
          activitySummary: null,
          toolsUsed: [],
          keyTakeaway: null,
          loggedAt: null,
        };
      }),
    })),
  };
}

describe("M3 Report Builder & Monthly Summaries", () => {
  it("defines 5-week monthly summary boundaries after W5, W10, W15 and closing W16", () => {
    expect(
      MONTHLY_SUMMARY_WINDOWS.map((w) => [w.monthNumber, w.startWeek, w.endWeek])
    ).toEqual([
      [1, 1, 5],
      [2, 6, 10],
      [3, 11, 15],
      [4, 16, 16],
    ]);
  });

  it("compiles Chapters 2-4 accurately, deduplicates tools, and prefers saved monthly summaries", () => {
    const placement = makeFull16WeekPlacement();
    const report = buildFinalReportData(placement);

    expect(report.chapter2.placementListNo).toBe("1769");
    expect(report.chapter2.companyName).toBe("GIIT Africa");
    expect(report.chapter3.weeks).toHaveLength(16);
    expect(report.chapter3.weeks[0].diagramUrl).toContain("w1-diagram.png");

    // Month 1 uses saved summary; Month 2 auto-drafts from Week 6
    expect(report.chapter3.monthlySummaries[0].isAutoDraft).toBe(false);
    expect(report.chapter3.monthlySummaries[0].summaryText).toContain("HTML");
    expect(report.chapter3.monthlySummaries[1].isAutoDraft).toBe(true);
    expect(report.chapter3.monthlySummaries[1].summaryText).toContain("Week 6");

    // CSS used in W1 and W6 should be deduplicated case-insensitively
    const cssTool = report.chapter4.toolsInventory.find(
      (t) => t.name.toLowerCase() === "css"
    );
    expect(cssTool).toEqual({
      name: "CSS",
      daysUsedCount: 2,
      weekNumbers: [1, 6],
    });

    expect(report.chapter4.keyTakeaways).toHaveLength(2);
  });

  it("handles empty 5-week windows and exports Markdown & Plain Text cleanly", () => {
    const placement = makeFull16WeekPlacement();
    const emptyMonth3 = draftMonthlySummaryFromWeeks(placement, 3);
    expect(emptyMonth3).toContain("Weeks 11–15");

    const report = buildFinalReportData(placement);
    const md = formatFinalReportAsMarkdown(report);
    expect(md).toContain("## Chapter 2");
    expect(md).toContain("## Chapter 3");
    expect(md).toContain("## Chapter 4");
    expect(md).toContain("Placement List Number:** 1769");
    expect(md).toContain("Month 1 Summary (Weeks 1–5)");

    const txt = formatFinalReportAsPlainText(report);
    expect(txt).not.toContain("## ");
    expect(txt).toContain("GIIT Africa");
  });

  it("validates monthly summary inputs cleanly", () => {
    expect(
      validateMonthlySummaryInput("1", { summaryText: "  Learned React  " })
    ).toEqual({
      ok: true,
      data: { monthNumber: 1, summaryText: "Learned React" },
    });

    expect(
      validateMonthlySummaryInput("5", { summaryText: "Invalid month" }).ok
    ).toBe(false);
    expect(
      validateMonthlySummaryInput("2", { summaryText: "   " }).ok
    ).toBe(false);
  });
});
