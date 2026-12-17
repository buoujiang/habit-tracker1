"use server";

import { revalidatePath } from "next/cache";

import { actionFailure, validationFailure, type ActionResult } from "@/lib/action-utils";
import { todayInTimeZone } from "@/lib/dates";
import { AppError } from "@/lib/errors";
import { dailyTarget } from "@/lib/habits";
import { requireSession } from "@/lib/session-server";
import { getEffectiveTimeZone } from "@/lib/timezone-server";
import {
  hasInvalidDateRisk,
  isValidTime,
  normalizeTime,
  validateHabitName,
  validateTarget,
} from "@/lib/validation/habit";
import type { FrequencyType } from "@/types/database";

export type ReminderInput = {
  time: string;
  /** 每日 N 次的习惯：对应第几次打卡；其余频率为 null */
  occurrenceNo: number | null;
  repeatType: FrequencyType;
  weekdays?: number[] | null;
  dayOfMonth?: number | null;
  month?: number | null;
  day?: number | null;
};

export type HabitInput = {
  id?: string;
  name: string;
  categoryId: string;
  frequencyType: FrequencyType;
  frequencyTarget: number;
  icon: string | null;
  color: string | null;
  remindersEnabled: boolean;
  reminders: ReminderInput[];
};

export type SaveHabitResult = {
  id: string;
  /** 改成更小的每日次数后，今天已超出新上限的信息（不回改历史，只提示） */
  overLimit: { extra: number; target: number } | null;
  /** 提醒里出现了「某些月份不存在的日期」，保存了但要告知用户 */
  invalidDateRisk: boolean;
};

const FREQUENCY_TYPES: FrequencyType[] = ["daily", "weekly", "monthly", "yearly"];

function normalizeReminder(input: ReminderInput, habitFrequency: FrequencyType) {
  const repeatType = FREQUENCY_TYPES.includes(input.repeatType) ? input.repeatType : habitFrequency;

  return {
    remind_time: normalizeTime(input.time),
    occurrence_no:
      habitFrequency === "daily" && input.occurrenceNo != null ? Math.trunc(input.occurrenceNo) : null,
    repeat_type: repeatType,
    repeat_weekdays: repeatType === "weekly" ? (input.weekdays ?? []).map(Math.trunc) : null,
    repeat_day_of_month: repeatType === "monthly" ? Math.trunc(input.dayOfMonth ?? 1) : null,
    repeat_month: repeatType === "yearly" ? Math.trunc(input.month ?? 1) : null,
    repeat_day: repeatType === "yearly" ? Math.trunc(input.day ?? 1) : null,
    is_enabled: true,
  };
}

/**
 * 保存习惯（新增 / 编辑）+ 提醒规则整体重配。
 * 校验顺序：名称 → 目标次数 → 分类归属 → 提醒（次数 / 时刻 / 周期形状）→ 写库。
 */
