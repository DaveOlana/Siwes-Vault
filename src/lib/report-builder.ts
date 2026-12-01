import { formatDisplayDate } from "./date-engine";
import type {
  SerializedMonthlySummary,
  SerializedPlacement,
  SerializedWeek,
} from "./placement-service";

export interface MonthlySummaryWindow {
  monthNumber: number;
  startWeek: number;
  endWeek: number;
  title: string;
}

export const MONTHLY_SUMMARY_WINDOWS: readonly MonthlySummaryWindow[] = [
  {
    monthNumber: 1,
    startWeek: 1,
    endWeek: 5,
    title: "Month 1 Summary (Weeks 1–5)",
  },
  {
    monthNumber: 2,
    startWeek: 6,
    endWeek: 10,
    title: "Month 2 Summary (Weeks 6–10)",
  },
  {
    monthNumber: 3,
    startWeek: 11,
    endWeek: 15,
    title: "Month 3 Summary (Weeks 11–15)",
  },
  {
    monthNumber: 4,
    startWeek: 16,
    endWeek: 16,
    title: "Final Week Summary (Week 16)",
  },
] as const;

export function getMonthlySummaryWindow(
  monthNumber: number
): MonthlySummaryWindow | null {
  return (
    MONTHLY_SUMMARY_WINDOWS.find((w) => w.monthNumber === monthNumber) ?? null
  );
}

/**
 * Generate a clean draft summary from the logged entries across a 5-week (or Week 16) window.
 */
export function draftMonthlySummaryFromWeeks(
  placement: SerializedPlacement,
  monthNumber: number
): string {
  const win = getMonthlySummaryWindow(monthNumber);
  if (!win) return "";

  const targetWeeks = placement.weeks.filter(
    (w) => w.weekNumber >= win.startWeek && w.weekNumber <= win.endWeek
  );

  const lines: string[] = [];
  const toolsSeen = new Set<string>();

  for (const week of targetWeeks) {
    const logged = week.entries.filter(
      (e) => e.activitySummary && e.activitySummary.trim().length > 0
    );
    if (logged.length === 0) continue;

    for (const entry of logged) {
      for (const tool of entry.toolsUsed) {
        toolsSeen.add(tool.trim());
      }
    }

    const highlights = logged
      .map((e) => e.activitySummary!.trim().replace(/\s+/g, " "))
      .slice(0, 3)
      .join(" ");
    lines.push(
      `Week ${week.weekNumber} (${formatDisplayDate(week.startDate)} – ${formatDisplayDate(week.endDate)}): ${highlights}`
    );
  }

  if (lines.length === 0) {
    return `No daily activities were logged for Weeks ${win.startWeek}–${win.endWeek} yet. Add your daily logs or write your summary here.`;
  }

  if (toolsSeen.size > 0) {
    lines.push(
      `Tools and skills applied: ${Array.from(toolsSeen).join(", ")}.`
    );
  }

  return lines.join("\n\n");
}

export interface ToolInventoryItem {
  name: string;
  daysUsedCount: number;
  weekNumbers: number[];
}

export interface TakeawayItem {
  weekNumber: number;
  dayNumber: number;
  activityDate: string;
  weekdayName: string;
  text: string;
}

export interface CompiledWeekChapter {
  weekNumber: number;
  startDate: string;
  endDate: string;
  loggedEntries: Array<{
    dayNumber: number;
    weekdayName: string;
    activityDate: string;
    activitySummary: string;
    toolsUsed: string[];
    keyTakeaway: string | null;
  }>;
  diagramUrl: string | null;
  diagramSource: string | null;
}

export interface CompiledFinalReport {
  generatedAtIso: string;
  chapter2: {
    studentName: string;
    matricNo: string;
    placementListNo: string | null;
    department: string;
    institutionName: string | null;
    levelOrProgramme: string | null;
    companyName: string;
    companySector: string | null;
    companyAddress: string | null;
    assignedUnit: string | null;
    industrySupervisorName: string;
    institutionSupervisorName: string | null;
    startDate: string;
    endDate: string;
    totalLoggedDays: number;
    totalSlots: number;
  };
  chapter3: {
    weeks: CompiledWeekChapter[];
    monthlySummaries: Array<{
      monthNumber: number;
      title: string;
      startWeek: number;
      endWeek: number;
      summaryText: string;
      isAutoDraft: boolean;
    }>;
  };
  chapter4: {
    toolsInventory: ToolInventoryItem[];
    keyTakeaways: TakeawayItem[];
  };
}

