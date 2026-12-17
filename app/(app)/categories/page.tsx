import type { Metadata } from "next";

import { CategoryManager } from "@/components/features/category-manager";
import { loadWorkspaceOrRedirect } from "@/lib/data/workspace";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("categories.title") };
}

export default async function CategoriesPage() {
  const workspace = await loadWorkspaceOrRedirect();
  return <CategoryManager categories={workspace.categories} />;
}
