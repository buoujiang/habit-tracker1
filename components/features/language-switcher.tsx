"use client";

import { cn } from "@/lib/cn";
import { localeLabels, locales } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/provider";

/** 语言切换：切换后所有客户端文案立即变化，并通过 router.refresh 让服务端文案同步 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t, pending } = useI18n();

  return (
    <div
      role="group"
      aria-label={t("common.language")}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-line bg-surface/70 p-1",
        className,
      )}
    >
      {locales.map((item) => {
        const active = locale === item;
        return (
          <button
            key={item}
            type="button"
            onClick={() => setLocale(item)}
            aria-pressed={active}
            className={cn(
              "rounded-sm px-2 py-1 text-xs font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
              active ? "bg-brand-soft text-brand-ink" : "text-ink-muted hover:text-ink",
            )}
          >
            {localeLabels[item].native}
          </button>
        );
      })}
      {pending ? <span className="sr-only">…</span> : null}
    </div>
  );
}
