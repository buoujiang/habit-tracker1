"use client";

import { useI18n } from "@/lib/i18n/provider";
import { type LegalSection } from "@/constants/legal";

/**
 * 隐私政策 / 用户协议的渲染器。
 * 长文案全部放在 locales/*.json 的 legal 段，这里只按顺序渲染标题与正文。
 */
export function LegalDocument({
  updatedKey,
  sections,
}: {
  updatedKey: string;
  sections: LegalSection[];
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <p className="text-xs text-ink-muted">{t(updatedKey)}</p>

      <div className="space-y-4">
        {sections.map((section) => (
          <section key={section.titleKey} className="space-y-1">
            <h3 className="text-sm font-semibold text-ink">{t(section.titleKey)}</h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">
              {t(section.bodyKey)}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
