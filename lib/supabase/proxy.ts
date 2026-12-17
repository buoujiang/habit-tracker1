import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { supabaseAnonKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * 在 proxy 中刷新 Supabase 会话。
 * 注意：这里必须同时实现 getAll 与 setAll，否则会出现「随机掉登录」「Token 续期丢失」等问题；
 * 另外 Supabase 会通过 headers 参数下发 no-store 相关响应头，必须原样带到响应上，
 * 避免带登录态的响应被 CDN 缓存后串号。
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headersToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        Object.entries(headersToSet).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
      },
    },
  });

  try {
    const { data } = await supabase.auth.getUser();
    return { response, user: data.user };
  } catch {
    // 网络异常时按未登录处理，由页面给出通俗提示
    return { response, user: null };
  }
}
