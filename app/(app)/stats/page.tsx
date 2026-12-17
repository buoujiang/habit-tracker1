import type { Metadata } from "next";

import { StatsPanel } from "@/components/features/stats-panel";
import { loadStats } from "@/lib/data/stats";
import { loadWorkspaceOrRedirect } from "@/lib/data/workspace";
import { getTranslator } from "@/lib/i18n/server";
import { parseStatsParams } from "@/lib/stats";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("nav.stats") };
}

type StatsPageProps = {
  searchParams: Promise<{ tab?: string; offset?: string; habit?: string }>;
};

export default async function StatsPage({ searchParams }: StatsPageProps) {
  const params = await searchParams;
  const workspace = await loadWorkspaceOrRedirect();

  const period = parseStatsParams(params, workspace.today);
  const { summary, habitOptions, scope } = await loadStats(
    period,
    workspace.timeZone,
    workspace.today,
    params.habit ?? null,
  );

  return (
    <StatsPanel
      period={period}
      summary={summary}
      habitOptions={habitOptions}
      scope={scope}
    />
  );
}
