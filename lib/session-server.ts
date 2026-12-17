import { isSupabaseConfigured } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

/** 取「已登录的 Supabase 客户端 + 用户 id」；未配置 / 未登录分别抛稳定错误码 */
export async function requireSession() {
  if (!isSupabaseConfigured) throw new AppError("CONFIG_MISSING");
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new AppError("SESSION_EXPIRED");
  return { supabase, userId: data.user.id, email: data.user.email ?? "" };
}
