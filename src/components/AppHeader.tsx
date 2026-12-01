"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { BookOpen, FileText, LogOut, Search } from "lucide-react";

interface AppHeaderProps {
  activeTab: "logbook" | "vault" | "export";
  userEmail: string;
}

export function AppHeader({ activeTab, userEmail }: AppHeaderProps) {
  return (
    <header className="crystalline-header sticky top-0 z-30 no-print">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-2.5 sm:py-0 sm:h-16 flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0071e3] text-white shadow-sm">
            <BookOpen className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <span className="font-semibold tracking-tight text-slate-900">
            SIWES Vault
          </span>
        </Link>

        <nav
          aria-label="Primary sections"
          className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-center gap-1 rounded-full bg-slate-100/90 p-1 border border-slate-200/70"
        >
          <Link
            href="/dashboard"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "logbook"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Logbook</span>
          </Link>

          <Link
            href="/vault"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "vault"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search &amp; Vault</span>
          </Link>

          <Link
            href="/export"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "export"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Export Studio</span>
          </Link>
        </nav>

        <div className="order-2 sm:order-3 flex items-center gap-3">
          <span className="hidden md:inline text-xs text-slate-500 truncate max-w-[180px]">
            {userEmail}
          </span>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
