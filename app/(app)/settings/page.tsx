import type { Metadata } from "next";

import { SettingsView } from "@/components/features/settings-view";
import { loadWorkspaceOrRedirect } from "@/lib/data/workspace";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("settings.title") };
}

export default async function SettingsPage() {
  const workspace = await loadWorkspaceOrRedirect();

  return (
    <SettingsView
      email={workspace.email}
      profileTimezone={workspace.profile?.timezone ?? null}
    />
  );
}
