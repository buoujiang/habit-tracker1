import { addDays, daysInMonth, daysInMonthOf, eachDay, weekdayIndex, type DateString } from "@/lib/dates";
import type { FrequencyType } from "@/types/database";

/**
 * 统计模块的纯计算逻辑（不触碰数据库、不依赖 React）。
 * 约定：
 * - 所有日期都是用户时区下的 YYYY-MM-DD，直接按字符串比较 / 按 Date.UTC 做算术；
 * - 完成率一律走 safeRatio，分母为 0 时返回 0，杜绝 NaN / Infinity 冒到页面。
 */

export const STATS_TABS = ["week", "month", "year"] as const;
export type StatsTab = (typeof STATS_TABS)[number];

export function isStatsTab(value: unknown): value is StatsTab {
  return typeof value === "string" && (STATS_TABS as readonly string[]).includes(value);
}

/** 周期最多往前翻 60 个（周 / 月 / 年），避免非法参数把查询拉到很久以前 */
export const MAX_PERIOD_OFFSET = 60;

export type StatsPeriod = {
  tab: StatsTab;
  /** 0 = 本周 / 本月 / 今年，1 = 上周 / 上月 / 去年 */
  offset: number;
  start: DateString;
  end: DateString;
};

function diffDays(from: DateString, to: DateString): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const ms = Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd);
  return Math.round(ms / 86400000);
}

/** 把 URL 上的 tab / offset 归一化成合法周期 */
export function resolveStatsPeriod(tab: StatsTab, offsetInput: number, today: DateString): StatsPeriod {
  const safeOffset = Number.isFinite(offsetInput) ? Math.trunc(offsetInput) : 0;
  const offset = Math.min(MAX_PERIOD_OFFSET, Math.max(0, safeOffset));

  if (tab === "week") {
    const monday = addDays(today, -(weekdayIndex(today) - 1) - offset * 7);
    return { tab, offset, start: monday, end: addDays(monday, 6) };
  }

  if (tab === "month") {
    const [year, month] = today.split("-").map(Number);
    const index = year * 12 + (month - 1) - offset;
    const y = Math.floor(index / 12);
    const m = (index % 12) + 1;
    const first = `${y}-${String(m).padStart(2, "0")}-01`;
    return { tab, offset, start: first, end: addDays(first, daysInMonth(y, m) - 1) };
  }

  const year = Number(today.slice(0, 4)) - offset;
  return { tab, offset, start: `${year}-01-01`, end: `${year}-12-31` };
}

/** 从 URL 查询参数解析周期：tab 非法时回落到「周」，offset 非法时回落到 0 */
export function parseStatsParams(
  params: { tab?: string; offset?: string },
  today: DateString,
): StatsPeriod {
  const tab: StatsTab = isStatsTab(params.tab) ? params.tab : "week";
  const rawOffset = Number(params.offset);
  return resolveStatsPeriod(tab, rawOffset, today);
}

export type StatsHabitInput = {
  id: string;
  name: string;
  frequencyType: FrequencyType;
  frequencyTarget: number;
  /** 习惯创建日期（已按用户时区换算成当地日期），统计起点不会早于它 */
  createdDate: DateString;
};

export type StatsCheckInInput = {
  habitId: string;
  checkDate: DateString;
};

/**
 * 单个习惯在 [from, to] 内「应当打卡」的次数。
 * - 每日型：每日目标次数 × 天数；
 * - 周 / 月 / 年型：目标次数按周期天数折算（跨周期不足一个周期时按天比例四舍五入）。
 * 起点会夹到习惯创建日，创建之前的日子不计入分母。
 */
export function expectedCount(habit: StatsHabitInput, from: DateString, to: DateString): number {
  const start = habit.createdDate > from ? habit.createdDate : from;
  if (start > to) return 0;

  const days = diffDays(start, to) + 1;
  const target = Math.max(1, Math.floor(habit.frequencyTarget));

  if (habit.frequencyType === "daily") return target * days;

  const cycleDays =
    habit.frequencyType === "weekly"
      ? 7
      : habit.frequencyType === "monthly"
        ? daysInMonthOf(start)
        : 365;

  return Math.max(1, Math.round((target * days) / cycleDays));
}

export type StatsDayCell = {
  date: DateString;
  count: number;
  /** 0 = 没有打卡，1–4 = 由浅到深 */
  level: number;
  /** 今天之后的日期，界面上弱化展示 */
  isFuture: boolean;
};

