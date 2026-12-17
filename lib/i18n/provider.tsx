"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { persistLanguage } from "@/actions/profile";

import { LOCALE_COOKIE, LOCALE_STORAGE_KEY, isLocale, localeLabels, type Locale } from "./config";
import { createTranslator, type TranslateFn } from "./translate";

type I18nContextValue = {
  locale: Locale;
  t: TranslateFn;
  setLocale: (next: Locale) => void;
  /** 语言切换触发的服务端重新渲染是否进行中 */
  pending: boolean;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  // 用 override 而不是直接改 props：切换语言后无需刷新页面即可生效
  const [override, setOverride] = useState<Locale | null>(null);
  const [pending, startTransition] = useTransition();
  const bootstrapped = useRef(false);

  const locale = override ?? initialLocale;

  const setLocale = useCallback(
    (next: Locale) => {
      if (!isLocale(next)) return;
      setOverride(next);

      // 1. Cookie：服务端渲染（含刷新后）优先读取
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      // 2. 本地缓存兜底
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // 隐私模式下 localStorage 可能不可用，忽略即可
      }
      document.documentElement.lang = localeLabels[next].htmlLang;

      // 3. 已登录用户同步到 profiles.language，失败不打扰（本地已生效）
      void persistLanguage(next).catch(() => undefined);

      // 4. 触发服务端组件重新渲染，让服务端渲染的文案也立刻跟随
      startTransition(() => {
        router.refresh();
      });
    },
    [router],
  );

  // 首次进入时，如果没有 Cookie 但本地缓存里有语言，则回退使用本地缓存
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    const hasCookie = document.cookie
      .split(";")
      .some((item) => item.trim().startsWith(`${LOCALE_COOKIE}=`));
    if (hasCookie) return;

    let cached: string | null = null;
    try {
      cached = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    } catch {
      cached = null;
    }
    if (isLocale(cached) && cached !== locale) {
      // 首次进入时用本地缓存兜底（服务端读不到 localStorage），只发生一次
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocale(cached);
    }
  }, [locale, setLocale]);

  const value = useMemo<I18nContextValue>(
    () => ({ locale, t: createTranslator(locale), setLocale, pending }),
    [locale, setLocale, pending],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used inside <I18nProvider>");
  }
  return context;
}
