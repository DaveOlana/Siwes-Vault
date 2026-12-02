"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { BookOpen, FileText, LogOut, Search } from "lucide-react";

interface AppHeaderProps {
  activeTab: "logbook" | "vault" | "export";
  userEmail: string;
}

const NAV_ITEMS = [
  { id: "logbook", href: "/dashboard", label: "Logbook", icon: BookOpen },
  { id: "vault", href: "/vault", label: "Search & Vault", icon: Search },
  { id: "export", href: "/export", label: "Export Studio", icon: FileText },
] as const;

export function AppHeader({ activeTab, userEmail }: AppHeaderProps) {
  return (
    <header className="app-header-bar sticky top-0 z-30 no-print">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-2.5 sm:py-0 sm:h-[var(--header-height)] flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2.5 min-h-[36px] rounded-lg"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-text-primary)] text-white">
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.9} />
          </span>
          <span className="text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">
            SIWES Vault
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="order-3 sm:order-2 w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 rounded-[10px] bg-[var(--color-input-bg)] p-1"
        >
          {NAV_ITEMS.map(({ id, href, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <Link
                key={id}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[32px] rounded-[7px] px-2.5 sm:px-3.5 py-1 text-xs font-medium transition-all duration-150 ${
                  isActive
                    ? "bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="order-2 sm:order-3 flex items-center gap-3">
          <span className="hidden md:inline text-xs text-[var(--color-text-muted)] truncate max-w-[180px]">
            {userEmail}
          </span>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="inline-flex items-center gap-1.5 min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-input-bg)] hover:text-[var(--color-text-primary)] transition-colors duration-150"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
