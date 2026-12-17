import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { HabitForm } from "@/components/features/habit-form";
import { loadWorkspaceOrRedirect } from "@/lib/data/workspace";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("habits.newTitle") };
}

export default async function NewHabitPage() {
  const workspace = await loadWorkspaceOrRedirect();

  // 每个习惯必须归属一个分类；默认分类由注册触发器创建，这里取它作为默认选中项
  const defaultCategory =
    workspace.categories.find((category) => category.isDefault) ?? workspace.categories[0];
  if (!defaultCategory) redirect("/categories");

  return (
    <HabitForm
      mode="create"
      defaultCategoryId={defaultCategory.id}
      categories={workspace.categories.map((category) => ({
        id: category.id,
        name: category.name,
        isDefault: category.isDefault,
      }))}
    />
  );
}
