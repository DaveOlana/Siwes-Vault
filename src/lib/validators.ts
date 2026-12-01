import { SIWES_TOTAL_WEEKS, validateStartDate } from "./date-engine";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_DIAGRAM_BYTES = 2 * 1024 * 1024; // 2 MB (OQ-08)
export const MAX_DIAGRAM_DIMENSION_PX = 1600; // 1600px (OQ-08)
export const ALLOWED_DIAGRAM_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type DiagramMimeType = (typeof ALLOWED_DIAGRAM_MIME_TYPES)[number];
export type DiagramSource = "upload" | "sketchpad";

export interface DailyEntryPayload {
  activitySummary: string;
  toolsUsed: string[];
  keyTakeaway: string | null;
}

export interface DiagramUploadMeta {
  weekNumber: number;
  diagramSource: DiagramSource;
  mimeType: DiagramMimeType;
  sizeBytes: number;
}

export type VaultFilterScope = "all" | "logged" | "diagrams";

export interface VaultSearchParams {
  q: string;
  weekNumber: number | null;
  tool: string;
  scope: VaultFilterScope;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface PlacementPayload {
  studentName: string;
  matricNo: string;
  placementListNo?: string;
  department: string;
  companyName: string;
  industrySupervisorName: string;
  startDate: string;
  institutionName?: string;
  levelOrProgramme?: string;
  companyAddress?: string;
  companySector?: string;
  assignedUnit?: string;
  institutionSupervisorName?: string;
}

export interface MonthlySummaryPayload {
  monthNumber: number;
  summaryText: string;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: string };

function cleanRequired(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanOptional(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function validateRegisterInput(
  input: Record<string, unknown>
): ValidationResult<RegisterPayload> {
  const name = cleanRequired(input.name);
  const email = cleanRequired(input.email).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";

  if (name.length < 2) {
    return { ok: false, field: "name", error: "Please enter your full name." };
  }
  if (!EMAIL_RE.test(email)) {
    return {
      ok: false,
      field: "email",
      error: "Please enter a valid email address.",
    };
  }
  if (password.length < 8) {
    return {
      ok: false,
      field: "password",
      error: "Password must be at least 8 characters.",
    };
  }

  return { ok: true, data: { name, email, password } };
}

export function validatePlacementInput(
  input: Record<string, unknown>
): ValidationResult<PlacementPayload> {
  const studentName = cleanRequired(input.studentName);
  const matricNo = cleanRequired(input.matricNo);
  const department = cleanRequired(input.department);
  const companyName = cleanRequired(input.companyName);
  const industrySupervisorName = cleanRequired(input.industrySupervisorName);
  const startDate = cleanRequired(input.startDate);

  if (studentName.length < 2) {
    return {
      ok: false,
      field: "studentName",
      error: "Student full name is required.",
    };
  }
  if (matricNo.length < 3) {
    return {
      ok: false,
      field: "matricNo",
      error: "Matriculation number is required.",
    };
  }
  if (department.length < 2) {
    return {
      ok: false,
      field: "department",
      error: "Department is required.",
    };
  }
  if (companyName.length < 2) {
    return {
      ok: false,
      field: "companyName",
      error: "Company or organization name is required.",
    };
  }
  if (industrySupervisorName.length < 2) {
    return {
      ok: false,
      field: "industrySupervisorName",
      error: "Industry supervisor name is required.",
    };
  }

  const dateCheck = validateStartDate(startDate);
  if (!dateCheck.ok) {
    return { ok: false, field: "startDate", error: dateCheck.error };
  }

  return {
    ok: true,
    data: {
      studentName,
      matricNo,
      placementListNo: cleanOptional(input.placementListNo),
      department,
      companyName,
      industrySupervisorName,
      startDate: dateCheck.isoDate,
      institutionName: cleanOptional(input.institutionName),
      levelOrProgramme: cleanOptional(input.levelOrProgramme),
      companyAddress: cleanOptional(input.companyAddress),
      companySector: cleanOptional(input.companySector),
      assignedUnit: cleanOptional(input.assignedUnit),
      institutionSupervisorName: cleanOptional(input.institutionSupervisorName),
    },
  };
}

export function validateMonthlySummaryInput(
  monthNumberRaw: unknown,
  input: Record<string, unknown>
): ValidationResult<MonthlySummaryPayload> {
  const monthNumber =
    typeof monthNumberRaw === "number"
      ? monthNumberRaw
      : Number(monthNumberRaw);

  if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 4) {
    return {
      ok: false,
      field: "monthNumber",
      error: "Choose a valid monthly summary (Month 1 to Month 4).",
    };
  }

  const summaryText =
    typeof input.summaryText === "string" ? input.summaryText.trim() : "";

  if (!summaryText) {
    return {
      ok: false,
      field: "summaryText",
      error: "Write a monthly summary before saving.",
    };
  }
  if (summaryText.length > 4000) {
    return {
      ok: false,
      field: "summaryText",
      error: "Keep the monthly summary under 4,000 characters.",
    };
  }

  return {
    ok: true,
    data: {
      monthNumber,
      summaryText,
    },
  };
}

/**
 * Normalize comma-separated strings or string arrays into unique tool/skill tags.
 */
export function normalizeToolsUsed(raw: unknown): string[] {
  const candidates: string[] = [];

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string") {
        candidates.push(...item.split(","));
      }
    }
  } else if (typeof raw === "string") {
    candidates.push(...raw.split(","));
  }

  const seen = new Set<string>();
  const result: string[] = [];

  for (const candidate of candidates) {
    const cleaned = candidate.trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned.length > 40) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= 20) break;
  }

  return result;
}

