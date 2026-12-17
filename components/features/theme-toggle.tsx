"use client";

import { useEffect, useState } from "react";

import { useI18n } from "@/lib/i18n/provider";

type ThemeMode = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "habitflow.theme";
const ORDER: ThemeMode[] = ["light", "dark", "system"];

function isThemeMode(value: string | null): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

function applyTheme(mode: ThemeMode): void {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = mode === "dark" || (mode === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", dark);
}

/** 主题切换：浅色（默认）/ 深色 / 跟随系统 */
export function ThemeToggle() {
  const { t } = useI18n();
  const [mode, setMode] = useState<ThemeMode>("system");

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      stored = null;
    }
    // 只在挂载后读一次本地缓存（服务端无法预知），属于「同步外部存储」而非级联更新
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isThemeMode(stored)) setMode(stored);
  }, []);

  // 跟随系统时，系统主题变化要实时生效
  useEffect(() => {
    if (mode !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [mode]);

  const cycle = () => {
    const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    setMode(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // 忽略隐私模式下的写入失败
    }
  };

  const label = t(`theme.${mode}`);

  return (
    <button
      type="button"
      onClick={cycle}
      title={`${t("common.theme")}：${label}`}
      aria-label={`${t("common.theme")}：${label}`}
      className="grid size-9 place-items-center rounded-md border border-line bg-surface text-ink-soft transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
    >
      {mode === "dark" ? (
        <svg viewBox="0 0 20 20" className="size-4" fill="none" aria-hidden="true">
          <path
            d="M16 11.2A6.4 6.4 0 0 1 8.8 4a6.6 6.6 0 1 0 7.2 7.2Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      ) : mode === "light" ? (
        <svg viewBox="0 0 20 20" className="size-4" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="3.4" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M10 2.5v1.7M10 15.8v1.7M2.5 10h1.7M15.8 10h1.7M4.7 4.7l1.2 1.2M14.1 14.1l1.2 1.2M15.3 4.7l-1.2 1.2M5.9 14.1l-1.2 1.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" className="size-4" fill="none" aria-hidden="true">
          <rect x="2.8" y="4" width="14.4" height="9.4" rx="1.6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 16.5h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}
