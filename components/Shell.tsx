"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { AppSidebar } from "@/components/AppSidebar";
import {
  AUTH_EVENT,
  getUserSession,
  syncServerSession,
  type UserSession,
} from "@/lib/auth";

export default function Shell({
  children,
  showApiKeyButton = false,
}: {
  children: React.ReactNode;
  showApiKeyButton?: boolean;
  providerLabel?: string;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [session, setSession] = useState<UserSession | null>(null);
  const isLoginRoute = pathname === "/login";
  const isToolRoute = pathname.startsWith("/tools/");

  useEffect(() => {
    const syncEmbed = () => {
      const params = new URLSearchParams(window.location.search);
      const root = document.documentElement;
      if (params.get("embed") === "1") {
        root.dataset.embed = "1";
        root.dataset.embedCompact = params.get("compact") === "0" ? "0" : "1";
        root.dataset.embedTheme =
          params.get("theme") === "light" ? "light" : "dark";
      } else {
        delete root.dataset.embed;
        delete root.dataset.embedCompact;
        delete root.dataset.embedTheme;
      }
    };
    syncEmbed();
  }, [pathname]);

  useEffect(() => {
    const sync = () => setSession(getUserSession());
    sync();
    void syncServerSession();
    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUTH_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (isLoginRoute) {
    return (
      <div className="min-h-screen bg-[#17191B] text-[#F5F5F5]">
        <main className="login-shell">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#17191B] text-[#F5F5F5]">
      <AppSidebar
        pathname={pathname}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        session={session}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((v) => !v)}
          onOpenMobile={() => setMobileOpen(true)}
          session={session}
          showApiKeyButton={showApiKeyButton}
        />

        <main
          data-app-main
          className={
            isToolRoute
              ? "flex min-w-0 flex-1 flex-col"
              : "mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
