import type { Metadata } from "next";

import { DashboardView } from "@/components/features/dashboard-view";
import { loadWorkspaceOrRedirect } from "@/lib/data/workspace";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("nav.dashboard") };
}

export default async function DashboardPage() {
  const workspace = await loadWorkspaceOrRedirect();

  return <DashboardView categories={workspace.categories} stats={workspace.stats} />;
}
