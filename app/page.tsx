import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/supabase/server";

/** 根路径只做分流：已登录进看板，未登录去登录页（proxy 已先做过一次拦截） */
export default async function RootPage() {
  const user = await getCurrentUser();
  redirect(user ? "/dashboard" : "/login");
}
