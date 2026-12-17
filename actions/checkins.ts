"use server";

import { revalidatePath } from "next/cache";

import { actionFailure, type ActionResult } from "@/lib/action-utils";
import { todayInTimeZone } from "@/lib/dates";
import { AppError, logError } from "@/lib/errors";
import { dailyTarget } from "@/lib/habits";
import { requireSession } from "@/lib/session-server";
import { getEffectiveTimeZone } from "@/lib/timezone-server";
import type { FrequencyType } from "@/types/database";

/**
 * 打卡相关的全部写操作。
 * 三个关键口径（与需求文档一致，其他任何地方都不许另算一套）：
 * 1. check_date 一律按用户所选时区换算成当地日期后再落库，禁止用 UTC 日期；
 * 2. 单日上限 = dailyTarget()：每日型为 N，其余频率为 1；
 * 3. occurrence_no 从 1 开始顺序递增，(user_id, habit_id, check_date, occurrence_no) 唯一索引兜底。
 */

type HabitBrief = { id: string; frequency_type: FrequencyType; frequency_target: number };

type SupabaseClient = Awaited<ReturnType<typeof requireSession>>["supabase"];

async function loadHabit(
  supabase: SupabaseClient,
  userId: string,
  habitId: string,
): Promise<HabitBrief> {
  const { data, error } = await supabase
    .from("habits")
    .select("id, frequency_type, frequency_target")
    .eq("id", habitId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError("NOT_FOUND");
  return data;
}

/**
 * 今天这个习惯的记录情况。
 * next 取「1..target 里最小的未占用序号」，而不是「条数 + 1」，
 * 这样即使历史上有过手工删除留下的空号，也不会写出超过上限的 occurrence_no。
 */
async function readTodayState(
  supabase: SupabaseClient,
  userId: string,
  habitId: string,
  today: string,
  target: number,
): Promise<{ count: number; next: number | null; lastId: string | null; lastOccurrence: number | null }> {
  const { data, error } = await supabase
    .from("check_ins")
    .select("id, occurrence_no")
    .eq("user_id", userId)
    .eq("habit_id", habitId)
    .eq("check_date", today)
    .order("occurrence_no", { ascending: true });
  if (error) throw error;

  const rows = data ?? [];
  const used = new Set(rows.map((row) => row.occurrence_no));

  let next: number | null = null;
  for (let i = 1; i <= target; i += 1) {
    if (!used.has(i)) {
      next = i;
      break;
    }
  }

  const last = rows.length > 0 ? rows[rows.length - 1] : null;

  return {
    count: rows.length,
    next,
    lastId: last?.id ?? null,
    lastOccurrence: last?.occurrence_no ?? null,
  };
}

export type CheckInState = {
  /** recorded = 写入成功；limit = 已达当日上限，未写入 */
  status: "recorded" | "limit";
  count: number;
  target: number;
};

/** 打卡（每日 N 次可一天打 N 次） */
export async function checkIn(habitId: string): Promise<ActionResult<CheckInState>> {
  try {
    const { supabase, userId } = await requireSession();
    const habit = await loadHabit(supabase, userId, habitId);
    const timeZone = await getEffectiveTimeZone();
    const today = todayInTimeZone(timeZone);
    const target = dailyTarget(habit);

    const state = await readTodayState(supabase, userId, habitId, today, target);
    if (state.next == null) {
      return { ok: true, data: { status: "limit", count: state.count, target } };
    }

    const { error } = await supabase.from("check_ins").insert({
      user_id: userId,
      habit_id: habitId,
      check_date: today,
      occurrence_no: state.next,
    });

    if (error) {
      // 并发点击或另一台设备先写入：唯一索引冲突不是错误，回读真实状态即可
      if ((error as { code?: string }).code === "23505") {
        const retry = await readTodayState(supabase, userId, habitId, today, target);
        return {
          ok: true,
          data: {
            status: retry.next == null ? "limit" : "recorded",
            count: retry.count,
            target,
          },
        };
      }
      throw error;
    }

    revalidatePath("/dashboard");
    revalidatePath("/categories");
    return { ok: true, data: { status: "recorded", count: state.count + 1, target } };
  } catch (error) {
    return actionFailure("checkIn", error);
  }
}

export type CancelState = {
  /** none = 今天本来就没有记录 */
  status: "cancelled" | "none";
  /** 取消后今天还差几次达到目标 */
  left: number;
  count: number;
};

/** 取消打卡：只删 occurrence_no 最大的那一条，保留前面的记录 */
export async function cancelCheckIn(habitId: string): Promise<ActionResult<CancelState>> {
  try {
    const { supabase, userId } = await requireSession();
    const habit = await loadHabit(supabase, userId, habitId);
    const timeZone = await getEffectiveTimeZone();
    const today = todayInTimeZone(timeZone);
    const target = dailyTarget(habit);

    const state = await readTodayState(supabase, userId, habitId, today, target);
    if (!state.lastId || state.lastOccurrence == null) {
      return { ok: true, data: { status: "none", left: target, count: 0 } };
    }

    const { error } = await supabase
      .from("check_ins")
      .delete()
      .eq("id", state.lastId)
      .eq("user_id", userId);
    if (error) throw error;

    const remaining = state.count - 1;

    revalidatePath("/dashboard");
    revalidatePath("/categories");
    return {
      ok: true,
      data: { status: "cancelled", left: Math.max(0, target - remaining), count: remaining },
    };
  } catch (error) {
    return actionFailure("cancelCheckIn", error);
  }
}

export type CompleteCategoryResult = {
  /** 本次真实写入的记录条数 */
  success: number;
  /** 已有记录、按幂等规则跳过的记录条数 */
  skipped: number;
  /** 写入失败的记录条数 */
  failed: number;
  /** 分类下没有任何习惯 */
  empty: boolean;
};

/**
 * 分类「一键完成」：给该分类下今天还没达标的习惯补齐记录。
 * - 幂等：已存在的序号不会重复写（upsert + ignoreDuplicates，唯一索引再兜一层）；
 * - 每日 N 次补到 N 次，周 / 月 / 年频率补 1 条；
 * - 部分失败时不做静默：返回 success / skipped / failed 三个条数，由界面给出重试入口。
 */
export async function completeCategory(
  categoryId: string,
): Promise<ActionResult<CompleteCategoryResult>> {
  try {
    const { supabase, userId } = await requireSession();
    const timeZone = await getEffectiveTimeZone();
    const today = todayInTimeZone(timeZone);

    // 前置校验 1：分类必须属于当前用户
    const { data: category, error: categoryError } = await supabase
      .from("categories")
      .select("id")
      .eq("id", categoryId)
      .eq("user_id", userId)
      .maybeSingle();
    if (categoryError) throw categoryError;
    if (!category) throw new AppError("NOT_FOUND");

    // 前置校验 2：分类下的习惯列表
    const { data: habits, error: habitsError } = await supabase
      .from("habits")
      .select("id, frequency_type, frequency_target")
      .eq("category_id", categoryId)
      .eq("user_id", userId);
    if (habitsError) throw habitsError;

    const habitRows = habits ?? [];
    if (habitRows.length === 0) {
      return { ok: true, data: { success: 0, skipped: 0, failed: 0, empty: true } };
    }

    // 一次性取今天的记录，避免 N 次查询
    const { data: todayRows, error: todayError } = await supabase
      .from("check_ins")
      .select("habit_id, occurrence_no")
      .eq("user_id", userId)
      .eq("check_date", today)
      .in(
        "habit_id",
        habitRows.map((habit) => habit.id),
      );
    if (todayError) throw todayError;

    const usedByHabit = new Map<string, Set<number>>();
    for (const row of todayRows ?? []) {
      const set = usedByHabit.get(row.habit_id) ?? new Set<number>();
      set.add(row.occurrence_no);
      usedByHabit.set(row.habit_id, set);
    }

    const rowsToInsert: {
      user_id: string;
      habit_id: string;
      check_date: string;
      occurrence_no: number;
    }[] = [];
    let skipped = 0;

    for (const habit of habitRows) {
      const target = dailyTarget(habit);
      const used = usedByHabit.get(habit.id) ?? new Set<number>();

      let missing = 0;
      for (let i = 1; i <= target; i += 1) {
        if (used.has(i)) continue;
        missing += 1;
        rowsToInsert.push({
          user_id: userId,
          habit_id: habit.id,
          check_date: today,
          occurrence_no: i,
        });
      }
      // 已有记录不再重复写，按「记录条数」计入跳过
      skipped += target - missing;
    }

    if (rowsToInsert.length === 0) {
      return { ok: true, data: { success: 0, skipped, failed: 0, empty: false } };
    }

    const { error: insertError } = await supabase.from("check_ins").upsert(rowsToInsert, {
      onConflict: "user_id,habit_id,check_date,occurrence_no",
      ignoreDuplicates: true,
    });

    if (insertError) {
      // 写失败时明确告知失败条数，界面给「重试」入口；原始错误只进控制台
      logError("completeCategory.insert", insertError);
      return {
        ok: true,
        data: { success: 0, skipped, failed: rowsToInsert.length, empty: false },
      };
    }

    revalidatePath("/dashboard");
    revalidatePath("/categories");
    return {
      ok: true,
      data: { success: rowsToInsert.length, skipped, failed: 0, empty: false },
    };
  } catch (error) {
    return actionFailure("completeCategory", error);
  }
}
