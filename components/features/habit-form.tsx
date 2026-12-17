"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { deleteHabit, getHabitDeletionImpact, saveHabit } from "@/actions/habits";
import {
  ReminderEditor,
  buildDailyReminders,
  createPeriodReminder,
  type ReminderDraft,
} from "@/components/features/reminder-editor";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { TextInput } from "@/components/ui/text-input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/i18n/provider";
import { DEFAULT_HABIT_COLOR, HABIT_ICONS, MACARON_COLORS } from "@/lib/options";
import { isValidTime } from "@/lib/validation/habit";
import type { FrequencyType } from "@/types/database";

export type HabitFormCategory = {
  id: string;
  name: string;
  isDefault: boolean;
};

export type HabitFormValues = {
  id: string;
  name: string;
  categoryId: string;
  frequencyType: FrequencyType;
  frequencyTarget: number;
  icon: string | null;
  color: string | null;
  reminders: ReminderDraft[];
};

const FREQUENCY_OPTIONS: { value: FrequencyType; labelKey: string }[] = [
  { value: "daily", labelKey: "habits.daily" },
  { value: "weekly", labelKey: "habits.weekly" },
  { value: "monthly", labelKey: "habits.monthly" },
  { value: "yearly", labelKey: "habits.yearly" },
];

/**
 * 习惯表单（新增 / 编辑共用）。
 * 校验顺序与需求一致：名称 → 目标次数 → 提醒次数 / 时刻 / 周期形状，全部通过后才提交，
 * 失败时表单内联提示 + 弹窗补强，并把焦点留在可修正的位置。
 */
