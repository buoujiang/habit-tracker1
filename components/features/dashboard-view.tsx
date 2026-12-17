"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { cancelCheckIn, checkIn } from "@/actions/checkins";
import { ProgressRing } from "@/components/features/progress-ring";
import { useCompleteCategory } from "@/components/features/use-complete-category";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { CategoryView, HabitView, WorkspaceData } from "@/lib/data/workspace";
import { useI18n } from "@/lib/i18n/provider";

/**
 * 看板：
 * - 顶部环形进度 + 三项统计（总打卡次数 / 当前连续 / 历史最长）
 * - 按分类分组展示习惯，支持单个打卡、取消打卡、分类一键完成
 * - 非每日频率额外展示周期进度；连续天数只统计达标日
 */
export function DashboardView({
  categories,
  stats,
}: {
  categories: CategoryView[];
  stats: WorkspaceData["stats"];
}) {
  const { t } = useI18n();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const { run: runComplete, loadingId: completingId } = useCompleteCategory();

  const [pendingHabitId, setPendingHabitId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const refresh = () => startTransition(() => router.refresh());

  const visibleCategories = categories.filter((category) => category.habits.length > 0);
  const habitCount = visibleCategories.reduce((sum, category) => sum + category.habits.length, 0);
  const firstHabitId = visibleCategories[0]?.habits[0]?.id;

  async function handleCheckIn(habit: HabitView) {
    if (pendingHabitId) return;
    setPendingHabitId(habit.id);
    try {
      const result = await checkIn(habit.id);
      if (!result.ok) {
        toast.error(result.message, {
          action: { label: t("common.retry"), onClick: () => void handleCheckIn(habit) },
        });
        return;
      }
      if (result.data.status === "limit") {
        toast.warning(t("habits.limitReached", { target: result.data.target }));
        refresh();
        return;
      }
      toast.success(
        t("habits.checkInSuccess", { done: result.data.count, target: result.data.target }),
      );
      refresh();
    } catch (error) {
      console.error("[checkin] failed", error);
      toast.error(t("errors.generic"), {
        action: { label: t("common.retry"), onClick: () => void handleCheckIn(habit) },
      });
    } finally {
      setPendingHabitId(null);
    }
  }

  async function handleCancel(habit: HabitView) {
    if (cancellingId) return;
    setCancellingId(habit.id);
    try {
      const accepted = await confirm({
        title: t("habits.cancelTitle"),
        description: t("habits.cancelDescription"),
        confirmText: t("habits.cancelConfirm"),
        tone: "warning",
      });
      if (!accepted) return;

      const result = await cancelCheckIn(habit.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      if (result.data.status === "none") {
        toast.info(t("habits.nothingToCancel"));
        refresh();
        return;
      }
      toast.success(t("habits.cancelSuccess", { left: result.data.left }));
      refresh();
    } catch (error) {
      console.error("[checkin] cancel failed", error);
      toast.error(t("errors.generic"));
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
            {t("nav.dashboard")}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            {t("dashboard.todaySection")}
          </h1>
        </div>
        <Link
          href="/habits/new"
          data-tour="habit-new"
          className="brand-gradient inline-flex h-11 items-center justify-center rounded-md px-4 text-sm font-medium text-white shadow-card transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          {t("dashboard.addHabit")}
        </Link>
      </div>

      <Card className="flex flex-col items-center gap-5 p-5 sm:flex-row" data-tour="stats">
        <ProgressRing ratio={stats.todayRatio}>
          <div>
            <p className="text-xl font-semibold text-ink">
              {stats.todayDone}
              <span className="text-ink-muted">/{stats.todayTarget}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">{t("dashboard.todayProgress")}</p>
          </div>
        </ProgressRing>

        <div className="grid w-full grid-cols-3 gap-2">
          <Stat value={stats.totalCheckIns} label={t("dashboard.totalCheckIns")} unit={t("dashboard.timesUnit")} />
          <Stat value={stats.currentStreak} label={t("dashboard.currentStreak")} unit={t("dashboard.dayUnit")} />
          <Stat value={stats.longestStreak} label={t("dashboard.longestStreak")} unit={t("dashboard.dayUnit")} />
        </div>
      </Card>

      {habitCount === 0 ? (
        <Card className="p-8 text-center">
          <div className="brand-gradient mx-auto grid size-12 place-items-center rounded-lg text-xl text-white shadow-card">
            ✓
          </div>
          <p className="mt-4 text-base font-semibold text-ink">{t("dashboard.emptyTitle")}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-ink-soft">
            {t("dashboard.emptyBody")}
          </p>
          <Button className="mt-4" onClick={() => router.push("/habits/new")}>
            {t("dashboard.createHabit")}
          </Button>
        </Card>
      ) : (
        <div className="space-y-5">
          {stats.totalCheckIns === 0 ? (
            <p className="rounded-md border border-info/30 bg-info/10 p-3 text-xs text-ink-soft">
              {t("dashboard.noRecordsHint")}
            </p>
          ) : null}

          {visibleCategories.map((category, categoryIndex) => (
            <section key={category.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-sm text-sm"
                    style={{
                      backgroundColor: `${category.color}33`,
                      border: `1px solid ${category.color}`,
                    }}
                    aria-hidden="true"
                  >
                    {category.icon || "🗂️"}
                  </span>
                  <p className="truncate text-sm font-semibold text-ink">
                    {category.isDefault ? t("categories.defaultName") : category.name}
                  </p>
                  <span className="shrink-0 text-xs text-ink-muted">
                    {t("dashboard.categoryProgress", {
                      done: category.completedHabits,
                      total: category.habitCount,
                    })}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  data-tour={categoryIndex === 0 ? "category-complete" : undefined}
                  loading={completingId === category.id}
                  loadingText={t("categories.completing")}
                  disabled={completingId !== null && completingId !== category.id}
                  onClick={() => void runComplete(category.id)}
                >
                  {t("dashboard.completeAll")}
                </Button>
              </div>

              <ul className="space-y-2">
                {category.habits.map((habit) => (
                  <HabitRow
                    key={habit.id}
                    habit={habit}
                    highlightCheckIn={habit.id === firstHabitId}
                    pending={pendingHabitId === habit.id}
                    cancelling={cancellingId === habit.id}
                    onCheckIn={() => void handleCheckIn(habit)}
                    onCancel={() => void handleCancel(habit)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ value, label, unit }: { value: number; label: string; unit: string }) {
  return (
    <div className="rounded-md border border-line bg-surface-muted/60 px-3 py-2 text-center">
      <p className="text-lg font-semibold text-ink">
        {value}
        <span className="ml-0.5 text-[11px] font-normal text-ink-muted">{unit}</span>
      </p>
      <p className="mt-0.5 text-[11px] leading-tight text-ink-muted">{label}</p>
    </div>
  );
}

function HabitRow({
  habit,
  highlightCheckIn,
  pending,
  cancelling,
  onCheckIn,
  onCancel,
}: {
  habit: HabitView;
  highlightCheckIn: boolean;
  pending: boolean;
  cancelling: boolean;
  onCheckIn: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();

  const periodUnit =
    habit.frequencyType === "weekly"
      ? t("habits.weekUnit")
      : habit.frequencyType === "monthly"
        ? t("habits.monthUnit")
        : t("habits.yearUnit");

  const reminderTimes = habit.reminders.map((reminder) => reminder.time).join(" · ");

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface p-3 shadow-card transition-colors",
        habit.completedToday && "border-success/40",
      )}
    >
      <span
        className="grid size-10 shrink-0 place-items-center rounded-md text-lg"
        style={{
          backgroundColor: `${habit.color ?? "#cbb8ff"}33`,
          border: `1px solid ${habit.color ?? "#cbb8ff"}`,
        }}
        aria-hidden="true"
      >
        {habit.icon || "✓"}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-medium text-ink">{habit.name}</p>
          {habit.completedToday ? (
            <span className="animate-pop-in rounded-sm bg-success/15 px-1.5 py-0.5 text-[11px] font-medium text-success">
              {t("habits.goalReached")}
            </span>
          ) : null}
        </div>

        <p className="mt-0.5 text-xs text-ink-soft">
          {t("habits.todayProgress", { done: habit.todayCount, target: habit.dailyTarget })}
          {habit.period ? (
            <span className="ml-2 text-ink-muted">
              {t("habits.periodProgress", {
                period: periodUnit,
                done: habit.period.done,
                target: habit.period.target,
              })}
            </span>
          ) : null}
          <span className="ml-2 text-ink-muted">
            {reminderTimes
              ? t("dashboard.reminderAt", { times: reminderTimes })
              : t("habits.noReminder")}
          </span>
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        <Link
          href={`/habits/${habit.id}/edit`}
          className="rounded-sm px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
        >
          {t("common.edit")}
        </Link>
        {habit.todayCount > 0 ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={cancelling}
            className="rounded-sm px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 disabled:opacity-60"
          >
            {t("common.cancel")}
          </button>
        ) : null}
        <Button
          size="sm"
          data-tour={highlightCheckIn ? "habit-checkin" : undefined}
          loading={pending}
          onClick={onCheckIn}
        >
          {habit.completedToday ? t("habits.goalReached") : t("habits.checkIn")}
        </Button>
      </div>
    </li>
  );
}
