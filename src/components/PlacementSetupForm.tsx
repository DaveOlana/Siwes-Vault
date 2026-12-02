"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  UserCheck,
} from "lucide-react";
import {
  formatDisplayDate,
  generateSiwesSchedule,
  validateStartDate,
} from "@/lib/date-engine";

interface PlacementSetupFormProps {
  defaultStudentName: string;
}

const INPUT_CLASS = "field-input min-h-[42px] px-3.5 py-2 text-sm";

const LABEL_CLASS =
  "block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5";

export function PlacementSetupForm({
  defaultStudentName,
}: PlacementSetupFormProps) {
  const router = useRouter();

  const [studentName, setStudentName] = useState(defaultStudentName);
  const [matricNo, setMatricNo] = useState("");
  const [placementListNo, setPlacementListNo] = useState("");
  const [department, setDepartment] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [industrySupervisorName, setIndustrySupervisorName] = useState("");
  const [startDate, setStartDate] = useState("");

  // Optional M3-ready fields (OQ-03 & OQ-09)
  const [showOptional, setShowOptional] = useState(false);
  const [institutionName, setInstitutionName] = useState("");
  const [levelOrProgramme, setLevelOrProgramme] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companySector, setCompanySector] = useState("");
  const [assignedUnit, setAssignedUnit] = useState("");
  const [institutionSupervisorName, setInstitutionSupervisorName] =
    useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dateValidation = useMemo(() => {
    if (!startDate) return null;
    return validateStartDate(startDate);
  }, [startDate]);

  const schedulePreview = useMemo(() => {
    if (!dateValidation?.ok) return null;
    const weeks = generateSiwesSchedule(dateValidation.isoDate);
    return {
      firstDay: weeks[0].startDate,
      lastDay: weeks[15].endDate,
      w1Days: weeks[0].days.map((d) => d.weekdayName.slice(0, 3)).join(" · "),
    };
  }, [dateValidation]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const check = validateStartDate(startDate);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName,
          matricNo,
          placementListNo,
          department,
          companyName,
          industrySupervisorName,
          startDate,
          institutionName,
          levelOrProgramme,
          companyAddress,
          companySector,
          assignedUnit,
          institutionSupervisorName,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save placement setup.");
        setSubmitting(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while saving your placement. Try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--color-danger-text)]"
        >
          {error}
        </div>
      )}

      {/* Core Placement Details */}
      <div className="surface-panel p-5 sm:p-7 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--color-border)]">
          <UserCheck
            className="h-4 w-4 text-[var(--color-primary)]"
            strokeWidth={1.75}
          />
          <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Required Placement Details
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="studentName" className={LABEL_CLASS}>
              Student Full Name *
            </label>
            <input
              id="studentName"
              type="text"
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="e.g. Chukwudi Ozioma Gospel"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="matricNo" className={LABEL_CLASS}>
              Matriculation Number *
            </label>
            <input
              id="matricNo"
              type="text"
              required
              value={matricNo}
              onChange={(e) => setMatricNo(e.target.value)}
              placeholder="e.g. F/ND/24/3210044"
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>

          <div>
            <label htmlFor="department" className={LABEL_CLASS}>
              Department *
            </label>
            <input
              id="department"
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Computer Science"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="companyName" className={LABEL_CLASS}>
              Company / Organization *
            </label>
            <input
              id="companyName"
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Interswitch Group"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="industrySupervisorName" className={LABEL_CLASS}>
              Industry Supervisor *
            </label>
            <input
              id="industrySupervisorName"
              type="text"
              required
              value={industrySupervisorName}
              onChange={(e) => setIndustrySupervisorName(e.target.value)}
              placeholder="e.g. Engr. Tunde Bakare"
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="startDate" className={LABEL_CLASS}>
              SIWES Start Date (Monday–Saturday) *
            </label>
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-text-muted)]"
                strokeWidth={1.75}
              />
              <input
                id="startDate"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${INPUT_CLASS} pl-10 font-mono`}
              />
            </div>

            {dateValidation && !dateValidation.ok && (
              <p className="mt-2 text-xs font-medium text-[var(--color-danger-text)]">
                {dateValidation.error}
              </p>
            )}

            {schedulePreview && (
              <div className="mt-3 rounded-lg border border-[var(--color-success-border)] bg-[var(--color-success-bg)] px-3.5 py-2.5 text-xs text-[var(--color-success-text)] flex items-start gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
                <div>
                  <p className="font-medium">
                    16 weeks · 96 working days ({formatDisplayDate(schedulePreview.firstDay)} →{" "}
                    {formatDisplayDate(schedulePreview.lastDay)})
                  </p>
                  <p className="mt-0.5 opacity-90">
                    Week 1 pattern: {schedulePreview.w1Days} (Sundays skipped automatically)
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Optional M3 Report & Institution Profile */}
      <div className="surface-panel overflow-hidden">
        <button
          type="button"
          aria-expanded={showOptional}
          onClick={() => setShowOptional((prev) => !prev)}
          className="w-full min-h-[48px] px-5 py-3.5 sm:px-7 flex items-center justify-between text-left hover:bg-[var(--color-surface-subtle)] transition-colors duration-150"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Building2
              className="h-4 w-4 text-[var(--color-text-muted)]"
              strokeWidth={1.75}
            />
            <span className="text-sm font-medium text-[var(--color-text-primary)]">
              Organization Profile &amp; Institution Details
            </span>
            <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
              Optional · Used in Final Report
            </span>
          </div>
          {showOptional ? (
            <ChevronUp
              className="h-4 w-4 text-[var(--color-text-muted)] shrink-0"
              strokeWidth={1.75}
            />
          ) : (
            <ChevronDown
              className="h-4 w-4 text-[var(--color-text-muted)] shrink-0"
              strokeWidth={1.75}
            />
          )}
        </button>

        {showOptional && (
          <div className="px-5 pb-6 sm:px-7 sm:pb-7 pt-4 border-t border-[var(--color-border)] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="institutionName" className={LABEL_CLASS}>
                Institution Name
              </label>
              <input
                id="institutionName"
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder="e.g. Yaba College of Technology"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="levelOrProgramme" className={LABEL_CLASS}>
                Level / Programme
              </label>
              <input
                id="levelOrProgramme"
                type="text"
                value={levelOrProgramme}
                onChange={(e) => setLevelOrProgramme(e.target.value)}
                placeholder="e.g. ND II / 300 Level"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="companySector" className={LABEL_CLASS}>
                Industry Sector
              </label>
              <input
                id="companySector"
                type="text"
                value={companySector}
                onChange={(e) => setCompanySector(e.target.value)}
                placeholder="e.g. FinTech / Software Engineering"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="assignedUnit" className={LABEL_CLASS}>
                Assigned Unit / Team
              </label>
              <input
                id="assignedUnit"
                type="text"
                value={assignedUnit}
                onChange={(e) => setAssignedUnit(e.target.value)}
                placeholder="e.g. Core Infrastructure"
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="companyAddress" className={LABEL_CLASS}>
                Company Address
              </label>
              <input
                id="companyAddress"
                type="text"
                value={companyAddress}
                onChange={(e) => setCompanyAddress(e.target.value)}
                placeholder="e.g. 1648C Oko Awo Street, Victoria Island, Lagos"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="placementListNo" className={LABEL_CLASS}>
                Placement List No.
              </label>
              <input
                id="placementListNo"
                type="text"
                value={placementListNo}
                onChange={(e) => setPlacementListNo(e.target.value)}
                placeholder="e.g. 1769"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="institutionSupervisorName" className={LABEL_CLASS}>
                Institution Supervisor Name
              </label>
              <input
                id="institutionSupervisorName"
                type="text"
                value={institutionSupervisorName}
                onChange={(e) => setInstitutionSupervisorName(e.target.value)}
                placeholder="e.g. Dr. K. Adeyemi"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting || (dateValidation !== null && !dateValidation.ok)}
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-6 py-3 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-150"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
            <span>Generating 16-week logbook...</span>
          </>
        ) : (
          <>
            <span>Generate My 16-Week Logbook</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </>
        )}
      </button>
    </form>
  );
}
