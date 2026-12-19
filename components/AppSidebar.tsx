"use client";

import Link from "next/link";
import {
  ChevronRight,
  CreditCard,
  FileText,
  Film,
  LayoutGrid,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import type { UserSession } from "@/lib/auth";

export interface AppSidebarProps {
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  session: UserSession | null;
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9F238]"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#303336] bg-[#202326] transition-colors duration-150 group-hover:border-[#D9F238]/50">
        <svg
          width="18"
          height="18"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M14 4.5C15.8 4.5 17.2 6.2 18.8 9.2L22.5 16.2C23.8 18.7 22.8 21.8 20.1 22.5C17.8 23.1 15.8 21.5 14 20.4C12.2 21.5 10.2 23.1 7.9 22.5C5.2 21.8 4.2 18.7 5.5 16.2L9.2 9.2C10.8 6.2 12.2 4.5 14 4.5Z"
            stroke="#D9F238"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.6 15.6C11.4 14.3 16.6 14.3 18.4 15.6"
            stroke="#D9F238"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="min-w-0 leading-none">
          <span className="block text-[15px] font-bold tracking-[0.06em] text-[#F5F5F5]">
            AIVORA
          </span>
          <span className="mt-0.5 block text-[10px] font-medium tracking-[0.12em] text-[#71717A]">
            BY CODEPALETTE
          </span>
        </span>
      )}
    </Link>
  );
}

export function AppSidebar({
  pathname,
  collapsed,
  mobileOpen,
  onCloseMobile,
  session,
}: AppSidebarProps) {
  const navItemClass = (active: boolean) =>
    `group flex h-[40px] items-center gap-2.5 rounded-xl px-2.5 text-[14px] font-medium transition-[background-color,color,border-color] duration-150 ${
      collapsed ? "justify-center px-0" : ""
    } ${
      active
        ? "border border-[#D9F238]/25 bg-[#D9F238]/10 text-[#D9F238]"
        : "border border-transparent text-[#A1A1AA] hover:bg-[#202326] hover:text-[#F5F5F5]"
    }`;

  const renderLinks = (compact: boolean) => (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      <div>
        {!compact && (
          <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#71717A]">
            Main
          </p>
        )}
        <div className="space-y-1">
          <Link
            href="/"
            onClick={onCloseMobile}
            title="All Tools"
            className={navItemClass(pathname === "/")}
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            {!compact && <span>All Tools</span>}
          </Link>
          <Link
            href="/tools/pdf-suite"
            onClick={onCloseMobile}
            title="PDF Suite"
            className={navItemClass(pathname === "/tools/pdf-suite")}
          >
            <FileText className="h-4 w-4 shrink-0" />
            {!compact && <span>PDF Suite</span>}
          </Link>
          <Link
            href="/tools/reelcraft-studio"
            onClick={onCloseMobile}
            title="Reels Editor"
            className={navItemClass(pathname === "/tools/reelcraft-studio")}
          >
            <Film className="h-4 w-4 shrink-0" />
            {!compact && <span>Reels Editor</span>}
          </Link>
          <Link
            href="/pricing"
            onClick={onCloseMobile}
            title="Pricing"
            className={navItemClass(pathname === "/pricing")}
          >
            <CreditCard className="h-4 w-4 shrink-0" />
            {!compact && <span>Pricing</span>}
          </Link>
          <Link
            href={session ? "/account" : "/login"}
            onClick={onCloseMobile}
            title={session ? "Account" : "Sign In"}
            className={navItemClass(
              pathname === "/login" || pathname === "/account",
            )}
          >
            {session ? (
              <UserCheck className="h-4 w-4 shrink-0 text-[#35C98A]" />
            ) : (
              <LogIn className="h-4 w-4 shrink-0" />
            )}
            {!compact && (
              <span className="truncate">{session ? "Account" : "Sign In"}</span>
            )}
          </Link>
          {session?.role === "admin" && (
            <Link
              href="/admin"
              onClick={onCloseMobile}
              title="Admin Console"
              className={navItemClass(pathname === "/admin")}
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#D9F238]" />
              {!compact && <span>Admin</span>}
            </Link>
          )}
        </div>
      </div>
    </nav>
  );

  const renderFooterPanel = (compact: boolean) => {
    if (compact) {
      return (
        <div className="border-t border-[#303336] p-3">
          <Link
            href={session ? "/account" : "/pricing"}
            title={session ? session.email : "Upgrade to Pro"}
            className="grid h-10 w-full place-items-center rounded-xl border border-[#303336] bg-[#202326] text-[#D9F238] transition-colors duration-150 hover:bg-[#282B2E]"
          >
            <Sparkles className="h-4 w-4" />
          </Link>
        </div>
      );
    }

    return (
      <div className="border-t border-[#303336] p-3">
        {session ? (
          <Link
            href="/account"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 rounded-xl border border-[#303336] bg-[#202326] p-2.5 transition-colors duration-150 hover:border-[#3E4246] hover:bg-[#282B2E]"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#D9F238]/15 text-[12px] font-bold text-[#D9F238]">
              {(session.name || session.email).slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold text-[#F5F5F5]">
                {session.name || session.email}
              </span>
              <span className="block text-[11px] text-[#35C98A]">
                {session.role === "admin" ? "Admin · Active" : "Signed in"}
              </span>
            </span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
          </Link>
        ) : (
          <div className="rounded-xl border border-[#303336] bg-[#202326] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#F5F5F5]">
                Aivora Workspace
              </span>
              <span className="rounded bg-[#D9F238]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#D9F238]">
                Free
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#71717A]">
              80+ AI &amp; creator tools in one dark workspace.
            </p>
            <Link
              href="/pricing"
              onClick={onCloseMobile}
              className="mt-2.5 inline-flex h-8 w-full items-center justify-center rounded-lg bg-[#D9F238] text-[12px] font-semibold text-[#17191B] transition-colors duration-150 hover:bg-[#CBE52D]"
            >
              View Plans
            </Link>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        aria-label="Workspace navigation"
        className={`hidden shrink-0 flex-col border-r border-[#303336] bg-[#141618] transition-[width] duration-200 md:sticky md:top-0 md:flex md:h-screen ${
          collapsed ? "md:w-[72px]" : "md:w-[236px]"
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-[#303336] px-4 ${
            collapsed ? "justify-center px-2" : ""
          }`}
        >
          <Brand compact={collapsed} />
        </div>
        {renderLinks(collapsed)}
        {renderFooterPanel(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full w-[264px] max-w-[85vw] flex-col border-r border-[#303336] bg-[#141618] animate-fade-in">
            <div className="flex h-16 items-center justify-between border-b border-[#303336] px-4">
              <Brand />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="grid h-8 w-8 place-items-center rounded-lg border border-[#303336] bg-[#202326] text-[#A1A1AA] hover:text-[#F5F5F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderLinks(false)}
            {renderFooterPanel(false)}
          </aside>
        </div>
      )}
    </>
  );
}
