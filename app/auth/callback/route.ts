import { NextResponse } from "next/server";

import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * 邮箱确认 / 魔法链接回跳入口。
 * Supabase 会带上 ?code=...，这里换成会话 Cookie 后进入看板。
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/dashboard";

  if (code && isSupabaseConfigured) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL(next, url.origin));
      }
      console.error("[auth/callback] exchange failed", error);
    } catch (error) {
      console.error("[auth/callback] unexpected error", error);
    }
  }

  return NextResponse.redirect(new URL("/login?reason=verify_failed", url.origin));
}
