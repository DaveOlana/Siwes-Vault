import { describe, expect, it } from "vitest";
import {
  MAX_DIAGRAM_BYTES,
  normalizeToolsUsed,
  validateDailyEntryInput,
  validateDiagramMeta,
  validatePlacementInput,
  validateRegisterInput,
  validateSearchVaultParams,
} from "./validators";

describe("M1 input validators", () => {
  it("validates and normalizes registration payloads", () => {
    const res = validateRegisterInput({
      name: "  Chukwudi Gospel  ",
      email: "  Student@Yabatech.Edu.Ng ",
      password: "securePassword123",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.name).toBe("Chukwudi Gospel");
      expect(res.data.email).toBe("student@yabatech.edu.ng");
    }
  });

  it("rejects invalid email and short password", () => {
    expect(
      validateRegisterInput({
        name: "Ada",
        email: "bad-email",
        password: "password123",
      }).ok
    ).toBe(false);

    expect(
      validateRegisterInput({
        name: "Ada",
        email: "ada@example.com",
        password: "short",
      }).ok
    ).toBe(false);
  });

  it("validates placement input including optional M3 fields and rejects Sunday start dates", () => {
    const valid = validatePlacementInput({
      studentName: "Adebayo Timileyin",
      matricNo: "F/ND/24/3210287",
      department: "Computer Science",
      companyName: "Paystack Labs",
      industrySupervisorName: "Engr. Tunde Bakare",
      startDate: "2026-12-02",
      companyAddress: "42 Montgomery Rd, Yaba",
      institutionSupervisorName: "Dr. K. Adeyemi",
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.companyAddress).toBe("42 Montgomery Rd, Yaba");
      expect(valid.data.institutionSupervisorName).toBe("Dr. K. Adeyemi");
      expect(valid.data.companySector).toBeUndefined();
    }

    const sunday = validatePlacementInput({
      studentName: "Adebayo Timileyin",
      matricNo: "F/ND/24/3210287",
      department: "Computer Science",
      companyName: "Paystack Labs",
      industrySupervisorName: "Engr. Tunde Bakare",
      startDate: "2026-11-29",
    });
    expect(sunday.ok).toBe(false);
    if (!sunday.ok) {
      expect(sunday.field).toBe("startDate");
    }
  });

  it("validates daily entry autosave payloads and deduplicates tool tags", () => {
    expect(
      validateDailyEntryInput({
        activitySummary: "   ",
        toolsUsed: [],
      }).ok
    ).toBe(false);

    const valid = validateDailyEntryInput({
      activitySummary: "  Configured PostgreSQL backups and tested schema.  ",
      toolsUsed: ["PostgreSQL", "postgresql", " Docker ", "Prisma"],
      keyTakeaway: "  Verify migrations locally first. ",
    });

    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.activitySummary).toBe(
        "Configured PostgreSQL backups and tested schema."
      );
      expect(valid.data.toolsUsed).toEqual(["PostgreSQL", "Docker", "Prisma"]);
      expect(valid.data.keyTakeaway).toBe("Verify migrations locally first.");
    }

    expect(normalizeToolsUsed("React, react, Next.js, , Tailwind")).toEqual([
      "React",
      "Next.js",
      "Tailwind",
    ]);
  });

  it("enforces 2 MB / valid MIME rules on weekly diagram metadata (OQ-08)", () => {
    expect(
      validateDiagramMeta({
        weekNumber: 3,
        diagramSource: "sketchpad",
        mimeType: "image/png",
        sizeBytes: 102400,
      }).ok
    ).toBe(true);

    expect(
      validateDiagramMeta({
        weekNumber: 1,
        diagramSource: "upload",
        mimeType: "image/jpeg",
        sizeBytes: MAX_DIAGRAM_BYTES + 1,
      }).ok
    ).toBe(false);

    expect(
      validateDiagramMeta({
        weekNumber: 17,
        diagramSource: "upload",
        mimeType: "image/png",
        sizeBytes: 1024,
      }).ok
    ).toBe(false);

    expect(
      validateDiagramMeta({
        weekNumber: 2,
        diagramSource: "upload",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      }).ok
    ).toBe(false);
  });

  it("parses Search & Vault query parameters safely", () => {
    expect(
      validateSearchVaultParams({
        q: "  postgres ",
        week: "4",
        tool: " Prisma ",
        scope: "diagrams",
      })
    ).toEqual({
      q: "postgres",
      weekNumber: 4,
      tool: "Prisma",
      scope: "diagrams",
    });

    expect(
      validateSearchVaultParams({
        q: "",
        week: "99",
        scope: "unknown",
      })
    ).toEqual({
      q: "",
      weekNumber: null,
      tool: "",
      scope: "all",
    });
  });
});