export function validateDailyEntryInput(
  input: Record<string, unknown>
): ValidationResult<DailyEntryPayload> {
  const activitySummary = cleanRequired(input.activitySummary);
  if (!activitySummary) {
    return {
      ok: false,
      field: "activitySummary",
      error: "Write a short summary of your work before saving.",
    };
  }
  if (activitySummary.length > 2500) {
    return {
      ok: false,
      field: "activitySummary",
      error: "Keep your work summary under 2,500 characters.",
    };
  }

  const keyTakeawayRaw = cleanOptional(input.keyTakeaway);
  if (keyTakeawayRaw && keyTakeawayRaw.length > 300) {
    return {
      ok: false,
      field: "keyTakeaway",
      error: "Keep your key takeaway under 300 characters.",
    };
  }

  const toolsUsed = normalizeToolsUsed(input.toolsUsed);

  return {
    ok: true,
    data: {
      activitySummary,
      toolsUsed,
      keyTakeaway: keyTakeawayRaw ?? null,
    },
  };
}

export function validateDiagramMeta(input: {
  weekNumber: unknown;
  diagramSource: unknown;
  mimeType: unknown;
  sizeBytes: unknown;
}): ValidationResult<DiagramUploadMeta> {
  const weekNum =
    typeof input.weekNumber === "number"
      ? input.weekNumber
      : Number(input.weekNumber);

  if (!Number.isInteger(weekNum) || weekNum < 1 || weekNum > SIWES_TOTAL_WEEKS) {
    return {
      ok: false,
      field: "weekNumber",
      error: "Choose a valid week from Week 1 to Week 16.",
    };
  }

  const source = input.diagramSource;
  if (source !== "upload" && source !== "sketchpad") {
    return {
      ok: false,
      field: "diagramSource",
      error: "Choose either upload or sketchpad as the diagram source.",
    };
  }

  const mime = typeof input.mimeType === "string" ? input.mimeType.trim() : "";
  if (
    !ALLOWED_DIAGRAM_MIME_TYPES.includes(mime as DiagramMimeType)
  ) {
    return {
      ok: false,
      field: "file",
      error: "Upload a PNG, JPEG, or WebP image file.",
    };
  }

  const size = typeof input.sizeBytes === "number" ? input.sizeBytes : Number(input.sizeBytes);
  if (!Number.isFinite(size) || size <= 0) {
    return {
      ok: false,
      field: "file",
      error: "The selected image file is empty.",
    };
  }
  if (size > MAX_DIAGRAM_BYTES) {
    return {
      ok: false,
      field: "file",
      error: "Image size must be 2 MB or less after compression.",
    };
  }

  return {
    ok: true,
    data: {
      weekNumber: weekNum,
      diagramSource: source,
      mimeType: mime as DiagramMimeType,
      sizeBytes: size,
    },
  };
}

export function validateSearchVaultParams(input: {
  q?: string | null;
  week?: string | null;
  tool?: string | null;
  scope?: string | null;
}): VaultSearchParams {
  const q = typeof input.q === "string" ? input.q.trim().slice(0, 120) : "";
  const tool =
    typeof input.tool === "string" ? input.tool.trim().slice(0, 40) : "";

  let weekNumber: number | null = null;
  if (typeof input.week === "string" && input.week.trim()) {
    const parsed = Number(input.week.trim());
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= SIWES_TOTAL_WEEKS) {
      weekNumber = parsed;
    }
  }

  const rawScope = typeof input.scope === "string" ? input.scope.trim() : "";
  const scope: VaultFilterScope =
    rawScope === "logged" || rawScope === "diagrams" ? rawScope : "all";

  return { q, weekNumber, tool, scope };
}