export async function saveHabit(input: HabitInput): Promise<ActionResult<SaveHabitResult>> {
  const nameError = validateHabitName(input.name);
  if (nameError) return validationFailure(nameError);

  const targetError = validateTarget(input.frequencyType, input.frequencyTarget);
  if (targetError) return validationFailure(targetError);

  if (!FREQUENCY_TYPES.includes(input.frequencyType)) {
    return validationFailure("validation.targetInvalid");
  }

  // 提醒前置校验：全部在写库前完成，避免写一半失败
  let invalidDateRisk = false;
  if (input.remindersEnabled) {
    if (input.reminders.length === 0) return validationFailure("validation.reminderTimesMissing");

    if (input.frequencyType === "daily") {
      if (input.reminders.length > input.frequencyTarget) {
        return validationFailure("validation.reminderCountExceed");
      }
      const occurrences = new Set<number>();
      for (const reminder of input.reminders) {
        if (!isValidTime(reminder.time)) return validationFailure("validation.reminderTimeInvalid");
        if (reminder.occurrenceNo == null) return validationFailure("validation.reminderTimesMissing");
        if (reminder.occurrenceNo < 1 || reminder.occurrenceNo > input.frequencyTarget) {
          return validationFailure("validation.reminderCountExceed");
        }
        if (occurrences.has(reminder.occurrenceNo)) {
          return validationFailure("validation.reminderTimesMissing");
        }
        occurrences.add(reminder.occurrenceNo);
      }
    } else {
      for (const reminder of input.reminders) {
        if (!isValidTime(reminder.time)) return validationFailure("validation.reminderTimeInvalid");
        if (reminder.repeatType === "weekly" && (reminder.weekdays ?? []).length === 0) {
          return validationFailure("validation.weekdayRequired");
        }
        if (reminder.repeatType === "monthly" && !reminder.dayOfMonth) {
          return validationFailure("validation.dayOfMonthRequired");
        }
        if (reminder.repeatType === "yearly" && (!reminder.month || !reminder.day)) {
          return validationFailure("validation.dateRequired");
        }
        if (
          hasInvalidDateRisk({
            repeatType: reminder.repeatType,
            dayOfMonth: reminder.dayOfMonth,
            month: reminder.month,
            day: reminder.day,
          })
        ) {
          invalidDateRisk = true;
        }
      }
    }
  }

  try {
    const { supabase, userId } = await requireSession();
    const name = input.name.trim();

    // 分类必须属于当前用户
    const { data: category } = await supabase
      .from("categories")
      .select("id")
      .eq("id", input.categoryId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!category) throw new AppError("NOT_FOUND");

    // 同用户同分类不重名（大小写、首尾空格不敏感）
    const { data: siblings, error: siblingsError } = await supabase
      .from("habits")
      .select("id, name")
      .eq("user_id", userId)
      .eq("category_id", input.categoryId);
    if (siblingsError) throw siblingsError;
    const duplicated = (siblings ?? []).some(
      (item) => item.id !== input.id && item.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (duplicated) return validationFailure("validation.habitNameDuplicate");

    let habitId = input.id;

    if (habitId) {
      const { error } = await supabase
        .from("habits")
        .update({
          name,
          category_id: input.categoryId,
          frequency_type: input.frequencyType,
          frequency_target: input.frequencyTarget,
          icon: input.icon,
          color: input.color,
        })
        .eq("id", habitId)
        .eq("user_id", userId);
      if (error) throw error;
    } else {
      const { data, error } = await supabase
        .from("habits")
        .insert({
          user_id: userId,
          category_id: input.categoryId,
          name,
          frequency_type: input.frequencyType,
          frequency_target: input.frequencyTarget,
          icon: input.icon,
          color: input.color,
        })
        .select("id")
        .single();
      if (error) throw error;
      habitId = data.id;
    }

    // 提醒规则整体重配：先删后插，保证「关闭提醒」时不会残留旧规则
    const { error: deleteError } = await supabase
      .from("habit_reminders")
      .delete()
      .eq("habit_id", habitId)
      .eq("user_id", userId);
    if (deleteError) throw deleteError;

    if (input.remindersEnabled && input.reminders.length > 0) {
      const rows = input.reminders.map((reminder) => ({
        user_id: userId,
        habit_id: habitId!,
        ...normalizeReminder(reminder, input.frequencyType),
      }));
      const { error: insertError } = await supabase.from("habit_reminders").insert(rows);
      if (insertError) {
        // 回滚：新建的习惯直接删掉，避免留下「没有提醒的半成品」
        if (!input.id) {
          await supabase.from("habits").delete().eq("id", habitId).eq("user_id", userId);
        }
        throw insertError;
      }
    }

    // 改成更小的每日次数时：不回改历史，只把「今天已超上限」告诉用户
    let overLimit: SaveHabitResult["overLimit"] = null;
    if (input.frequencyType === "daily") {
      const timeZone = await getEffectiveTimeZone();
      const today = todayInTimeZone(timeZone);
      const { count } = await supabase
        .from("check_ins")
        .select("id", { count: "exact", head: true })
        .eq("habit_id", habitId)
        .eq("user_id", userId)
        .eq("check_date", today);
      const target = dailyTarget({
        frequency_type: input.frequencyType,
        frequency_target: input.frequencyTarget,
      });
      if ((count ?? 0) > target) {
        overLimit = { extra: (count ?? 0) - target, target };
      }
    }

    revalidatePath("/dashboard");
    revalidatePath("/categories");
    revalidatePath("/habits");

    return { ok: true, data: { id: habitId, overLimit, invalidDateRisk } };
  } catch (error) {
    return actionFailure("saveHabit", error);
  }
}

/** 删除习惯前查询影响条数（打卡记录） */
export async function getHabitDeletionImpact(
  habitId: string,
): Promise<ActionResult<{ checkInCount: number; reminderCount: number }>> {
  try {
    const { supabase, userId } = await requireSession();

    const [{ count: checkInCount }, { count: reminderCount }] = await Promise.all([
      supabase
        .from("check_ins")
        .select("id", { count: "exact", head: true })
        .eq("habit_id", habitId)
        .eq("user_id", userId),
      supabase
        .from("habit_reminders")
        .select("id", { count: "exact", head: true })
        .eq("habit_id", habitId)
        .eq("user_id", userId),
    ]);

    return { ok: true, data: { checkInCount: checkInCount ?? 0, reminderCount: reminderCount ?? 0 } };
  } catch (error) {
    return actionFailure("getHabitDeletionImpact", error);
  }
}

/** 删除习惯（级联删除打卡记录与提醒规则） */
export async function deleteHabit(habitId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const { supabase, userId } = await requireSession();
    const { error } = await supabase
      .from("habits")
      .delete()
      .eq("id", habitId)
      .eq("user_id", userId);
    if (error) throw error;

    revalidatePath("/dashboard");
    revalidatePath("/categories");
    return { ok: true, data: { id: habitId } };
  } catch (error) {
    return actionFailure("deleteHabit", error);
  }
}
