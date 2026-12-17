import type { FrequencyType } from "@/types/database";

export const HABIT_NAME_MAX = 50;
export const CATEGORY_NAME_MAX = 30;

/** 严格的时间格式：00:00 ~ 23:59 */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** 统一存成 HH:mm:ss，交给 Postgres 的 time 类型 */
export function normalizeTime(value: string): string {
  return value.length === 5 ? `${value}:00` : value.slice(0, 8);
}

export function validateHabitName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "validation.habitNameRequired";
  if ([...trimmed].length > HABIT_NAME_MAX) return "validation.habitNameTooLong";
  return null;
}

export function validateCategoryName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "validation.categoryNameRequired";
  if ([...trimmed].length > CATEGORY_NAME_MAX) return "validation.categoryNameTooLong";
  return null;
}

export function validateTarget(frequencyType: FrequencyType, target: number): string | null {
  if (!Number.isInteger(target) || target < 1) return "validation.targetInvalid";
  // 每日型与非每日型都要求正整数；上限做保护，避免误输入
  if (target > 99) return "validation.targetInvalid";
  if (frequencyType !== "daily" && target > 31) return "validation.targetInvalid";
  return null;
}

/**
 * 非法日期检测（保存时提前告知，但允许保存）：
 * - 每月 31 号：小月不存在
 * - 每年 2 月 29 日：非闰年不存在
 */
export function hasInvalidDateRisk(repeat: {
  repeatType: FrequencyType;
  dayOfMonth?: number | null;
  month?: number | null;
  day?: number | null;
}): boolean {
  if (repeat.repeatType === "monthly" && repeat.dayOfMonth === 31) return true;
  if (repeat.repeatType === "yearly" && repeat.month === 2 && repeat.day === 29) return true;
  if (repeat.repeatType === "yearly" && repeat.day === 31 && repeat.month != null) {
    return [4, 6, 9, 11].includes(repeat.month);
  }
  return false;
}
