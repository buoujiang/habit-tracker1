import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/env";
import { AppError } from "@/lib/errors";
import type { Database } from "@/types/database";

/**
 * 服务端 Supabase 客户端。
 * 每次请求都必须新建，禁止跨请求复用（否则会把 A 用户的会话带到 B 用户的请求里）。
 */
export async function createClient() {
  if (!isSupabaseConfigured) throw new AppError("CONFIG_MISSING");

  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Component 渲染期间无法写 Cookie；
          // 会话刷新由 proxy.ts 统一负责，这里忽略即可。
        }
      },
    },
  });
}

/**
 * 取当前登录用户；未配置 Supabase 或网络异常时返回 null，由页面展示对应提示。
 */
export async function getCurrentUser() {
  if (!isSupabaseConfigured) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}
