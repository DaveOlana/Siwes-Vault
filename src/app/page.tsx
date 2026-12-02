import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  FileSpreadsheet,
  PenTool,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { getActivePlacementWithSchedule } from "@/lib/placement-service";

export default async function HomePage() {
  const session = await auth();
  if (session?.user?.id) {
    const placement = await getActivePlacementWithSchedule(session.user.id);
    redirect(placement ? "/dashboard" : "/setup");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-background)]">
      <header className="app-header-bar">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-[var(--header-height)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-text-primary)] text-white">
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.9} />
            </span>
            <span className="text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">
              SIWES Vault
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-input-bg)] hover:text-[var(--color-text-primary)] transition-colors duration-150"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center min-h-[36px] rounded-lg bg-[var(--color-primary)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)] transition-colors duration-150"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-12 sm:py-20 flex flex-col justify-center"
      >
        <div className="max-w-[65ch]">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
            Nigerian Tertiary SIWES Workspace
          </p>
          <h1 className="mt-3 text-[clamp(2rem,4.5vw,3rem)] font-semibold tracking-tight text-[var(--color-text-primary)] leading-[1.12]">
            Your 16-week SIWES logbook, structured from day one.
          </h1>
          <p className="mt-4 text-base text-[var(--color-text-secondary)] leading-relaxed">
            Record daily industrial training tasks from your phone, draw or upload weekly diagrams, search past entries by tool, and print an official A4 YABATECH logbook PDF alongside a compiled Chapters 2–4 report starter.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg bg-[var(--color-primary)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)] transition-colors duration-150"
            >
              <span>Create Student Account</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[44px] rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)] transition-colors duration-150"
            >
              <span>Sign In</span>
            </Link>
          </div>
        </div>

        <section
          aria-label="Core capabilities"
          className="mt-14 surface-panel divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-border)] grid grid-cols-1 sm:grid-cols-3"
        >
          <div className="p-6">
            <CalendarCheck2
              className="h-4.5 w-4.5 text-[var(--color-primary)]"
              strokeWidth={1.75}
            />
            <h2 className="mt-3 text-sm font-semibold text-[var(--color-text-primary)]">
              96-Day Mon–Sat Engine
            </h2>
            <p className="mt-1.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
              Enter your Start Date once to generate 16 rolling 6-day weeks with Sundays skipped automatically.
            </p>
          </div>

          <div className="p-6">
            <PenTool
              className="h-4.5 w-4.5 text-[var(--color-primary)]"
              strokeWidth={1.75}
            />
            <h2 className="mt-3 text-sm font-semibold text-[var(--color-text-primary)]">
              Weekly Diagram Studio
            </h2>
            <p className="mt-1.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
              Sketch block diagrams on the built-in HTML5 canvas or upload compressed site photos every week.
            </p>
          </div>

          <div className="p-6">
            <FileSpreadsheet
              className="h-4.5 w-4.5 text-[var(--color-primary)]"
              strokeWidth={1.75}
            />
            <h2 className="mt-3 text-sm font-semibold text-[var(--color-text-primary)]">
              Official PDF &amp; Report Builder
            </h2>
            <p className="mt-1.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
              Print pure black-on-white A4 logbook sheets with 5-week monthly summaries and compiled Chapters 2–4.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
