import { redirect } from "next/navigation";

import { AppShell } from "@/components/features/app-shell";
import { ReminderScheduler } from "@/components/features/reminder-scheduler";
import { TimezoneSync } from "@/components/features/timezone-sync";
import { Tour } from "@/components/features/tour";
import { loadWorkspace, type WorkspaceData } from "@/lib/data/workspace";
import { getCurrentUser } from "@/lib/supabase/server";

/**
 * 业务页布局：服务端再兜一次未登录拦截。
 * proxy 已经拦过一次，这里是第二道防线（例如 proxy 配置缺失或异常时）。
 *
 * 这里统一挂三个客户端能力：
 * - TimezoneSync：把浏览器时区写入 tz Cookie，服务端才知道「今天」是哪天；
 * - ReminderScheduler：浏览器提醒（任意业务页都能触发）；
 * - Tour：首次登录的新手引导，可在设置页重看。
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // 数据加载失败不阻断页面：页面自身会展示错误态，这里只是少挂提醒与引导
  let workspace: WorkspaceData | null = null;
  try {
    workspace = await loadWorkspace();
  } catch (error) {
    console.error("[layout] load workspace failed", error);
  }

  return (
    <AppShell email={user.email ?? ""}>
      {children}
      <TimezoneSync />
      {workspace ? (
        <>
          <ReminderScheduler rules={workspace.schedulerRules} timeZone={workspace.timeZone} />
          <Tour
            autoStart={
              !workspace.profile?.onboardingDone && !workspace.profile?.onboardingSkipped
            }
          />
        </>
      ) : null}
    </AppShell>
  );
}
