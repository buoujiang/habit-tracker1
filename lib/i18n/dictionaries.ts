import en from "@/locales/en.json";
import ja from "@/locales/ja.json";
import zh from "@/locales/zh.json";

import type { Locale } from "./config";

/**
 * 三语字典集中加载。
 * 类型以 zh.json 为基准：若 ja / en 缺少任何一个键，TypeScript 会直接报错，
 * 从编译期保证「键名一一对应」。
 */
export type Messages = typeof zh;

export const dictionaries: Record<Locale, Messages> = {
  zh,
  ja,
  en,
};
