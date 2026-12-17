import { NextResponse, type NextRequest } from "next/server";

import { isSupabaseConfigured } from "@/lib/env";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * 路由守卫（Next.js 16 起 middleware 更名为 proxy，运行时固定为 Node.js）
 *
 * 规则：
 * 1. 未登录访问任何业务页面 → 跳转 /login，并带上原始路径与「会话过期/需要登录」标记；
 * 2. 已登录访问 /login、/register → 直接进看板，避免重复登录；
 * 3. Supabase 未配置 → 放行，由页面展示「需要配置环境变量」的醒目提示，而不是白屏。
 */
const AUTH_PAGES = ["/login", "/register"];
/** 公开页面：OAuth/邮箱确认回调，以及注册前需要阅读的隐私政策与用户协议 */
const PUBLIC_PREFIXES = ["/auth", "/legal"];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!isSupabaseConfigured) {
    return NextResponse.next();
  }

  const { response, user } = await updateSession(request);

  const isAuthPage = AUTH_PAGES.includes(pathname);
  const isPublic = PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (!user && !isAuthPage && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") {
      url.searchParams.set("next", `${pathname}${search}`);
      url.searchParams.set("reason", "session_expired");
    }
    return NextResponse.redirect(url);
  }

  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
