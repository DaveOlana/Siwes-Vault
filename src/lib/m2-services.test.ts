import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCloudinaryConfig, signCloudinaryParams } from "./cloudinary";
import type { SerializedPlacement } from "./placement-service";
import { collectVaultTools, searchVault } from "./search-vault";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    dailyEntry: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    placement: {
      findFirst: vi.fn(),
    },
    week: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("./prisma", () => ({
  prisma: mockPrisma,
}));

import {
  removeWeekDiagram,
  saveDailyEntry,
  saveWeekDiagram,
} from "./logbook-service";

function makeSamplePlacement(): SerializedPlacement {
  return {
    id: "place_1",
    studentName: "Adebayo Timileyin",
    matricNo: "F/ND/24/3210287",
    placementListNo: "1769",
    department: "Computer Science",
    companyName: "Interswitch",
    industrySupervisorName: "Engr. Tunde",
    startDate: "2026-11-30",
    institutionName: "YABATECH",
    levelOrProgramme: "ND II",
    companyAddress: null,
    companySector: null,
    assignedUnit: null,
    institutionSupervisorName: null,
    loggedEntryCount: 2,
    startDateLocked: true,
    monthlySummaries: [],
    weeks: [
      {
        id: "w1",
        weekNumber: 1,
        startDate: "2026-11-30",
        endDate: "2026-12-05",
        diagramUrl: "https://res.cloudinary.com/demo/image/upload/v1/w1.png",
        diagramSource: "sketchpad",
        entries: [
          {
            id: "e1",
            slotIndex: 1,
            dayNumber: 1,
            activityDate: "2026-11-30",
            weekdayName: "Monday",
            activitySummary: "Set up PostgreSQL docker container and schema.",
            toolsUsed: ["PostgreSQL", "Docker"],
            keyTakeaway: "Keep dev DB isolated.",
            loggedAt: "2026-11-30T10:00:00.000Z",
          },
          {
            id: "e2",
            slotIndex: 2,
            dayNumber: 2,
            activityDate: "2026-12-01",
            weekdayName: "Tuesday",
            activitySummary: null,
            toolsUsed: [],
            keyTakeaway: null,
            loggedAt: null,
          },
        ],
      },
      {
        id: "w2",
        weekNumber: 2,
        startDate: "2026-12-07",
        endDate: "2026-12-12",
        diagramUrl: null,
        diagramSource: null,
        entries: [
          {
            id: "e7",
            slotIndex: 7,
            dayNumber: 1,
            activityDate: "2026-12-07",
            weekdayName: "Monday",
            activitySummary: "Built API endpoints with Next.js and Prisma.",
            toolsUsed: ["Next.js", "postgresql", "Prisma"],
            keyTakeaway: "Validate inputs server-side.",
            loggedAt: "2026-12-07T14:00:00.000Z",
          },
        ],
      },
    ],
  };
}

describe("Search & Vault filtering", () => {
  it("deduplicates tools case-insensitively and filters entries/diagrams", () => {
    const placement = makeSamplePlacement();
    expect(collectVaultTools(placement)).toEqual([
      "Docker",
      "Next.js",
      "PostgreSQL",
      "Prisma",
    ]);

    const byKeyword = searchVault(placement, {
      q: "docker",
      weekNumber: null,
      tool: "",
      scope: "all",
    });
    expect(byKeyword.entries).toHaveLength(1);
    expect(byKeyword.entries[0].entry.id).toBe("e1");
    expect(byKeyword.diagrams).toHaveLength(1);

    const byToolAndWeek = searchVault(placement, {
      q: "",
      weekNumber: 2,
      tool: "postgresql",
      scope: "logged",
    });
    expect(byToolAndWeek.entries).toHaveLength(1);
    expect(byToolAndWeek.entries[0].entry.id).toBe("e7");
    expect(byToolAndWeek.diagrams).toHaveLength(0);

    const diagramsOnly = searchVault(placement, {
      q: "",
      weekNumber: null,
      tool: "",
      scope: "diagrams",
    });
    expect(diagramsOnly.entries).toHaveLength(0);
    expect(diagramsOnly.diagrams).toHaveLength(1);
  });
});

describe("Cloudinary config & signing", () => {
  it("reports missing keys clearly when env is incomplete", () => {
    const missing = getCloudinaryConfig({
      CLOUDINARY_CLOUD_NAME: "demo",
      CLOUDINARY_API_KEY: "your-api-key",
    });
    expect(missing.configured).toBe(false);
    if (!missing.configured) {
      expect(missing.missingKeys).toEqual([
        "CLOUDINARY_API_KEY",
        "CLOUDINARY_API_SECRET",
      ]);
    }

    const ok = getCloudinaryConfig({
      CLOUDINARY_CLOUD_NAME: "demo",
      CLOUDINARY_API_KEY: "123",
      CLOUDINARY_API_SECRET: "secret",
    });
    expect(ok.configured).toBe(true);
  });

  it("generates deterministic Cloudinary SHA-1 signatures", () => {
    const sig = signCloudinaryParams(
      { timestamp: 1700000000, folder: "siwes-vault/u1/week-1" },
      "my_secret"
    );
    expect(sig).toMatch(/^[a-f0-9]{40}$/);
  });
});

