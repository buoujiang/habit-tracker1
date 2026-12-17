import { cache } from "react";
import { redirect } from "next/navigation";

import { todayInTimeZone, type DateString } from "@/lib/dates";
import { resolveErrorCode } from "@/lib/errors";
import {
  calculateStreak,
  dailyTarget,
  groupCounts,
  habitCompleteDays,
  overallCompleteDays,
  periodProgress,
  todayOverview,
} from "@/lib/habits";
import { requireSession } from "@/lib/session-server";
import { resolveTimeZone } from "@/lib/timezone-server";
import type {
  CategoryRow,
  CheckInRow,
  FrequencyType,
  HabitReminderRow,
  HabitRow,
} from "@/types/database";

/**
 * 服务端数据聚合层：一次把看板 / 分类 / 设置需要的全部数据取齐，
 * 页面只负责渲染，客户端组件只接收「纯 JSON」形状，避免把 Supabase 类型漏到 UI 层。
 */

export type ReminderView = {
  id: string;
  /** HH:mm（用户所选时区下的当地时刻） */
  time: string;
  /** 每日型：对应第几次打卡；其余频率为 null */
  occurrenceNo: number | null;
  repeatType: FrequencyType;
  weekdays: number[] | null;
  dayOfMonth: number | null;
  month: number | null;
  day: number | null;
};

export type HabitView = {
  id: string;
  name: string;
  categoryId: string;
  frequencyType: FrequencyType;
  frequencyTarget: number;
  icon: string | null;
  color: string | null;
  /** 今天已打卡条数 */
  todayCount: number;
  /** 单日目标条数：每日型 = N，其余 = 1 */
  dailyTarget: number;
  completedToday: boolean;
  streak: { current: number; longest: number };
  /** 周 / 月 / 年频率的周期进度；每日型为 null */
  period: { done: number; target: number } | null;
  reminders: ReminderView[];
};

export type CategoryView = {
  id: string;
  name: string;
  isDefault: boolean;
  color: string;
  icon: string | null;
  sortOrder: number;
  habitCount: number;
  checkInCount: number;
  completedHabits: number;
  habits: HabitView[];
};

/** 提醒调度器（浏览器端）需要的最小数据 */
export type SchedulerRule = {
  ruleId: string;
  habitId: string;
  habitName: string;
  habitTarget: number;
  time: string;
  occurrenceNo: number | null;
  repeatType: FrequencyType;
  weekdays: number[] | null;
  dayOfMonth: number | null;
  month: number | null;
  day: number | null;
  todayCount: number;
  completedToday: boolean;
  periodDone: number;
  periodTarget: number;
};

export type WorkspaceData = {
  timeZone: string;
  today: DateString;
  email: string;
  profile: {
    onboardingDone: boolean;
    onboardingSkipped: boolean;
    timezone: string | null;
  } | null;
  categories: CategoryView[];
  habits: HabitView[];
  schedulerRules: SchedulerRule[];
  stats: {
    totalCheckIns: number;
    currentStreak: number;
    longestStreak: number;
    todayDone: number;
    todayTarget: number;
    todayRatio: number;
  };
};

/** Supabase / PostgREST 单次最多返回 1000 行，这里显式分页，避免连续天数被悄悄截断 */
const PAGE_SIZE = 1000;
const MAX_PAGES = 50;

async function fetchAllCheckIns(
  supabase: Awaited<ReturnType<typeof requireSession>>["supabase"],
  userId: string,
): Promise<CheckInRow[]> {
  const rows: CheckInRow[] = [];

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * PAGE_SIZE;
    const { data, error } = await supabase
      .from("check_ins")
      .select("id, user_id, habit_id, check_date, occurrence_no, created_at")
      .eq("user_id", userId)
      // 排序必须稳定，否则分页会重复或漏行
      .order("check_date", { ascending: true })
      .order("occurrence_no", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;

    const chunk = data ?? [];
    rows.push(...chunk);
    if (chunk.length < PAGE_SIZE) break;
  }

  return rows;
}

function toReminderView(row: {
  id: string;
  remind_time: string;
  occurrence_no: number | null;
  repeat_type: FrequencyType;
  repeat_weekdays: number[] | null;
  repeat_day_of_month: number | null;
  repeat_month: number | null;
  repeat_day: number | null;
}): ReminderView {
  return {
    id: row.id,
    time: row.remind_time.slice(0, 5),
    occurrenceNo: row.occurrence_no,
    repeatType: row.repeat_type,
    weekdays: row.repeat_weekdays,
    dayOfMonth: row.repeat_day_of_month,
    month: row.repeat_month,
    day: row.repeat_day,
  };
}

/**
 * 加载当前登录用户的完整工作区数据；未登录 / 未配置会抛出稳定错误码。
 * 用 React cache 包一层：同一次请求里 layout 与 page 共用同一份结果，避免重复查询。
 */
