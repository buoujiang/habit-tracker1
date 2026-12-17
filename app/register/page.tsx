import type { Metadata } from "next";

import { AuthShell } from "@/components/features/auth/auth-shell";
import { RegisterForm } from "@/components/features/auth/register-form";
import { ConfigBanner } from "@/components/features/config-banner";
import { isSupabaseConfigured } from "@/lib/env";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("auth.registerTitle") };
}

export default async function RegisterPage() {
  const t = await getTranslator();
  const configured = isSupabaseConfigured;

  return (
    <>
      {configured ? null : <ConfigBanner />}
      <AuthShell title={t("auth.registerTitle")} subtitle={t("auth.registerSubtitle")}>
        <RegisterForm configured={configured} />
      </AuthShell>
    </>
  );
}
