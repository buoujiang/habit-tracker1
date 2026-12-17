"use client";

import { REQUIRED_ENV_KEYS } from "@/lib/env";
import { useI18n } from "@/lib/i18n/provider";

/**
 * Supabase 未配置时的顶部醒目提示。
 * 这里必须给出「缺哪两个变量」的具体指引，而不是让页面白屏或抛出英文报错。
 */
export function ConfigBanner() {
  const { t } = useI18n();

  return (
    <div role="alert" className="border-b border-warning/40 bg-warning/12 px-4 py-3 text-sm">
      <div className="mx-auto flex max-w-5xl flex-col gap-1.5">
        <p className="font-semibold text-ink">{t("auth.notConfiguredTitle")}</p>
        <p className="text-ink-soft">{t("auth.notConfiguredBody")}</p>
        <ul className="flex flex-wrap gap-2 pt-0.5">
          {REQUIRED_ENV_KEYS.map((key) => (
            <li
              key={key}
              className="rounded-sm border border-line bg-surface px-2 py-1 font-mono text-[11px] text-ink-soft"
            >
              {key}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
