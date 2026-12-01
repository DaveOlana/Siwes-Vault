import type {
  SerializedDaySlot,
  SerializedPlacement,
  SerializedWeek,
} from "./placement-service";
import type { VaultSearchParams } from "./validators";

export interface VaultEntryMatch {
  weekNumber: number;
  weekStartDate: string;
  weekEndDate: string;
  entry: SerializedDaySlot;
}

export interface VaultDiagramMatch {
  weekNumber: number;
  startDate: string;
  endDate: string;
  diagramUrl: string;
  diagramSource: string | null;
}

export interface VaultSearchResult {
  entries: VaultEntryMatch[];
  diagrams: VaultDiagramMatch[];
  allTools: string[];
  totalLoggedDays: number;
  totalDiagrams: number;
}

/**
 * Collect unique tools across all logged entries in a placement (case-insensitive deduplication).
 */
export function collectVaultTools(placement: SerializedPlacement): string[] {
  const seen = new Set<string>();
  const tools: string[] = [];

  for (const week of placement.weeks) {
    for (const entry of week.entries) {
      for (const rawTool of entry.toolsUsed) {
        const clean = rawTool.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        tools.push(clean);
      }
    }
  }

  return tools.sort((a, b) => a.localeCompare(b));
}

function isEntryLogged(entry: SerializedDaySlot): boolean {
  return Boolean(
    entry.loggedAt ||
      (entry.activitySummary && entry.activitySummary.trim().length > 0)
  );
}

function matchesEntryQuery(
  week: SerializedWeek,
  entry: SerializedDaySlot,
  qLower: string,
  toolLower: string
): boolean {
  if (toolLower) {
    const hasTool = entry.toolsUsed.some(
      (t) => t.trim().toLowerCase() === toolLower
    );
    if (!hasTool) return false;
  }

  if (!qLower) return true;

  const haystack = [
    `week ${week.weekNumber}`,
    `w${week.weekNumber}`,
    entry.weekdayName,
    entry.activityDate,
    entry.activitySummary ?? "",
    entry.keyTakeaway ?? "",
    ...entry.toolsUsed,
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(qLower);
}

function matchesWeekDiagramQuery(
  week: SerializedWeek,
  qLower: string,
  toolLower: string
): boolean {
  if (!week.diagramUrl) return false;
  if (toolLower) {
    const hasToolInWeek = week.entries.some((entry) =>
      entry.toolsUsed.some((t) => t.trim().toLowerCase() === toolLower)
    );
    if (!hasToolInWeek) return false;
  }

  if (!qLower) return true;

  const weekText = [
    `week ${week.weekNumber}`,
    `w${week.weekNumber}`,
    week.startDate,
    week.endDate,
    week.diagramSource ?? "",
    ...week.entries.flatMap((e) => [
      e.activitySummary ?? "",
      e.keyTakeaway ?? "",
      ...e.toolsUsed,
    ]),
  ]
    .join(" ")
    .toLowerCase();

  return weekText.includes(qLower);
}

/**
 * Filter daily entries and weekly diagrams for Search & Vault.
 */
export function searchVault(
  placement: SerializedPlacement,
  params: VaultSearchParams
): VaultSearchResult {
  const qLower = params.q.trim().toLowerCase();
  const toolLower = params.tool.trim().toLowerCase();

  const entries: VaultEntryMatch[] = [];
  const diagrams: VaultDiagramMatch[] = [];
  let totalLoggedDays = 0;
  let totalDiagrams = 0;

  for (const week of placement.weeks) {
    if (week.diagramUrl) totalDiagrams++;
    for (const entry of week.entries) {
      if (isEntryLogged(entry)) totalLoggedDays++;
    }

    if (params.weekNumber !== null && week.weekNumber !== params.weekNumber) {
      continue;
    }

    if (week.diagramUrl && matchesWeekDiagramQuery(week, qLower, toolLower)) {
      diagrams.push({
        weekNumber: week.weekNumber,
        startDate: week.startDate,
        endDate: week.endDate,
        diagramUrl: week.diagramUrl,
        diagramSource: week.diagramSource,
      });
    }

    if (params.scope === "diagrams") {
      continue;
    }

    for (const entry of week.entries) {
      const logged = isEntryLogged(entry);
      if (params.scope === "logged" && !logged) continue;
      // By default ("all"), show logged entries plus matches when searching/filtering by tool
      if (params.scope === "all" && !logged && !qLower && !toolLower) continue;

      if (matchesEntryQuery(week, entry, qLower, toolLower)) {
        entries.push({
          weekNumber: week.weekNumber,
          weekStartDate: week.startDate,
          weekEndDate: week.endDate,
          entry,
        });
      }
    }
  }

  return {
    entries,
    diagrams,
    allTools: collectVaultTools(placement),
    totalLoggedDays,
    totalDiagrams,
  };
}
