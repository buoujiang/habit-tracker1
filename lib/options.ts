/**
 * 界面可选项集中配置（颜色 / 图标）。
 * 颜色取自 globals.css 里的马卡龙色板，只用于分类标签、图标、进度环等小面积点缀，
 * 不作为大面积背景色，保证主界面仍是科技感中性色调。
 */

export const MACARON_COLORS = [
  { value: "#a8e6cf", key: "mint" },
  { value: "#ffd6b0", key: "peach" },
  { value: "#ffb3c1", key: "pink" },
  { value: "#cbb8ff", key: "lilac" },
  { value: "#a8d8ea", key: "sky" },
  { value: "#ffe08a", key: "lemon" },
  { value: "#ffb4a2", key: "coral" },
  { value: "#d9b8ff", key: "grape" },
] as const;

export const DEFAULT_CATEGORY_COLOR = MACARON_COLORS[0].value;
export const DEFAULT_HABIT_COLOR = MACARON_COLORS[3].value;

/** 分类图标（emoji，避免引入图标库；仅作点缀） */
export const CATEGORY_ICONS = [
  "🗂️",
  "💪",
  "📚",
  "💼",
  "🌱",
  "🎯",
  "🧘",
  "🎨",
  "🍀",
  "🏠",
] as const;

/** 习惯图标（emoji） */
export const HABIT_ICONS = [
  "💊",
  "💧",
  "📖",
  "🏃",
  "🧘",
  "🥗",
  "😴",
  "✍️",
  "🎸",
  "🧹",
  "💻",
  "☀️",
] as const;

/** 颜色合法性校验：不在预设色板里的一律回落到默认色，避免脏数据把界面染花 */
export function normalizeColor(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const hit = MACARON_COLORS.find((item) => item.value.toLowerCase() === value.toLowerCase());
  return hit ? hit.value : fallback;
}