export type StatsMonthCell = {
  month: number;
  total: number;
  expected: number;
  /** 0–1 */
  rate: number;
};

export type StatsHabitRow = {
  id: string;
  name: string;
  count: number;
  expected: number;
};

export type StatsSummary = {
  totalCheckIns: number;
  /** 周期内有打卡记录的习惯数 */
  checkedHabits: number;
  /** 参与统计的习惯总数 */
  habitCount: number;
  /** 周期内有打卡记录的天数（单习惯视角更有意义） */
  activeDays: number;
  expected: number;
  /** 0–1，已做上限裁剪 */
  rate: number;
  days: StatsDayCell[];
  months: StatsMonthCell[];
  habits: StatsHabitRow[];
};

/** 统计范围：整体（全部习惯）或某一个习惯 */
export type StatsScope = {
  /** null = 全部习惯 */
  habitId: string | null;
  habitName: string | null;
};

/** 安全比率：分母为 0 或非法值时返回 0，结果夹在 [0, 1] */
export function safeRatio(value: number, base: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(base) || base <= 0) return 0;
  return Math.min(1, Math.max(0, value / base));
}

function levelOf(count: number, max: number): number {
  if (count <= 0) return 0;
  if (max <= 1) return 4;
  const ratio = count / max;
  if (ratio >= 0.75) return 4;
  if (ratio >= 0.5) return 3;
  if (ratio >= 0.25) return 2;
  return 1;
}

/** 统计「截至今天」为止的应打卡次数：未来日期不计入分母 */
function clampEnd(end: DateString, today: DateString): DateString {
  return end > today ? today : end;
}

/**
 * 汇总一个周期的统计结果。
 * 输入是当前登录用户在该周期内的打卡记录与全部习惯，全部在服务端完成聚合。
 */
export function buildStats(input: {
  period: StatsPeriod;
  today: DateString;
  habits: StatsHabitInput[];
  checkIns: StatsCheckInInput[];
}): StatsSummary {
  const { period, today, habits, checkIns } = input;

  const countByDate = new Map<DateString, number>();
  const countByHabit = new Map<string, number>();
  for (const item of checkIns) {
    countByDate.set(item.checkDate, (countByDate.get(item.checkDate) ?? 0) + 1);
    countByHabit.set(item.habitId, (countByHabit.get(item.habitId) ?? 0) + 1);
  }

  const expectedEnd = clampEnd(period.end, today);
  const expected = habits.reduce(
    (sum, habit) => sum + expectedCount(habit, period.start, expectedEnd),
    0,
  );

  const dates = eachDay(period.start, period.end);
  const rawCounts = dates.map((date) => countByDate.get(date) ?? 0);
  const maxCount = rawCounts.reduce((max, current) => (current > max ? current : max), 0);
  const days: StatsDayCell[] = dates.map((date, index) => ({
    date,
    count: rawCounts[index],
    level: levelOf(rawCounts[index], maxCount),
    isFuture: date > today,
  }));

  const months: StatsMonthCell[] = [];
  if (period.tab === "year") {
    const year = Number(period.start.slice(0, 4));
    for (let month = 1; month <= 12; month += 1) {
      const first = `${year}-${String(month).padStart(2, "0")}-01`;
      const last = addDays(first, daysInMonth(year, month) - 1);
      let total = 0;
      for (const date of eachDay(first, last)) {
        total += countByDate.get(date) ?? 0;
      }
      const monthEnd = clampEnd(last, today);
      const monthExpected = habits.reduce(
        (sum, habit) => sum + expectedCount(habit, first, monthEnd),
        0,
      );
      months.push({
        month,
        total,
        expected: monthExpected,
        rate: safeRatio(total, monthExpected),
      });
    }
  }

  const habitRows: StatsHabitRow[] = habits
    .map((habit) => ({
      id: habit.id,
      name: habit.name,
      count: countByHabit.get(habit.id) ?? 0,
      expected: expectedCount(habit, period.start, expectedEnd),
    }))
    .sort((a, b) => (b.count === a.count ? a.name.localeCompare(b.name) : b.count - a.count));

  return {
    totalCheckIns: checkIns.length,
    checkedHabits: countByHabit.size,
    habitCount: habits.length,
    activeDays: countByDate.size,
    expected,
    rate: safeRatio(checkIns.length, expected),
    days,
    months,
    habits: habitRows,
  };
}
