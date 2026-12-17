import { todayInTimeZone, type DateString } from "@/lib/dates";
import { requireSession } from "@/lib/session-server";
import {
  buildStats,
  type StatsCheckInInput,
  type StatsHabitInput,
  type StatsPeriod,
  type StatsScope,
  type StatsSummary,
} from "@/lib/stats";
import type { FrequencyType, HabitRow } from "@/types/database";

/**
 * 统计模块的服务端取数层。
 * 只查询「当前登录用户 + 指定习惯（可选）+ 指定日期区间」的数据，全部走 RLS 管控的会话客户端
 * （绝不使用 service_role），聚合在服务端完成，不把整表 check_ins 丢给浏览器。
 */

const PAGE_SIZE = 1000;
const MAX_PAGES = 50;

type StatsSupabaseClient = Awaited<ReturnType<typeof requireSession>>["supabase"];

/** 按日期区间拉取打卡记录（只取聚合需要的两列），超过 PostgREST 单页上限时自动翻页 */
async function fetchCheckInsInRange(
  supabase: StatsSupabaseClient,
  userId: string,
  start: DateString,
  end: DateString,
  habitId: string | null,
): Promise<StatsCheckInInput[]> {
  const rows: StatsCheckInInput[] = [];

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * PAGE_SIZE;
    let query = supabase
      .from("check_ins")
      .select("habit_id, check_date")
      .eq("user_id", userId)
      .gte("check_date", start)
      .lte("check_date", end);
    if (habitId) query = query.eq("habit_id", habitId);

    const { data, error } = await query
      // 稳定排序，避免翻页时重复或漏行
      .order("check_date", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;

    const chunk = data ?? [];
    for (const row of chunk) rows.push({ habitId: row.habit_id, checkDate: row.check_date });
    if (chunk.length < PAGE_SIZE) break;
  }

  return rows;
}

/** 取统计需要的习惯字段（名称、频率目标、创建日期） */
async function fetchStatHabits(
  supabase: StatsSupabaseClient,
  userId: string,
  timeZone: string,
): Promise<StatsHabitInput[]> {
  const { data, error } = await supabase
    .from("habits")
    .select("id, name, frequency_type, frequency_target, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw error;

  const rows = (data ?? []) as Pick<
    HabitRow,
    "id" | "name" | "frequency_type" | "frequency_target" | "created_at"
  >[];

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    frequencyType: row.frequency_type as FrequencyType,
    frequencyTarget: row.frequency_target,
    createdDate: todayInTimeZone(timeZone, new Date(row.created_at)),
  }));
}

export type StatsResult = {
  summary: StatsSummary;
  /** 习惯下拉选择用的列表（也用于校验 URL 上的 habit 参数） */
  habitOptions: { id: string; name: string }[];
  scope: StatsScope;
};

/**
 * 汇总某个周期（周 / 月 / 年）的统计结果。
 * habitId 传 null 表示整体统计；传了不属于当前用户的 id 会自动回落到整体统计，
 * 不会因为伪造参数查到别人的数据（查询本身仍受 RLS 约束）。
 */
export async function loadStats(
  period: StatsPeriod,
  timeZone: string,
  today: DateString,
  habitId: string | null = null,
): Promise<StatsResult> {
  const { supabase, userId } = await requireSession();

  const allHabits = await fetchStatHabits(supabase, userId, timeZone);
  const selected = habitId ? allHabits.find((habit) => habit.id === habitId) : undefined;
  const scopedHabits = selected ? [selected] : allHabits;

  const checkIns = await fetchCheckInsInRange(
    supabase,
    userId,
    period.start,
    period.end,
    selected ? selected.id : null,
  );

  return {
    summary: buildStats({ period, today, habits: scopedHabits, checkIns }),
    habitOptions: allHabits.map((habit) => ({ id: habit.id, name: habit.name })),
    scope: { habitId: selected?.id ?? null, habitName: selected?.name ?? null },
  };
}
