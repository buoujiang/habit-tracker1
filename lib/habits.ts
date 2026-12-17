import { addDays, eachDay, periodRange, type DateString } from "@/lib/dates";
import type { CheckInRow, FrequencyType, HabitRow } from "@/types/database";

type HabitLike = Pick<HabitRow, "id" | "frequency_type" | "frequency_target">;
type CheckInLike = Pick<CheckInRow, "habit_id" | "check_date" | "occurrence_no">;

/**
 * 单日目标条数：每日型 = N，其余频率 = 1（周 / 月 / 年频率同一天只记 1 次）。
 * 全项目（打卡上限、达标判定、一键完成、连续天数、看板）都以这个函数为唯一口径。
 */
export function dailyTarget(habit: Pick<HabitRow, "frequency_type" | "frequency_target">): number {
  return habit.frequency_type === "daily" ? Math.max(1, habit.frequency_target) : 1;
}

/** habit_id → (日期 → 当天条数) */
export function groupCounts(checkIns: CheckInLike[]): Map<string, Map<DateString, number>> {
  const result = new Map<string, Map<DateString, number>>();
  for (const item of checkIns) {
    if (!result.has(item.habit_id)) result.set(item.habit_id, new Map());
    const perDate = result.get(item.habit_id)!;
    perDate.set(item.check_date, (perDate.get(item.check_date) ?? 0) + 1);
  }
  return result;
}

/** 某习惯在某天的条数是否达到目标（达标日） */
export function isCompleteOn(
  habit: Pick<HabitRow, "frequency_type" | "frequency_target">,
  count: number,
): boolean {
  return count >= dailyTarget(habit);
}

/** 某习惯的所有「达标日」集合 */
export function habitCompleteDays(habit: HabitLike, perDate: Map<DateString, number>): Set<DateString> {
  const target = dailyTarget(habit);
  const days = new Set<DateString>();
  perDate.forEach((count, date) => {
    if (count >= target) days.add(date);
  });
  return days;
}

/**
 * 总览「达标日」：当天至少有一个习惯达标即算达标日。
 * 注意与单习惯口径分开统计，避免把「打了卡但没达标」的日子算进连续天数。
 */
export function overallCompleteDays(
  habits: HabitLike[],
  counts: Map<string, Map<DateString, number>>,
): Set<DateString> {
  const days = new Set<DateString>();
  for (const habit of habits) {
    const perDate = counts.get(habit.id);
    if (!perDate) continue;
    const target = dailyTarget(habit);
    perDate.forEach((count, date) => {
      if (count >= target) days.add(date);
    });
  }
  return days;
}

/**
 * 连续天数。
 * 当前连续：从今天往前数；今天还没达标时允许从昨天开始算（今天没打不算断连）；
 * 昨天、今天都没达标则归零。
 * 历史最长：在全部达标日里找最长连续段。
 */
export function calculateStreak(
  completeDays: Set<DateString>,
  today: DateString,
): { current: number; longest: number } {
  let current = 0;
  let cursor = completeDays.has(today) ? today : addDays(today, -1);
  while (completeDays.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let previous: DateString | null = null;
  const sorted = [...completeDays].sort();
  for (const day of sorted) {
    if (previous && addDays(previous, 1) === day) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    previous = day;
  }

  return { current, longest };
}

export type PeriodProgress = {
  /** 周期内已达标的次数（周 / 月 / 年频率按「达标日」计，每日频率按条数也是达标日） */
  done: number;
  /** 周期目标次数 */
  target: number;
  range: { start: DateString; end: DateString };
  ratio: number;
};

/**
 * 周期进度（每周 / 每月 / 每年 N 次）。
 * 只用于看板展示，不参与连续天数计算。
 */
export function periodProgress(
  habit: Pick<HabitRow, "frequency_type" | "frequency_target">,
  perDate: Map<DateString, number>,
  today: DateString,
): PeriodProgress {
  const frequency: FrequencyType = habit.frequency_type;
  const range = periodRange(frequency, today);
  const target = Math.max(1, habit.frequency_target);

  let done = 0;
  perDate.forEach((count, date) => {
    if (date >= range.start && date <= range.end && isCompleteOn(habit, count)) {
      done += 1;
    }
  });

  return {
    done,
    target,
    range,
    ratio: target > 0 ? Math.min(1, done / target) : 0,
  };
}

/** 最近 n 天（含今天）的连续日期，用于日历点阵展示 */
export function lastDays(today: DateString, n: number): DateString[] {
  return eachDay(addDays(today, -(n - 1)), today);
}

/** 今日总进度：所有习惯的「已完成条数 / 目标条数」 */
export function todayOverview(
  habits: HabitLike[],
  counts: Map<string, Map<DateString, number>>,
  today: DateString,
): { done: number; target: number; ratio: number } {
  let done = 0;
  let target = 0;
  for (const habit of habits) {
    const perDate = counts.get(habit.id);
    const count = perDate?.get(today) ?? 0;
    const need = dailyTarget(habit);
    target += need;
    done += Math.min(count, need);
  }
  return { done, target, ratio: target > 0 ? done / target : 0 };
}
