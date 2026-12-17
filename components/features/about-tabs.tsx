"use client";

import { useState } from "react";

import { LegalDocument } from "@/components/features/legal-document";
import { Card } from "@/components/ui/card";
import {
  CHANGELOG_ENTRIES,
  CONTACT_EMAIL,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
} from "@/constants/legal";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/i18n/provider";

const TABS = ["privacy", "terms", "feedback", "changelog"] as const;
type Tab = (typeof TABS)[number];

/**
 * 关于页：隐私政策 / 用户协议 / 意见反馈 / 版本记录。
 * 所有长文案来自 locales/legal 段与 constants/legal.ts，组件内不硬编码大段文字。
 */
export function AboutTabs() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("privacy");

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
          {t("nav.about")}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{t("about.title")}</h1>
      </div>

      <div
        role="tablist"
        aria-label={t("about.title")}
        className="flex gap-1 overflow-x-auto rounded-md border border-line bg-surface/70 p-1"
      >
        {TABS.map((item) => {
          const active = tab === item;
          return (
            <button
              key={item}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(item)}
              className={cn(
                "shrink-0 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                active ? "bg-brand-soft text-brand-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              {t(`about.tabs.${item}`)}
            </button>
          );
        })}
      </div>

      <Card className="p-5">
        {tab === "privacy" ? (
          <LegalDocument updatedKey="legal.privacy.updated" sections={PRIVACY_SECTIONS} />
        ) : null}

        {tab === "terms" ? (
          <LegalDocument updatedKey="legal.terms.updated" sections={TERMS_SECTIONS} />
        ) : null}

        {tab === "feedback" ? (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-ink">{t("about.feedbackTitle")}</h2>
            <p className="text-sm leading-relaxed text-ink-soft">{t("about.feedbackBody")}</p>
            <p className="text-sm text-ink-soft">
              {t("about.contact")}:{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-medium text-brand underline-offset-4 hover:underline"
              >
                {CONTACT_EMAIL}
              </a>
            </p>
          </div>
        ) : null}

        {tab === "changelog" ? (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-ink">{t("about.changelogTitle")}</h2>
            <ol className="space-y-3">
              {CHANGELOG_ENTRIES.map((entry) => (
                <li key={entry.version} className="border-l-2 border-brand/40 pl-3">
                  <p className="text-sm font-medium text-ink">
                    {t(entry.titleKey)}
                    <span className="ml-2 text-xs font-normal text-ink-muted">{entry.date}</span>
                  </p>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
