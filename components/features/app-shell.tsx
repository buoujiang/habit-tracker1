"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTransition } from "react";

import { signOut } from "@/actions/auth";
import { LanguageSwitcher } from "@/components/features/language-switcher";
import { ThemeToggle } from "@/components/features/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { APP_NAME } from "@/lib/env";
import { useI18n } from "@/lib/i18n/provider";

const NAV_ITEMS = [
  { href: "/dashboard", labelKey: "nav.dashboard", tour: "nav-dashboard" },
  { href: "/categories", labelKey: "nav.categories", tour: "nav-categories" },
  { href: "/stats", labelKey: "nav.stats", tour: "nav-stats" },
  { href: "/settings", labelKey: "nav.settings", tour: "nav-settings" },
  { href: "/about", labelKey: "nav.about", tour: "nav-about" },
] as const;

function NavIcon({ href }: { href: string }) {
  const common = { stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

  if (href === "/dashboard") {
    return (
      <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
        <rect x="2.8" y="2.8" width="6" height="6" rx="1.6" {...common} />
        <rect x="11.2" y="2.8" width="6" height="6" rx="1.6" {...common} />
        <rect x="2.8" y="11.2" width="6" height="6" rx="1.6" {...common} />
        <rect x="11.2" y="11.2" width="6" height="6" rx="1.6" {...common} />
      </svg>
    );
  }
  if (href === "/categories") {
    return (
      <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
        <path d="M2.8 6.2c0-1 .8-1.8 1.8-1.8h2.6l1.6 2h6.6c1 0 1.8.8 1.8 1.8v6.2c0 1-.8 1.8-1.8 1.8H4.6c-1 0-1.8-.8-1.8-1.8V6.2Z" {...common} />
      </svg>
    );
  }
  if (href === "/stats") {
    return (
      <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
        <path d="M3.4 16.2h13.2" {...common} />
        <rect x="4.6" y="10.4" width="2.8" height="4.2" rx="0.8" {...common} />
        <rect x="8.6" y="7.2" width="2.8" height="7.4" rx="0.8" {...common} />
        <rect x="12.6" y="4" width="2.8" height="10.6" rx="0.8" {...common} />
      </svg>
    );
  }
  if (href === "/settings") {
    return (
      <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
        <circle cx="10" cy="10" r="2.6" {...common} />
        <path d="M10 2.8v1.6M10 15.6v1.6M17.2 10h-1.6M4.4 10H2.8M15.1 4.9l-1.1 1.1M6 14l-1.1 1.1M15.1 15.1L14 14M6 6L4.9 4.9" {...common} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7.2" {...common} />
      <path d="M10 9.2v4.4M10 6.6h.01" {...common} />
    </svg>
  );
}

/** 业务页统一外壳：顶部导航（桌面）+ 底部导航（移动）+ 语言 / 主题 / 退出登录 */
export function AppShell({ email, children }: { email: string; children: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [loggingOut, startTransition] = useTransition();

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const handleLogout = () => {
    startTransition(async () => {
      await signOut();
    });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="glass sticky top-0 z-40 border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="brand-gradient grid size-8 place-items-center rounded-md shadow-card">
              <svg viewBox="0 0 20 20" className="size-4 text-white" fill="none" aria-hidden="true">
                <path d="M4.2 10.6l3.6 3.6L15.8 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-sm font-semibold tracking-tight text-ink">{APP_NAME}</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label={t("nav.dashboard")}>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                data-tour={item.tour}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-brand-soft text-brand-ink"
                    : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                )}
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex">
              <LanguageSwitcher />
            </div>
            <ThemeToggle />
            <div className="hidden sm:flex">
              <Button
                variant="ghost"
                size="sm"
                loading={loggingOut}
                loadingText={t("common.loggingOut")}
                onClick={handleLogout}
              >
                {t("common.logout")}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pb-12">{children}</main>

      <nav
        className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line pb-[env(safe-area-inset-bottom)] sm:hidden"
        aria-label={t("nav.dashboard")}
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-brand" : "text-ink-muted",
                )}
              >
                <NavIcon href={item.href} />
                {t(item.labelKey)}
              </Link>
            );
          })}
        </div>
      </nav>

      <span className="sr-only">{email}</span>
    </div>
  );
}
