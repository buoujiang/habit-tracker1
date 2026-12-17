"use server";

import { revalidatePath } from "next/cache";

import { actionFailure, validationFailure, type ActionResult } from "@/lib/action-utils";
import { isSupabaseConfigured } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { validateCategoryName } from "@/lib/validation/habit";

/** 统一的登录态校验：未配置或未登录都抛稳定错误码，由 actionFailure 转成通俗文案 */
async function requireSession() {
  if (!isSupabaseConfigured) throw new AppError("CONFIG_MISSING");
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new AppError("SESSION_EXPIRED");
  return { supabase, userId: data.user.id };
}

export type CategoryInput = {
  id?: string;
  name: string;
  color: string;
  icon: string | null;
};

/** 新增 / 编辑分类 */
export async function saveCategory(input: CategoryInput): Promise<ActionResult<{ id: string }>> {
  const nameError = validateCategoryName(input.name);
  if (nameError) return validationFailure(nameError);

  try {
    const { supabase, userId } = await requireSession();
    const name = input.name.trim();

    if (input.id) {
      const { data: existing } = await supabase
        .from("categories")
        .select("is_default, name")
        .eq("id", input.id)
        .eq("user_id", userId)
        .maybeSingle();
      if (!existing) throw new AppError("NOT_FOUND");

      const { error } = await supabase
        .from("categories")
        .update({
          name,
          color: input.color,
          icon: input.icon,
          // 用户手动改名后就不再按「默认分类」渲染 i18n 名称
          is_default: existing.name === name ? existing.is_default : false,
        })
        .eq("id", input.id)
        .eq("user_id", userId);
      if (error) throw error;

      revalidatePath("/categories");
      revalidatePath("/dashboard");
      return { ok: true, data: { id: input.id } };
    }

    const { data: lastRow } = await supabase
      .from("categories")
      .select("sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data, error } = await supabase
      .from("categories")
      .insert({
        user_id: userId,
        name,
        color: input.color,
        icon: input.icon,
        sort_order: (lastRow?.sort_order ?? -1) + 1,
      })
      .select("id")
      .single();
    if (error) throw error;

    revalidatePath("/categories");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return actionFailure("saveCategory", error);
  }
}

/** 删除分类前查询级联影响：习惯数 + 打卡记录数（用于二次确认文案） */
export async function getCategoryDeletionImpact(
  categoryId: string,
): Promise<ActionResult<{ habitCount: number; checkInCount: number }>> {
  try {
    const { supabase, userId } = await requireSession();

    const { data: habits, error: habitsError } = await supabase
      .from("habits")
      .select("id")
      .eq("category_id", categoryId)
      .eq("user_id", userId);
    if (habitsError) throw habitsError;

    const habitIds = (habits ?? []).map((item) => item.id);
    let checkInCount = 0;
    if (habitIds.length > 0) {
      const { count, error: countError } = await supabase
        .from("check_ins")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .in("habit_id", habitIds);
      if (countError) throw countError;
      checkInCount = count ?? 0;
    }

    return { ok: true, data: { habitCount: habitIds.length, checkInCount } };
  } catch (error) {
    return actionFailure("getCategoryDeletionImpact", error);
  }
}

/** 删除分类（级联删除其下习惯、打卡记录、提醒规则） */
export async function deleteCategory(categoryId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const { supabase, userId } = await requireSession();
    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", categoryId)
      .eq("user_id", userId);
    if (error) throw error;

    revalidatePath("/categories");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: categoryId } };
  } catch (error) {
    return actionFailure("deleteCategory", error);
  }
}

/** 排序：上移 / 下移（与相邻分类交换 sort_order） */
export async function moveCategory(
  categoryId: string,
  direction: "up" | "down",
): Promise<ActionResult<null>> {
  try {
    const { supabase, userId } = await requireSession();
    const { data: list, error } = await supabase
      .from("categories")
      .select("id, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw error;

    const rows = list ?? [];
    const index = rows.findIndex((item) => item.id === categoryId);
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= rows.length) {
      return { ok: true, data: null };
    }

    const current = rows[index];
    const neighbor = rows[targetIndex];

    const updates = [
      supabase
        .from("categories")
        .update({ sort_order: neighbor.sort_order })
        .eq("id", current.id)
        .eq("user_id", userId),
      supabase
        .from("categories")
        .update({ sort_order: current.sort_order })
        .eq("id", neighbor.id)
        .eq("user_id", userId),
    ];
    const results = await Promise.all(updates);
    const failed = results.find((item) => item.error);
    if (failed?.error) throw failed.error;

    revalidatePath("/categories");
    revalidatePath("/dashboard");
    return { ok: true, data: null };
  } catch (error) {
    return actionFailure("moveCategory", error);
  }
}
