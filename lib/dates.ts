/**
 * 纯日期工具（与 UTC / 服务器时区无关）。
 * 关键约定：项目内所有「日期」都是 YYYY-MM-DD 字符串，代表用户时区下的当地日期，
 * 需要加减天数时一律用 Date.UTC 做算术，绝不能用 new Date('YYYY-MM-DD') 再取本地时间，
 * 否则跨时区/夏令时会出现「打卡打到前一天」这类问题。
 */

export type DateString = string; // YYYY-MM-DD

export const FALLBACK_TIME_ZONE = "Asia/Shanghai";
export const PRIORITY_TIME_ZONES = ["Asia/Shanghai", "Asia/Tokyo"] as const;

/**
 * 浏览器时区通过这个 Cookie 传给服务端。
 * Server Action / Server Component 读不到浏览器时区，必须由客户端显式写入。
 * 放在 dates.ts 是因为客户端组件也要用（timezone-server.ts 依赖 next/headers，不能进客户端）。
 */
export const TZ_COOKIE = "tz";

/** 校验 IANA 时区是否合法 */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * 取「某时刻在指定时区下的当地日期」。
 * en-CA 的日期格式正好是 YYYY-MM-DD，避免手工拼接与偏移计算误差。
 */
export function todayInTimeZone(timeZone: string, at: Date = new Date()): DateString {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

/** 取「某时刻在指定时区下的当地时刻」HH:mm */
export function timeInTimeZone(timeZone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(at);
}

export function isDateString(value: unknown): value is DateString {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function toUtcDate(date: DateString): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function fromUtcDate(date: Date): DateString {
  return date.toISOString().slice(0, 10);
}

/** 日期加减天数（跨月、跨年、闰年自动正确） */
export function addDays(date: DateString, delta: number): DateString {
  const base = toUtcDate(date);
  base.setUTCDate(base.getUTCDate() + delta);
  return fromUtcDate(base);
}

/** 星期几：1=周一 … 7=周日 */
export function weekdayIndex(date: DateString): number {
  const dow = toUtcDate(date).getUTCDay(); // 0=周日
  return dow === 0 ? 7 : dow;
}

/** 本月天数（闰年 2 月为 29） */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 该日期对应的月份总天数 */
export function daysInMonthOf(date: DateString): number {
  const [year, month] = date.split("-").map(Number);
  return daysInMonth(year, month);
}

export type PeriodRange = { start: DateString; end: DateString };

/** 计算某个习惯在给定日期所属周期的起止日期（周从周一开始） */
export function periodRange(
  frequency: "daily" | "weekly" | "monthly" | "yearly",
  today: DateString,
): PeriodRange {
  if (frequency === "weekly") {
    const start = addDays(today, -(weekdayIndex(today) - 1));
    return { start, end: addDays(start, 6) };
  }
  if (frequency === "monthly") {
    const [year, month] = today.split("-").map(Number);
    const first = `${year}-${String(month).padStart(2, "0")}-01`;
    return { start: first, end: addDays(first, daysInMonth(year, month) - 1) };
  }
  if (frequency === "yearly") {
    const year = today.slice(0, 4);
    return { start: `${year}-01-01`, end: `${year}-12-31` };
  }
  return { start: today, end: today };
}

/** 生成 [from, to] 之间的所有日期（升序），用于连续天数回溯 */
export function eachDay(from: DateString, to: DateString): DateString[] {
  const result: DateString[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 3660) {
    result.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return result;
}

/** 展示用：把 YYYY-MM-DD 转成当前语言下的短日期（只用日期字段，不受时区影响） */
export function formatDateLabel(date: DateString, locale: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : locale === "ja" ? "ja-JP" : "en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** 展示用：HH:mm:ss → HH:mm */
export function formatTimeLabel(time: string): string {
  return time.slice(0, 5);
}
