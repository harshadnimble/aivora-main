"use client";

import Link from "next/link";
import { Menu, PanelLeft, ShieldCheck, UserCheck } from "lucide-react";
import ApiKeyManager from "@/components/ApiKeyManager";
import GlobalSearch from "@/components/GlobalSearch";
import type { UserSession } from "@/lib/auth";

export interface AppHeaderProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onOpenMobile: () => void;
  session: UserSession | null;
  showApiKeyButton?: boolean;
}

export function AppHeader({
  collapsed,
  onToggleCollapsed,
  onOpenMobile,
  session,
  showApiKeyButton = false,
}: AppHeaderProps) {
  return (
    <header
      data-app-header
      className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2.5 border-b border-[#303336] bg-[#17191B]/95 px-3 backdrop-blur-md sm:gap-3 sm:px-6"
    >
      <button
        type="button"
        onClick={onOpenMobile}
        aria-label="Open navigation menu"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#303336] bg-[#202326] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#282B2E] hover:text-[#F5F5F5] md:hidden"
      >
        <Menu className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#303336] bg-[#202326] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#282B2E] hover:text-[#F5F5F5] md:grid"
      >
        <PanelLeft className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1 max-w-md">
        <GlobalSearch compact />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {showApiKeyButton && <ApiKeyManager />}

        {session?.role === "admin" && (
          <Link
            href="/admin"
            className="hidden h-9 items-center gap-1.5 rounded-xl border border-[#303336] bg-[#202326] px-3 text-[13px] font-semibold text-[#D9F238] transition-colors duration-150 hover:border-[#3E4246] hover:bg-[#282B2E] lg:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Admin</span>
          </Link>
        )}

        <Link
          href={session ? "/account" : "/login"}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#303336] bg-[#202326] px-3 text-[13px] font-semibold text-[#F5F5F5] transition-colors duration-150 hover:border-[#3E4246] hover:bg-[#282B2E]"
        >
          {session ? (
            <>
              <UserCheck className="h-3.5 w-3.5 text-[#35C98A]" />
              <span className="hidden max-w-[140px] truncate sm:inline">
                {session.name || session.email.split("@")[0]}
              </span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </Link>

        <Link
          href="/pricing"
          className="inline-flex h-9 items-center justify-center rounded-xl bg-[#D9F238] px-3.5 text-[13px] font-semibold text-[#17191B] transition-[background-color,transform] duration-150 hover:-translate-y-px hover:bg-[#CBE52D]"
        >
          Subscribe
        </Link>
      </div>
    </header>
  );
}