export function HabitForm({
  mode,
  categories,
  defaultCategoryId,
  habit,
}: {
  mode: "create" | "edit";
  categories: HabitFormCategory[];
  defaultCategoryId: string;
  habit?: HabitFormValues;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [, startTransition] = useTransition();

  const [name, setName] = useState(habit?.name ?? "");
  const [categoryId, setCategoryId] = useState(habit?.categoryId ?? defaultCategoryId);
  const [frequencyType, setFrequencyType] = useState<FrequencyType>(habit?.frequencyType ?? "daily");
  const [target, setTarget] = useState(habit?.frequencyTarget ?? 1);
  const [icon, setIcon] = useState<string | null>(habit?.icon ?? null);
  const [color, setColor] = useState(habit?.color ?? DEFAULT_HABIT_COLOR);
  const [remindersEnabled, setRemindersEnabled] = useState((habit?.reminders.length ?? 0) > 0);
  const [reminders, setReminders] = useState<ReminderDraft[]>(habit?.reminders ?? []);

  const [nameError, setNameError] = useState<string | null>(null);
  const [targetError, setTargetError] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const periodUnit =
    frequencyType === "weekly"
      ? t("habits.weekUnit")
      : frequencyType === "monthly"
        ? t("habits.monthUnit")
        : t("habits.yearUnit");

  /** 切换频率时同步提醒结构：每日型 → 按次；其余 → 单条周期提醒 */
  const changeFrequency = (next: FrequencyType) => {
    setFrequencyType(next);
    setReminderError(null);
    if (next === "daily") {
      const count = Math.min(Math.max(reminders.length || 1, 1), Math.max(1, target));
      setReminders(buildDailyReminders(count, reminders));
      return;
    }
    setReminders([createPeriodReminder(next, reminders[0])]);
  };

  /** 修改每日次数时，提醒次数不能超过目标次数 */
  const changeTarget = (next: number) => {
    setTarget(next);
    setTargetError(null);
    if (frequencyType === "daily" && reminders.length > next) {
      setReminders(buildDailyReminders(next, reminders));
    }
  };

  function validate(): boolean {
    let ok = true;

    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(t("validation.habitNameRequired"));
      ok = false;
    } else if ([...trimmed].length > 50) {
      setNameError(t("validation.habitNameTooLong"));
      ok = false;
    } else {
      setNameError(null);
    }

    if (!Number.isInteger(target) || target < 1) {
      setTargetError(t("validation.targetInvalid"));
      ok = false;
    } else {
      setTargetError(null);
    }

    if (remindersEnabled) {
      if (reminders.length === 0) {
        setReminderError(t("validation.reminderTimesMissing"));
        return false;
      }
      if (frequencyType === "daily" && reminders.length > target) {
        setReminderError(t("validation.reminderCountExceed"));
        return false;
      }
      const invalidTime = reminders.some((item) => !isValidTime(item.time));
      if (invalidTime) {
        setReminderError(t("validation.reminderTimeInvalid"));
        return false;
      }
      if (frequencyType !== "daily") {
        const rule = reminders[0];
        if (rule.repeatType === "weekly" && rule.weekdays.length === 0) {
          setReminderError(t("validation.weekdayRequired"));
          return false;
        }
        if (rule.repeatType === "monthly" && (rule.dayOfMonth < 1 || rule.dayOfMonth > 31)) {
          setReminderError(t("validation.dayOfMonthRequired"));
          return false;
        }
      }
      setReminderError(null);
    }

    return ok;
  }

  async function handleSubmit() {
    if (pending) return;
    if (!validate()) {
      toast.warning(t("habits.formErrorTitle"));
      return;
    }

    setPending(true);
    try {
      const result = await saveHabit({
        id: habit?.id,
        name: name.trim(),
        categoryId,
        frequencyType,
        frequencyTarget: target,
        icon,
        color,
        remindersEnabled,
        reminders: remindersEnabled
          ? reminders.map((item) => ({
              time: item.time,
              occurrenceNo: frequencyType === "daily" ? item.occurrenceNo : null,
              repeatType: frequencyType === "daily" ? "daily" : item.repeatType,
              weekdays: item.weekdays,
              dayOfMonth: item.dayOfMonth,
              month: item.month,
              day: item.day,
            }))
          : [],
      });

      if (!result.ok) {
        setReminderError(result.message);
        toast.error(result.message);
        return;
      }

      toast.success(t("habits.saved"));

      if (result.data.overLimit) {
        toast.warning(
          t("habits.overLimitNotice", {
            extra: result.data.overLimit.extra,
            target: result.data.overLimit.target,
          }),
          { duration: 7000 },
        );
      }
      if (result.data.invalidDateRisk) {
        toast.warning(t("reminders.invalidDate"), { duration: 7000 });
      }

      router.push("/dashboard");
      startTransition(() => router.refresh());
    } catch (error) {
      console.error("[habit] save failed", error);
      toast.error(t("errors.generic"), {
        action: { label: t("common.retry"), onClick: () => void handleSubmit() },
      });
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    if (!habit || deleting) return;
    setDeleting(true);
    try {
      const impact = await getHabitDeletionImpact(habit.id);
      if (!impact.ok) {
        toast.error(impact.message);
        return;
      }
      const accepted = await confirm({
        title: t("habits.deleteTitle"),
        description: `${t("habits.deleteDescription")} ${t("categories.recordsCount", {
          count: impact.data.checkInCount,
        })}`,
        confirmText: t("habits.deleteConfirm"),
        tone: "danger",
      });
      if (!accepted) return;

      const result = await deleteHabit(habit.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t("habits.deleted"));
      router.push("/dashboard");
      startTransition(() => router.refresh());
    } catch (error) {
      console.error("[habit] delete failed", error);
      toast.error(t("errors.generic"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
            {t("habits.title")}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            {mode === "create" ? t("habits.newTitle") : t("habits.editTitle")}
          </h1>
        </div>
        <Link
          href="/dashboard"
          className="rounded-sm text-sm font-medium text-ink-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
        >
          {t("common.back")}
        </Link>
      </div>

      <Card className="space-y-5 p-5">
        <TextInput
          label={t("habits.nameLabel")}
          placeholder={t("habits.namePlaceholder")}
          value={name}
          maxLength={60}
          error={nameError}
          onChange={(event) => {
            setName(event.target.value);
            if (nameError) setNameError(null);
          }}
          disabled={pending}
          required
        />

        <div className="space-y-1.5">
          <label htmlFor="habit-category" className="block text-sm font-medium text-ink-soft">
            {t("habits.categoryLabel")}
          </label>
          <select
            id="habit-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            disabled={pending}
            className="h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40"
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.isDefault ? t("categories.defaultName") : category.name}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink-soft">{t("habits.frequencyLabel")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {FREQUENCY_OPTIONS.map((option) => {
              const active = frequencyType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  disabled={pending}
                  onClick={() => changeFrequency(option.value)}
                  className={cn(
                    "rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                    active
                      ? "border-brand bg-brand-soft text-brand-ink"
                      : "border-line bg-surface text-ink-soft hover:border-line-strong",
                  )}
                >
                  {t(option.labelKey)}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <label htmlFor="habit-target" className="block text-sm font-medium text-ink-soft">
            {t("habits.targetLabel")}
          </label>
          <input
            id="habit-target"
            type="number"
            min={1}
            max={99}
            value={target}
            aria-invalid={targetError ? true : undefined}
            disabled={pending}
            onChange={(event) => changeTarget(Math.max(1, Math.trunc(Number(event.target.value) || 1)))}
            className={cn(
              "h-11 w-full rounded-md border bg-surface px-3 text-sm text-ink transition-colors sm:w-32",
              "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40",
              targetError ? "border-danger" : "border-line hover:border-line-strong",
            )}
          />
          <p className={cn("text-xs", targetError ? "text-danger" : "text-ink-muted")}>
            {targetError
              ? targetError
              : frequencyType === "daily"
                ? t("habits.targetDailyHint", { count: target })
                : t("habits.targetPeriodHint", { period: periodUnit, count: target })}
          </p>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink-soft">{t("habits.iconLabel")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {HABIT_ICONS.map((item) => {
              const active = icon === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  disabled={pending}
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

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink-soft">{t("habits.colorLabel")}</legend>
          <div className="flex flex-wrap gap-2">
            {MACARON_COLORS.map((item) => {
              const active = color.toLowerCase() === item.value.toLowerCase();
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-label={item.key}
                  aria-pressed={active}
                  disabled={pending}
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

        <ReminderEditor
          frequencyType={frequencyType}
          target={target}
          enabled={remindersEnabled}
          onToggle={(next) => {
            setRemindersEnabled(next);
            setReminderError(null);
            if (next && reminders.length === 0) {
              setReminders(
                frequencyType === "daily"
                  ? buildDailyReminders(1, [])
                  : [createPeriodReminder(frequencyType)],
              );
            }
          }}
          reminders={reminders}
          onChange={(next) => {
            setReminders(next);
            setReminderError(null);
          }}
          error={reminderError}
        />

        {reminderError ? <Alert tone="warning">{reminderError}</Alert> : null}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-end">
          {mode === "edit" ? (
            <Button
              variant="ghost"
              className="text-danger hover:bg-danger/10 sm:mr-auto"
              loading={deleting}
              disabled={pending}
              onClick={() => void handleDelete()}
            >
              {t("common.delete")}
            </Button>
          ) : null}
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center rounded-md border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            {t("common.cancel")}
          </Link>
          <Button
            loading={pending}
            loadingText={t("common.saving")}
            onClick={() => void handleSubmit()}
          >
            {mode === "create" ? t("habits.create") : t("common.save")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
