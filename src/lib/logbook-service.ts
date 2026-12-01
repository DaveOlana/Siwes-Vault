import {
  deleteCloudinaryAsset,
  uploadDiagramToCloudinary,
} from "./cloudinary";
import {
  formatUtcDateToIso,
  getLagosTodayIso,
  isFutureSlotDate,
} from "./date-engine";
import {
  getActivePlacementWithSchedule,
  serializeDaySlot,
  serializeWeek,
  type SerializedDaySlot,
  type SerializedMonthlySummary,
  type SerializedWeek,
} from "./placement-service";
import { prisma } from "./prisma";
import { getMonthlySummaryWindow } from "./report-builder";
import type { DailyEntryPayload, DiagramSource } from "./validators";

export type DailyEntrySaveResult =
  | {
      ok: true;
      entry: SerializedDaySlot;
      loggedEntryCount: number;
      startDateLocked: boolean;
    }
  | { ok: false; status: number; error: string };

export async function saveDailyEntry(
  userId: string,
  entryId: string,
  payload: DailyEntryPayload,
  now: Date = new Date()
): Promise<DailyEntrySaveResult> {
  const existing = await prisma.dailyEntry.findUnique({
    where: { id: entryId },
    include: {
      week: {
        include: {
          placement: {
            select: { id: true, userId: true, isActive: true },
          },
        },
      },
    },
  });

  if (
    !existing ||
    existing.week.placement.userId !== userId ||
    !existing.week.placement.isActive
  ) {
    return { ok: false, status: 404, error: "Logbook slot not found." };
  }

  const slotIso = formatUtcDateToIso(existing.activityDate);
  const lagosToday = getLagosTodayIso(now);

  // Enforce OQ-07: lock all future dates ahead of Africa/Lagos Today.
  if (isFutureSlotDate(slotIso, lagosToday)) {
    return {
      ok: false,
      status: 403,
      error: "You cannot log future dates. Select Today or an earlier date.",
    };
  }

  const updated = await prisma.dailyEntry.update({
    where: { id: entryId },
    data: {
      activitySummary: payload.activitySummary,
      toolsUsed: payload.toolsUsed,
      keyTakeaway: payload.keyTakeaway,
      loggedAt: now,
    },
  });

  const placement = await getActivePlacementWithSchedule(userId);
  const loggedEntryCount = placement?.loggedEntryCount ?? 1;

  return {
    ok: true,
    entry: serializeDaySlot(updated),
    loggedEntryCount,
    startDateLocked: loggedEntryCount > 0,
  };
}

export type WeekDiagramResult =
  | { ok: true; week: SerializedWeek }
  | {
      ok: false;
      status: number;
      code?: string;
      missingKeys?: string[];
      error: string;
    };

export async function saveWeekDiagram(options: {
  userId: string;
  weekNumber: number;
  buffer: Buffer;
  mimeType: string;
  diagramSource: DiagramSource;
}): Promise<WeekDiagramResult> {
  const week = await prisma.week.findFirst({
    where: {
      weekNumber: options.weekNumber,
      placement: { userId: options.userId, isActive: true },
    },
    include: {
      entries: { orderBy: { dayNumber: "asc" } },
    },
  });

  if (!week) {
    return { ok: false, status: 404, error: "Week record not found." };
  }

  const previousPublicId = week.diagramPublicId;

  const upload = await uploadDiagramToCloudinary({
    buffer: options.buffer,
    mimeType: options.mimeType,
    userId: options.userId,
    weekNumber: options.weekNumber,
  });

  if (!upload.ok) {
    return {
      ok: false,
      status: upload.status,
      code: upload.code,
      missingKeys: upload.missingKeys,
      error: upload.error,
    };
  }

  const updated = await prisma.week.update({
    where: { id: week.id },
    data: {
      diagramUrl: upload.url,
      diagramPublicId: upload.publicId,
      diagramSource: options.diagramSource,
    },
    include: {
      entries: { orderBy: { dayNumber: "asc" } },
    },
  });

  // OQ-08: automatically delete previous Cloudinary asset on replace.
  if (previousPublicId && previousPublicId !== upload.publicId) {
    await deleteCloudinaryAsset(previousPublicId);
  }

  return {
    ok: true,
    week: serializeWeek(updated),
  };
}

export async function removeWeekDiagram(
  userId: string,
  weekNumber: number
): Promise<WeekDiagramResult> {
  const week = await prisma.week.findFirst({
    where: {
      weekNumber,
      placement: { userId, isActive: true },
    },
    include: {
      entries: { orderBy: { dayNumber: "asc" } },
    },
  });

  if (!week) {
    return { ok: false, status: 404, error: "Week record not found." };
  }

  const previousPublicId = week.diagramPublicId;

  const updated = await prisma.week.update({
    where: { id: week.id },
    data: {
      diagramUrl: null,
      diagramPublicId: null,
      diagramSource: null,
    },
    include: {
      entries: { orderBy: { dayNumber: "asc" } },
    },
  });

  // OQ-08: automatically delete previous Cloudinary asset on removal.
  if (previousPublicId) {
    await deleteCloudinaryAsset(previousPublicId);
  }

  return {
    ok: true,
    week: serializeWeek(updated),
  };
}

export type MonthlySummarySaveResult =
  | { ok: true; monthlySummary: SerializedMonthlySummary }
  | { ok: false; status: number; error: string };

export async function saveMonthlySummary(
  userId: string,
  monthNumber: number,
  summaryText: string
): Promise<MonthlySummarySaveResult> {
  const win = getMonthlySummaryWindow(monthNumber);
  if (!win) {
    return {
      ok: false,
      status: 400,
      error: "Choose a valid monthly summary (Month 1 to Month 4).",
    };
  }

  const placement = await prisma.placement.findFirst({
    where: { userId, isActive: true },
    select: { id: true },
  });

  if (!placement) {
    return {
      ok: false,
      status: 404,
      error: "Complete placement setup first.",
    };
  }

  const saved = await prisma.monthlySummary.upsert({
    where: {
      placementId_monthNumber: {
        placementId: placement.id,
        monthNumber: win.monthNumber,
      },
    },
    create: {
      placementId: placement.id,
      monthNumber: win.monthNumber,
      startWeek: win.startWeek,
      endWeek: win.endWeek,
      summaryText,
    },
    update: {
      summaryText,
    },
  });

  return {
    ok: true,
    monthlySummary: {
      id: saved.id,
      monthNumber: saved.monthNumber,
      startWeek: saved.startWeek,
      endWeek: saved.endWeek,
      summaryText: saved.summaryText,
      updatedAt: saved.updatedAt.toISOString(),
    },
  };
}