describe("M2 logbook-service (OQ-07 & OQ-08)", () => {
  const originalEnv = { ...process.env };
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    fetchSpy.mockReset();
  });

  it("blocks future daily entry edits ahead of Africa/Lagos Today (OQ-07)", async () => {
    mockPrisma.dailyEntry.findUnique.mockResolvedValue({
      id: "e_future",
      activityDate: new Date("2026-12-05T00:00:00.000Z"),
      week: { placement: { id: "p1", userId: "u1", isActive: true } },
    });

    const result = await saveDailyEntry(
      "u1",
      "e_future",
      {
        activitySummary: "Trying to log ahead",
        toolsUsed: [],
        keyTakeaway: null,
      },
      new Date("2026-12-02T12:00:00.000Z")
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
      expect(result.error).toContain("future dates");
    }
    expect(mockPrisma.dailyEntry.update).not.toHaveBeenCalled();
  });

  it("saves Today's entry and returns startDateLocked=true", async () => {
    const now = new Date("2026-12-02T12:00:00.000Z");
    mockPrisma.dailyEntry.findUnique.mockResolvedValue({
      id: "e_today",
      activityDate: new Date("2026-12-02T00:00:00.000Z"),
      week: { placement: { id: "p1", userId: "u1", isActive: true } },
    });
    mockPrisma.dailyEntry.update.mockResolvedValue({
      id: "e_today",
      slotIndex: 3,
      dayNumber: 3,
      activityDate: new Date("2026-12-02T00:00:00.000Z"),
      weekdayName: "Wednesday",
      activitySummary: "Installed dependencies",
      toolsUsed: ["Node.js"],
      keyTakeaway: "Pinned versions",
      loggedAt: now,
    });
    mockPrisma.placement.findFirst.mockResolvedValue({
      id: "p1",
      userId: "u1",
      studentName: "Test",
      matricNo: "F/ND/24/01",
      placementListNo: null,
      department: "CS",
      companyName: "Co",
      industrySupervisorName: "Sup",
      startDate: new Date("2026-11-30T00:00:00.000Z"),
      institutionName: null,
      levelOrProgramme: null,
      companyAddress: null,
      companySector: null,
      assignedUnit: null,
      institutionSupervisorName: null,
      isActive: true,
      monthlySummaries: [],
      weeks: [
        {
          id: "w1",
          weekNumber: 1,
          startDate: new Date("2026-11-30T00:00:00.000Z"),
          endDate: new Date("2026-12-05T00:00:00.000Z"),
          diagramUrl: null,
          diagramSource: null,
          entries: [
            {
              id: "e_today",
              slotIndex: 3,
              dayNumber: 3,
              activityDate: new Date("2026-12-02T00:00:00.000Z"),
              weekdayName: "Wednesday",
              activitySummary: "Installed dependencies",
              toolsUsed: ["Node.js"],
              keyTakeaway: "Pinned versions",
              loggedAt: now,
            },
          ],
        },
      ],
    });

    const result = await saveDailyEntry(
      "u1",
      "e_today",
      {
        activitySummary: "Installed dependencies",
        toolsUsed: ["Node.js"],
        keyTakeaway: "Pinned versions",
      },
      now
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.startDateLocked).toBe(true);
      expect(result.loggedEntryCount).toBe(1);
    }
  });

  it("handles missing Cloudinary keys gracefully and cleans up replaced/deleted diagrams (OQ-08)", async () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;

    mockPrisma.week.findFirst.mockResolvedValue({
      id: "w1",
      weekNumber: 1,
      diagramPublicId: "old_public_id",
      entries: [],
    });

    const missingResult = await saveWeekDiagram({
      userId: "u1",
      weekNumber: 1,
      buffer: Buffer.from("fake-png"),
      mimeType: "image/png",
      diagramSource: "sketchpad",
    });

    expect(missingResult.ok).toBe(false);
    if (!missingResult.ok) {
      expect(missingResult.status).toBe(503);
      expect(missingResult.code).toBe("CLOUDINARY_NOT_CONFIGURED");
    }

    // Configure Cloudinary and test replace + old-asset destroy
    process.env.CLOUDINARY_CLOUD_NAME = "demo";
    process.env.CLOUDINARY_API_KEY = "key";
    process.env.CLOUDINARY_API_SECRET = "secret";

    fetchSpy
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            secure_url: "https://res.cloudinary.com/demo/image/upload/new.png",
            public_id: "new_public_id",
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ result: "ok" }), { status: 200 })
      );

    mockPrisma.week.update.mockResolvedValue({
      id: "w1",
      weekNumber: 1,
      startDate: new Date("2026-11-30T00:00:00.000Z"),
      endDate: new Date("2026-12-05T00:00:00.000Z"),
      diagramUrl: "https://res.cloudinary.com/demo/image/upload/new.png",
      diagramSource: "sketchpad",
      entries: [],
    });

    const replaced = await saveWeekDiagram({
      userId: "u1",
      weekNumber: 1,
      buffer: Buffer.from("fake-png"),
      mimeType: "image/png",
      diagramSource: "sketchpad",
    });

    expect(replaced.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[0][0]).toContain("/image/upload");
    expect(fetchSpy.mock.calls[1][0]).toContain("/image/destroy");

    // Test delete cleans up existing diagramPublicId
    mockPrisma.week.findFirst.mockResolvedValue({
      id: "w1",
      weekNumber: 1,
      diagramPublicId: "new_public_id",
      entries: [],
    });
    mockPrisma.week.update.mockResolvedValue({
      id: "w1",
      weekNumber: 1,
      startDate: new Date("2026-11-30T00:00:00.000Z"),
      endDate: new Date("2026-12-05T00:00:00.000Z"),
      diagramUrl: null,
      diagramSource: null,
      entries: [],
    });
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ result: "ok" }), { status: 200 })
    );

    const removed = await removeWeekDiagram("u1", 1);
    expect(removed.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(fetchSpy.mock.calls[2][0]).toContain("/image/destroy");
  });
});
