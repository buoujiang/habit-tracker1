import { cookies } from "next/headers";

import { FALLBACK_TIME_ZONE, TZ_COOKIE, isValidTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

/** 浏览器时区通过这个 Cookie 传给服务端（Server Action 读不到浏览器时区，必须显式传递） */
export { TZ_COOKIE };

/**
 * 解析当前生效时区，三处（打卡写入 / 连续天数 / 提醒判定）必须共用这一个来源：
 *   profiles.timezone（用户手动选择） → Cookie 里的浏览器时区 → Asia/Shanghai 兜底
 */
export async function getEffectiveTimeZone(): Promise<string> {
  let profileTimeZone: string | null = null;

  if (isSupabaseConfigured) {
    try {
      const supabase = await createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("timezone")
          .eq("id", userData.user.id)
          .maybeSingle();
        profileTimeZone = profile?.timezone ?? null;
      }
    } catch {
      // 忽略：继续用 Cookie / 兜底时区
    }
  }

  return resolveTimeZone(profileTimeZone);
}

/**
 * 已知 profiles.timezone 时的时区解析，避免重复查询 profile。
 * 顺序：用户手动选择 → Cookie 里的浏览器时区 → Asia/Shanghai 兜底。
 */
export async function resolveTimeZone(profileTimeZone: string | null | undefined): Promise<string> {
  if (profileTimeZone && isValidTimeZone(profileTimeZone)) return profileTimeZone;

  const cookieStore = await cookies();
  const fromCookie = cookieStore.get(TZ_COOKIE)?.value;
  if (fromCookie && isValidTimeZone(fromCookie)) return fromCookie;

  return FALLBACK_TIME_ZONE;
}
