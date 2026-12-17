import type { Metadata } from "next";

import { AuthShell } from "@/components/features/auth/auth-shell";
import { LoginForm } from "@/components/features/auth/login-form";
import { ConfigBanner } from "@/components/features/config-banner";
import { Alert, type AlertTone } from "@/components/ui/alert";
import { isSupabaseConfigured } from "@/lib/env";
import { getTranslator } from "@/lib/i18n/server";
import { safeNextPath } from "@/lib/validation/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("auth.loginTitle") };
}

type LoginPageProps = {
  searchParams: Promise<{ next?: string; reason?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const t = await getTranslator();
  const configured = isSupabaseConfigured;

  let notice: { tone: AlertTone; text: string } | null = null;
  if (params.reason === "session_expired") {
    notice = { tone: "warning", text: t("auth.sessionExpired") };
  } else if (params.reason === "logout") {
    notice = { tone: "info", text: t("auth.logoutSuccess") };
  } else if (params.reason === "verify_failed") {
    notice = { tone: "danger", text: t("auth.verifyFailed") };
  }

  return (
    <>
      {configured ? null : <ConfigBanner />}
      <AuthShell
        title={t("auth.loginTitle")}
        subtitle={t("auth.loginSubtitle")}
        notice={notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : undefined}
      >
        <LoginForm nextPath={safeNextPath(params.next)} configured={configured} />
      </AuthShell>
    </>
  );
}
