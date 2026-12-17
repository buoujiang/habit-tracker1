import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { HabitForm } from "@/components/features/habit-form";
import { loadWorkspaceOrRedirect } from "@/lib/data/workspace";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("habits.editTitle") };
}

export default async function EditHabitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workspace = await loadWorkspaceOrRedirect();

  const habit = workspace.habits.find((item) => item.id === id);
  if (!habit) notFound();
  if (workspace.categories.length === 0) redirect("/categories");

  return (
    <HabitForm
      mode="edit"
      defaultCategoryId={habit.categoryId}
      categories={workspace.categories.map((category) => ({
        id: category.id,
        name: category.name,
        isDefault: category.isDefault,
      }))}
      habit={{
        id: habit.id,
        name: habit.name,
        categoryId: habit.categoryId,
        frequencyType: habit.frequencyType,
        frequencyTarget: habit.frequencyTarget,
        icon: habit.icon,
        color: habit.color,
        reminders: habit.reminders.map((reminder) => ({
          time: reminder.time,
          occurrenceNo: reminder.occurrenceNo,
          repeatType: reminder.repeatType,
          weekdays: reminder.weekdays ?? [],
          dayOfMonth: reminder.dayOfMonth ?? 1,
          month: reminder.month ?? 1,
          day: reminder.day ?? 1,
        })),
      }}
    />
  );
}
