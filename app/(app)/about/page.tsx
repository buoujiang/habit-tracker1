import type { Metadata } from "next";

import { AboutTabs } from "@/components/features/about-tabs";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("about.title") };
}

export default function AboutPage() {
  return <AboutTabs />;
}