export const loadWorkspace = cache(async (): Promise<WorkspaceData> => {
  const { supabase, userId, email } = await requireSession();

  const [profileRes, categoriesRes, habitsRes, remindersRes, checkIns] = await Promise.all([
    supabase
      .from("profiles")
      .select("onboarding_done, onboarding_skipped, timezone")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("categories")
      .select("id, name, color, icon, sort_order, is_default, created_at")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("habits")
      .select("id, name, category_id, frequency_type, frequency_target, icon, color")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("habit_reminders")
      .select(
        "id, habit_id, remind_time, occurrence_no, repeat_type, repeat_weekdays, repeat_day_of_month, repeat_month, repeat_day, is_enabled",
      )
      .eq("user_id", userId)
      .order("remind_time", { ascending: true }),
    fetchAllCheckIns(supabase, userId),
  ]);

  if (profileRes.error) throw profileRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  if (habitsRes.error) throw habitsRes.error;
  if (remindersRes.error) throw remindersRes.error;

  const profileRow = profileRes.data;
  const timeZone = await resolveTimeZone(profileRow?.timezone ?? null);
  const today = todayInTimeZone(timeZone);

  const categoryRows = (categoriesRes.data ?? []) as Pick<
    CategoryRow,
    "id" | "name" | "color" | "icon" | "sort_order" | "is_default"
  >[];
  const habitRows = (habitsRes.data ?? []) as Pick<
    HabitRow,
    "id" | "name" | "category_id" | "frequency_type" | "frequency_target" | "icon" | "color"
  >[];
  const reminderRows = (remindersRes.data ?? []) as Pick<
    HabitReminderRow,
    | "id"
    | "habit_id"
    | "remind_time"
    | "occurrence_no"
    | "repeat_type"
    | "repeat_weekdays"
    | "repeat_day_of_month"
    | "repeat_month"
    | "repeat_day"
    | "is_enabled"
  >[];

  const counts = groupCounts(checkIns);

  const remindersByHabit = new Map<string, ReminderView[]>();
  for (const row of reminderRows) {
    if (!row.is_enabled) continue;
    const list = remindersByHabit.get(row.habit_id) ?? [];
    list.push(toReminderView(row));
    remindersByHabit.set(row.habit_id, list);
  }

  const habitViews: HabitView[] = habitRows.map((habit) => {
    const perDate = counts.get(habit.id) ?? new Map<DateString, number>();
    const completedDays = habitCompleteDays(habit, perDate);
    const target = dailyTarget(habit);
    const todayCount = perDate.get(today) ?? 0;
    const progress =
      habit.frequency_type === "daily" ? null : periodProgress(habit, perDate, today);

    return {
      id: habit.id,
      name: habit.name,
      categoryId: habit.category_id,
      frequencyType: habit.frequency_type,
      frequencyTarget: habit.frequency_target,
      icon: habit.icon,
      color: habit.color,
      todayCount,
      dailyTarget: target,
      completedToday: todayCount >= target,
      streak: calculateStreak(completedDays, today),
      period: progress ? { done: progress.done, target: progress.target } : null,
      reminders: remindersByHabit.get(habit.id) ?? [],
    };
  });

  const habitViewById = new Map(habitViews.map((habit) => [habit.id, habit]));

  const categories: CategoryView[] = categoryRows.map((category) => {
    const habits = habitViews.filter((habit) => habit.categoryId === category.id);
    let checkInCount = 0;
    for (const habit of habits) {
      let sum = 0;
      counts.get(habit.id)?.forEach((value) => {
        sum += value;
      });
      checkInCount += sum;
    }

    return {
      id: category.id,
      name: category.name,
      isDefault: category.is_default,
      color: category.color,
      icon: category.icon,
      sortOrder: category.sort_order,
      habitCount: habits.length,
      checkInCount,
      completedHabits: habits.filter((habit) => habit.completedToday).length,
      habits,
    };
  });

  const schedulerRules: SchedulerRule[] = [];
  for (const row of reminderRows) {
    if (!row.is_enabled) continue;
    const habit = habitViewById.get(row.habit_id);
    if (!habit) continue;
    schedulerRules.push({
      ruleId: row.id,
      habitId: habit.id,
      habitName: habit.name,
      habitTarget: habit.dailyTarget,
      time: row.remind_time.slice(0, 5),
      occurrenceNo: row.occurrence_no,
      repeatType: row.repeat_type,
      weekdays: row.repeat_weekdays,
      dayOfMonth: row.repeat_day_of_month,
      month: row.repeat_month,
      day: row.repeat_day,
      todayCount: habit.todayCount,
      completedToday: habit.completedToday,
      periodDone: habit.period?.done ?? (habit.completedToday ? 1 : 0),
      periodTarget: habit.period?.target ?? habit.dailyTarget,
    });
  }

  const overview = todayOverview(habitRows, counts, today);
  const overall = calculateStreak(
    overallCompleteDays(habitRows, counts),
    today,
  );

  return {
    timeZone,
    today,
    email,
    profile: profileRow
      ? {
          onboardingDone: profileRow.onboarding_done,
          onboardingSkipped: profileRow.onboarding_skipped,
          timezone: profileRow.timezone,
        }
      : null,
    categories,
    habits: habitViews,
    schedulerRules,
    stats: {
      totalCheckIns: checkIns.length,
      currentStreak: overall.current,
      longestStreak: overall.longest,
      todayDone: overview.done,
      todayTarget: overview.target,
      todayRatio: overview.ratio,
    },
  };
});

/**
 * 页面专用入口：登录态过期或未配置 Supabase 时直接跳登录页，
 * 而不是让页面抛出异常落到错误边界（登录页会展示对应的通俗提示）。
 */
export async function loadWorkspaceOrRedirect(): Promise<WorkspaceData> {
  try {
    return await loadWorkspace();
  } catch (error) {
    const code = resolveErrorCode(error);
    if (code === "SESSION_EXPIRED") redirect("/login?reason=session_expired");
    if (code === "CONFIG_MISSING") redirect("/login");
    throw error;
  }
}
