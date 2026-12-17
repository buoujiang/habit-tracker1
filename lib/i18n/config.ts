/** 多语言基础配置：语言集合、Cookie / localStorage 键名、语言探测规则 */

export const locales = ["zh", "ja", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "zh";

/** 记住用户所选语言的 Cookie（服务端渲染时优先读取） */
export const LOCALE_COOKIE = "locale";

/** 本地缓存兜底键名 */
export const LOCALE_STORAGE_KEY = "habitflow.locale";

/** 语言展示名（用各自母语书写，避免出现看不懂的选项） */
export const localeLabels: Record<Locale, { native: string; htmlLang: string }> = {
  zh: { native: "简体中文", htmlLang: "zh-CN" },
  ja: { native: "日本語", htmlLang: "ja-JP" },
  en: { native: "English", htmlLang: "en" },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/**
 * 按浏览器语言偏好推断界面语言。
 * 规则：zh* → zh，ja* → ja，en* → en，其余一律回退简体中文。
 */
export function pickLocaleFromAcceptLanguage(header: string | null): Locale {
  if (!header) return defaultLocale;
  const tags = header
    .split(",")
    .map((part) => part.split(";")[0]?.trim().toLowerCase() ?? "")
    .filter(Boolean);

  for (const tag of tags) {
    if (tag.startsWith("zh")) return "zh";
    if (tag.startsWith("ja")) return "ja";
    if (tag.startsWith("en")) return "en";
  }
  return defaultLocale;
}
