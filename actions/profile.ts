"use server";

import { revalidatePath } from "next/cache";

import { actionFailure, type ActionResult } from "@/lib/action-utils";
import { isValidTimeZone } from "@/lib/dates";
import { isSupabaseConfigured } from "@/lib/env";
import { AppError, logError } from "@/lib/errors";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { requireSession } from "@/lib/session-server";
import { createClient } from "@/lib/supabase/server";

export type SimpleResult = { ok: boolean };

/**
 * 把界面语言写入 profiles.language。
 * 失败不抛错：语言已写入 Cookie / localStorage，本地立即生效；
 * 数据库同步只是为了跨设备一致，不应打扰用户。
 */
export async function persistLanguage(locale: Locale): Promise<SimpleResult> {
  if (!isLocale(locale) || !isSupabaseConfigured) return { ok: false };

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return { ok: false };

    const { error } = await supabase
      .from("profiles")
      .update({ language: locale })
      .eq("id", data.user.id);

    if (error) {
      logError("persistLanguage", error);
      return { ok: false };
    }
    return { ok: true };
  } catch (error) {
    logError("persistLanguage", error);
    return { ok: false };
  }
}

/**
 * 保存用户时区。
 * timezone = null 表示「跟随浏览器时区」（浏览器时区由 tz Cookie 传给服务端）。
 * 只影响此后的写入、「今天」的判定与提醒时刻，不回改任何历史 check_date。
 */
export async function updateTimezone(
  timezone: string | null,
): Promise<ActionResult<{ timezone: string | null }>> {
  try {
    if (timezone !== null && !isValidTimeZone(timezone)) throw new AppError("GENERIC");

    const { supabase, userId } = await requireSession();
    const { error } = await supabase
      .from("profiles")
      .update({ timezone })
      .eq("id", userId);
    if (error) throw error;

    revalidatePath("/dashboard");
    revalidatePath("/categories");
    revalidatePath("/settings");
    return { ok: true, data: { timezone } };
  } catch (error) {
    return actionFailure("updateTimezone", error);
  }
}

/** 记录新手引导结果：done = 走完引导；skipped = 永久不再自动弹出 */
export async function setOnboardingState(
  state: "done" | "skipped",
): Promise<ActionResult<{ state: "done" | "skipped" }>> {
  try {
    const { supabase, userId } = await requireSession();
    const { error } = await supabase
      .from("profiles")
      .update(
        state === "done"
          ? { onboarding_done: true, onboarding_skipped: false }
          : { onboarding_skipped: true },
      )
      .eq("id", userId);
    if (error) throw error;

    return { ok: true, data: { state } };
  } catch (error) {
    return actionFailure("setOnboardingState", error);
  }
}
