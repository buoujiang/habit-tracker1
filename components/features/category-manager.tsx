"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { deleteCategory, getCategoryDeletionImpact, moveCategory, saveCategory } from "@/actions/categories";
import { useCompleteCategory } from "@/components/features/use-complete-category";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { TextInput } from "@/components/ui/text-input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { CategoryView } from "@/lib/data/workspace";
import { useI18n } from "@/lib/i18n/provider";
import { CATEGORY_ICONS, DEFAULT_CATEGORY_COLOR, MACARON_COLORS } from "@/lib/options";

/**
 * 分类管理：
 * - 新增 / 编辑（名称、马卡龙点缀色、图标）
 * - 排序（上移 / 下移）
 * - 删除（先查实际级联条数，再二次确认）
 * - 一键完成（幂等补齐，按记录条数汇报成功 / 跳过 / 失败）
 */
export function CategoryManager({ categories }: { categories: CategoryView[] }) {
  const { t } = useI18n();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [editing, setEditing] = useState<CategoryView | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const { run: runComplete, loadingId: completingId } = useCompleteCategory();

  const refresh = () => startTransition(() => router.refresh());

  async function handleSave(input: { name: string; color: string; icon: string | null }) {
    if (saving) return;
    setSaving(true);
    try {
      const result = await saveCategory({
        id: editing?.id,
        name: input.name,
        color: input.color,
        icon: input.icon,
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(editing ? t("categories.updated") : t("categories.created"));
      setEditing(null);
      setCreating(false);
      refresh();
    } catch (error) {
      console.error("[category] save failed", error);
      toast.error(t("errors.generic"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(category: CategoryView) {
    if (deletingId) return;
    setDeletingId(category.id);
    try {
      // 二次确认里必须带出真实条数，所以先查影响面
      const impact = await getCategoryDeletionImpact(category.id);
      if (!impact.ok) {
        toast.error(impact.message);
        return;
      }

      const accepted = await confirm({
        title: t("categories.deleteTitle"),
        description: t("categories.deleteDescription", {
          habits: impact.data.habitCount,
          records: impact.data.checkInCount,
        }),
        confirmText: t("categories.deleteConfirm"),
        tone: "danger",
      });
      if (!accepted) return;

      const result = await deleteCategory(category.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t("categories.deleted"));
      if (editing?.id === category.id) setEditing(null);
      refresh();
    } catch (error) {
      console.error("[category] delete failed", error);
      toast.error(t("errors.generic"));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleMove(category: CategoryView, direction: "up" | "down") {
    if (movingId) return;
    setMovingId(category.id);
    try {
      const result = await moveCategory(category.id, direction);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      refresh();
    } catch (error) {
      console.error("[category] move failed", error);
      toast.error(t("errors.generic"));
    } finally {
      setMovingId(null);
    }
  }

  const showEditor = creating || editing !== null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
            {t("nav.categories")}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{t("categories.title")}</h1>
          <p className="mt-1 text-sm text-ink-soft">{t("categories.subtitle")}</p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setCreating(true);
          }}
          disabled={showEditor && creating}
        >
          {t("categories.add")}
        </Button>
      </div>

      {showEditor ? (
        <CategoryForm
          key={editing?.id ?? "create"}
          category={editing}
          saving={saving}
          onSubmit={(input) => void handleSave(input)}
          onCancel={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      ) : null}

      {categories.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-lg bg-brand-soft text-2xl">🗂️</div>
          <p className="mt-4 text-base font-semibold text-ink">{t("categories.emptyTitle")}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-ink-soft">
            {t("categories.emptyBody")}
          </p>
          <Button className="mt-4" onClick={() => setCreating(true)}>
            {t("categories.add")}
          </Button>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map((category, index) => (
            <Card key={category.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-md text-lg"
                  style={{ backgroundColor: `${category.color}33`, border: `1px solid ${category.color}` }}
                  aria-hidden="true"
                >
                  {category.icon || "🗂️"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {category.isDefault ? t("categories.defaultName") : category.name}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {t("categories.habitCount", { count: category.habitCount })} ·{" "}
                    {t("categories.recordsCount", { count: category.checkInCount })}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {t("dashboard.categoryProgress", {
                      done: category.completedHabits,
                      total: category.habitCount,
                    })}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" data-tour={index === 0 ? "category-complete" : undefined}>
                <Button
                  size="sm"
                  loading={completingId === category.id}
                  loadingText={t("categories.completing")}
                  disabled={completingId !== null && completingId !== category.id}
                  onClick={() => void runComplete(category.id)}
                >
                  {t("categories.completeAll")}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCreating(false);
                    setEditing(category);
                  }}
                >
                  {t("common.edit")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="px-2"
                  aria-label={t("categories.sortTip")}
                  disabled={index === 0 || movingId !== null}
                  onClick={() => void handleMove(category, "up")}
                >
                  ↑
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="px-2"
                  aria-label={t("categories.sortTip")}
                  disabled={index === categories.length - 1 || movingId !== null}
                  onClick={() => void handleMove(category, "down")}
                >
                  ↓
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto text-danger hover:bg-danger/10"
                  loading={deletingId === category.id}
                  disabled={deletingId !== null && deletingId !== category.id}
                  onClick={() => void handleDelete(category)}
                >
                  {t("common.delete")}
                </Button>
              </div>

              {category.habits.length > 0 ? (
                <ul className="space-y-1 border-t border-line pt-2">
                  {category.habits.map((habit) => (
                    <li key={habit.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span aria-hidden="true">{habit.icon || "•"}</span>
                        <span className="truncate text-ink-soft">{habit.name}</span>
                      </span>
                      <span className={cn("shrink-0", habit.completedToday ? "text-success" : "text-ink-muted")}>
                        {habit.completedToday
                          ? t("habits.goalReached")
                          : t("habits.todayProgress", {
                              done: habit.todayCount,
                              target: habit.dailyTarget,
                            })}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="border-t border-line pt-2 text-xs text-ink-muted">{t("categories.noHabits")}</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryForm({
  category,
  saving,
  onSubmit,
  onCancel,
}: {
  category: CategoryView | null;
  saving: boolean;
  onSubmit: (input: { name: string; color: string; icon: string | null }) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(category?.isDefault ? "" : (category?.name ?? ""));
  const [color, setColor] = useState(category?.color ?? DEFAULT_CATEGORY_COLOR);
  const [icon, setIcon] = useState<string | null>(category?.icon ?? null);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t("validation.categoryNameRequired"));
      return;
    }
    if ([...trimmed].length > 30) {
      setError(t("validation.categoryNameTooLong"));
      return;
    }
    setError(null);
    onSubmit({ name: trimmed, color, icon });
  };

  return (
    <Card className="space-y-4 p-5">
      <p className="text-base font-semibold text-ink">
        {category ? t("categories.editTitle") : t("categories.newTitle")}
      </p>

      {category?.isDefault ? (
        <p className="rounded-md border border-info/30 bg-info/10 p-3 text-xs text-ink-soft">
          {t("categories.defaultName")} · {t("categories.namePlaceholder")}
        </p>
      ) : null}

      <TextInput
        label={t("categories.nameLabel")}
        placeholder={t("categories.namePlaceholder")}
        value={name}
        error={error}
        maxLength={40}
        onChange={(event) => {
          setName(event.target.value);
          if (error) setError(null);
        }}
        disabled={saving}
        required
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-ink-soft">{t("categories.colorLabel")}</legend>
        <div className="flex flex-wrap gap-2">
          {MACARON_COLORS.map((item) => {
            const active = color.toLowerCase() === item.value.toLowerCase();
            return (
              <button
                key={item.key}
                type="button"
                aria-label={item.key}
                aria-pressed={active}
                disabled={saving}
                onClick={() => setColor(item.value)}
                className={cn(
                  "size-8 rounded-full border-2 transition-transform",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                  active ? "scale-110 border-ink" : "border-transparent hover:scale-105",
                )}
                style={{ backgroundColor: item.value }}
              />
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-ink-soft">{t("categories.iconLabel")}</legend>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_ICONS.map((item) => {
            const active = icon === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                disabled={saving}
                onClick={() => setIcon(active ? null : item)}
                className={cn(
                  "grid size-9 place-items-center rounded-md border text-lg transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                  active
                    ? "border-brand bg-brand-soft"
                    : "border-line bg-surface hover:border-line-strong hover:bg-surface-muted",
                )}
              >
                {item}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          {t("common.cancel")}
        </Button>
        <Button loading={saving} loadingText={t("common.saving")} onClick={submit}>
          {t("common.save")}
        </Button>
      </div>
    </Card>
  );
}