function getSavedMonthlySummary(
  summaries: SerializedMonthlySummary[],
  monthNumber: number
): string | null {
  const found = summaries.find((s) => s.monthNumber === monthNumber);
  return found && found.summaryText.trim() ? found.summaryText.trim() : null;
}

/**
 * Compile Chapters 2, 3, and 4 of the Final SIWES Report from persisted placement data.
 */
export function buildFinalReportData(
  placement: SerializedPlacement
): CompiledFinalReport {
  const lastWeek: SerializedWeek | undefined =
    placement.weeks[placement.weeks.length - 1];

  const toolMap = new Map<
    string,
    { name: string; count: number; weeks: Set<number> }
  >();
  const keyTakeaways: TakeawayItem[] = [];
  const compiledWeeks: CompiledWeekChapter[] = [];

  for (const week of placement.weeks) {
    const loggedEntries: CompiledWeekChapter["loggedEntries"] = [];

    for (const entry of week.entries) {
      const summary = entry.activitySummary?.trim() ?? "";
      if (summary) {
        loggedEntries.push({
          dayNumber: entry.dayNumber,
          weekdayName: entry.weekdayName,
          activityDate: entry.activityDate,
          activitySummary: summary,
          toolsUsed: entry.toolsUsed,
          keyTakeaway: entry.keyTakeaway?.trim() || null,
        });
      }

      for (const rawTool of entry.toolsUsed) {
        const clean = rawTool.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        const existing = toolMap.get(key);
        if (existing) {
          existing.count += 1;
          existing.weeks.add(week.weekNumber);
        } else {
          toolMap.set(key, {
            name: clean,
            count: 1,
            weeks: new Set([week.weekNumber]),
          });
        }
      }

      const takeaway = entry.keyTakeaway?.trim();
      if (takeaway) {
        keyTakeaways.push({
          weekNumber: week.weekNumber,
          dayNumber: entry.dayNumber,
          activityDate: entry.activityDate,
          weekdayName: entry.weekdayName,
          text: takeaway,
        });
      }
    }

    compiledWeeks.push({
      weekNumber: week.weekNumber,
      startDate: week.startDate,
      endDate: week.endDate,
      loggedEntries,
      diagramUrl: week.diagramUrl,
      diagramSource: week.diagramSource,
    });
  }

  const toolsInventory: ToolInventoryItem[] = Array.from(toolMap.values())
    .map((item) => ({
      name: item.name,
      daysUsedCount: item.count,
      weekNumbers: Array.from(item.weeks).sort((a, b) => a - b),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const monthlySummaries = MONTHLY_SUMMARY_WINDOWS.map((win) => {
    const saved = getSavedMonthlySummary(
      placement.monthlySummaries,
      win.monthNumber
    );
    return {
      monthNumber: win.monthNumber,
      title: win.title,
      startWeek: win.startWeek,
      endWeek: win.endWeek,
      summaryText:
        saved ?? draftMonthlySummaryFromWeeks(placement, win.monthNumber),
      isAutoDraft: !saved,
    };
  });

  const totalSlots = placement.weeks.reduce(
    (sum, w) => sum + w.entries.length,
    0
  );

  return {
    generatedAtIso: new Date().toISOString(),
    chapter2: {
      studentName: placement.studentName,
      matricNo: placement.matricNo,
      placementListNo: placement.placementListNo,
      department: placement.department,
      institutionName: placement.institutionName,
      levelOrProgramme: placement.levelOrProgramme,
      companyName: placement.companyName,
      companySector: placement.companySector,
      companyAddress: placement.companyAddress,
      assignedUnit: placement.assignedUnit,
      industrySupervisorName: placement.industrySupervisorName,
      institutionSupervisorName: placement.institutionSupervisorName,
      startDate: placement.startDate,
      endDate: lastWeek?.endDate ?? placement.startDate,
      totalLoggedDays: placement.loggedEntryCount,
      totalSlots,
    },
    chapter3: {
      weeks: compiledWeeks,
      monthlySummaries,
    },
    chapter4: {
      toolsInventory,
      keyTakeaways,
    },
  };
}

export function formatFinalReportAsMarkdown(
  report: CompiledFinalReport
): string {
  const c2 = report.chapter2;
  const lines: string[] = [
    `# Final SIWES Technical Report Starter`,
    ``,
    `## Chapter 2 — Organization Profile & Attachment Overview`,
    `- **Student Name:** ${c2.studentName}`,
    `- **Matriculation Number:** ${c2.matricNo}`,
    ...(c2.placementListNo
      ? [`- **Placement List Number:** ${c2.placementListNo}`]
      : []),
    `- **Department:** ${c2.department}`,
    ...(c2.institutionName ? [`- **Institution:** ${c2.institutionName}`] : []),
    ...(c2.levelOrProgramme
      ? [`- **Programme / Level:** ${c2.levelOrProgramme}`]
      : []),
    `- **Host Organization:** ${c2.companyName}`,
    ...(c2.companySector ? [`- **Industry Sector:** ${c2.companySector}`] : []),
    ...(c2.companyAddress
      ? [`- **Organization Address:** ${c2.companyAddress}`]
      : []),
    ...(c2.assignedUnit ? [`- **Assigned Unit:** ${c2.assignedUnit}`] : []),
    `- **Industry-Based Supervisor:** ${c2.industrySupervisorName}`,
    ...(c2.institutionSupervisorName
      ? [`- **Institution-Based Supervisor:** ${c2.institutionSupervisorName}`]
      : []),
    `- **Attachment Period:** ${formatDisplayDate(c2.startDate)} to ${formatDisplayDate(c2.endDate)} (${c2.totalLoggedDays} / ${c2.totalSlots} working days logged)`,
    ``,
    `## Chapter 3 — Weekly Activities, Diagrams & Monthly Summaries`,
  ];

  for (const week of report.chapter3.weeks) {
    lines.push(
      ``,
      `### Week ${week.weekNumber} (${formatDisplayDate(week.startDate)} – ${formatDisplayDate(week.endDate)})`
    );

    if (week.loggedEntries.length === 0) {
      lines.push(`- _No activities logged for this week._`);
    } else {
      for (const entry of week.loggedEntries) {
        const toolSuffix =
          entry.toolsUsed.length > 0
            ? ` _(Tools: ${entry.toolsUsed.join(", ")})_`
            : "";
        lines.push(
          `- **${entry.weekdayName} (${formatDisplayDate(entry.activityDate)}):** ${entry.activitySummary}${toolSuffix}`
        );
      }
    }

    if (week.diagramUrl) {
      lines.push(
        `- **Weekly Diagram (${week.diagramSource === "sketchpad" ? "Sketchpad" : "Upload"}):** ![Week ${week.weekNumber} Diagram](${week.diagramUrl})`
      );
    }

    const monthlyAtBoundary = report.chapter3.monthlySummaries.find(
      (m) => m.endWeek === week.weekNumber
    );
    if (monthlyAtBoundary) {
      lines.push(
        ``,
        `#### ${monthlyAtBoundary.title}`,
        monthlyAtBoundary.summaryText
      );
    }
  }

  lines.push(``, `## Chapter 4 — Tools Inventory & Key Takeaways`);
  lines.push(``, `### Deduplicated Tools & Technologies Used`);
  if (report.chapter4.toolsInventory.length === 0) {
    lines.push(`- _No tools or technologies tagged yet._`);
  } else {
    for (const tool of report.chapter4.toolsInventory) {
      lines.push(
        `- **${tool.name}** — used on ${tool.daysUsedCount} day(s) (Weeks: ${tool.weekNumbers.map((w) => `W${w}`).join(", ")})`
      );
    }
  }

  lines.push(``, `### Key Technical Takeaways`);
  if (report.chapter4.keyTakeaways.length === 0) {
    lines.push(`- _No key takeaways recorded yet._`);
  } else {
    for (const item of report.chapter4.keyTakeaways) {
      lines.push(
        `- **W${item.weekNumber} · ${item.weekdayName} (${formatDisplayDate(item.activityDate)}):** ${item.text}`
      );
    }
  }

  return lines.join("\n");
}

export function formatFinalReportAsPlainText(
  report: CompiledFinalReport
): string {
  return formatFinalReportAsMarkdown(report)
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/_/g, "")
    .replace(/!\[([^\]]+)\]\(([^)]+)\)/g, "$1: $2");
}
