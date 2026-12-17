import { defaultLocale, type Locale } from "./config";
import { dictionaries, type Messages } from "./dictionaries";

export type TranslateVars = Record<string, string | number>;

type TranslationParams = {
  locale: Locale;
  key: string;
  vars?: TranslateVars;
};

/** 按 "a.b.c" 形式取嵌套文案，取不到返回 undefined */
function readKey(messages: Messages, key: string): string | undefined {
  const segments = key.split(".");
  let current: unknown = messages as unknown;

  for (const segment of segments) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === "string" ? current : undefined;
}

/** 把 {name} 这类占位符替换成实际值 */
function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

/**
 * 翻译函数。
 * 回退顺序：当前语言 → 简体中文 → 键名本身（开发期便于发现缺键）。
 */
export function translate({ locale, key, vars }: TranslationParams): string {
  const primary = readKey(dictionaries[locale], key);
  if (primary !== undefined) return interpolate(primary, vars);

  if (locale !== defaultLocale) {
    const fallback = readKey(dictionaries[defaultLocale], key);
    if (fallback !== undefined) return interpolate(fallback, vars);
  }

  return key;
}

export type TranslateFn = (key: string, vars?: TranslateVars) => string;

/** 生成绑定到某个语言的 t 函数 */
export function createTranslator(locale: Locale): TranslateFn {
  return (key, vars) => translate({ locale, key, vars });
}
