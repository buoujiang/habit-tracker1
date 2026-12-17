import { cookies, headers } from "next/headers";

import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { LOCALE_COOKIE, isLocale, pickLocaleFromAcceptLanguage, type Locale } from "./config";
import { createTranslator, type TranslateFn } from "./translate";

/**
 * 服务端解析当前界面语言。
 * 优先级与需求一致：profiles.language（已登录且已设置）→ Cookie（本地缓存落盘）→ 浏览器语言 → 简体中文。
 *
 * 说明：Cookie 是「本机已选择的语言」，用户切换语言时写入，因此它比数据库更快也更准；
 * 首次在某台设备登录时会回落到 profiles.language。
 */
export async function resolveLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const fromCookie = cookieStore.get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;

  if (isSupabaseConfigured) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("language")
          .eq("id", data.user.id)
          .maybeSingle();
        if (profile && isLocale(profile.language)) return profile.language;
      }
    } catch {
      // Supabase 未配置或网络异常时继续走浏览器语言兜底，不阻断页面渲染
    }
  }

  const headerList = await headers();
  return pickLocaleFromAcceptLanguage(headerList.get("accept-language"));
}

/** 服务端组件用的翻译函数 */
export async function getTranslator(): Promise<TranslateFn> {
  return createTranslator(await resolveLocale());
}
