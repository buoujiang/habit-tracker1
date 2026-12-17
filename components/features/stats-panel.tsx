import Link from "next/link";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatDateLabel, weekdayIndex } from "@/lib/dates";
import { resolveLocale } from "@/lib/i18n/server";
import { createTranslator } from "@/lib/i18n/translate";
import {
  STATS_TABS,
  type StatsDayCell,
  type StatsHabitRow,
  type StatsPeriod,
  type StatsScope,
  type StatsSummary,
  type StatsTab,
} from "@/lib/stats";

/**
 * 统计页主体（服务端组件）：整体统计或单个习惯的周 / 月 / 年统计。
 * 数据已在服务端聚合完成，这里只负责渲染；
 * 切换 tab、周期与统计范围全部用带查询参数的链接，客户端零计算、零额外请求。
 */

const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

/** 热力方格由浅到深 5 档（0 = 无打卡） */
const LEVEL_CLASS = [
  "border-line bg-surface-muted/70 text-ink-muted",
  "border-brand/20 bg-brand/15 text-brand-ink",
  "border-brand/30 bg-brand/30 text-brand-ink",
  "border-brand/40 bg-brand/55 text-white",
  "border-brand bg-brand text-white",
] as const;

function hrefFor(tab: StatsTab, offset: number, habitId: string | null): string {
  const params = new URLSearchParams({ tab, offset: String(offset) });
  if (habitId) params.set("habit", habitId);
  return `/stats?${params.toString()}`;
}

function periodOptions(tab: StatsTab): { offset: number; labelKey: string }[] {
  if (tab === "week") {
    return [
      { offset: 0, labelKey: "stats.period.thisWeek" },
      { offset: 1, labelKey: "stats.period.lastWeek" },
    ];
  }
  if (tab === "month") {
    return [
      { offset: 0, labelKey: "stats.period.thisMonth" },
      { offset: 1, labelKey: "stats.period.lastMonth" },
    ];
  }
  return [
    { offset: 0, labelKey: "stats.period.thisYear" },
    { offset: 1, labelKey: "stats.period.lastYear" },
  ];
}

export async function StatsPanel({
  period,
  summary,
  habitOptions,
  scope,
}: {
  period: StatsPeriod;
  summary: StatsSummary;
  habitOptions: { id: string; name: string }[];
  scope: StatsScope;
}) {
  const locale = await resolveLocale();
  const t = createTranslator(locale);

  const percent = Math.round(summary.rate * 100);
  // 该周期没有应打卡基数（例如习惯创建前的周期）时，完成率没有意义，显示占位符而不是 0%
  const hasExpected = summary.expected > 0;
  // 月视图的首日不一定是周一，用空白格把日期对齐到正确的星期列
  const leadingBlanks = period.tab === "week" ? 0 : weekdayIndex(period.start) - 1;
  const yearLabel = t("stats.yearLabel", { year: period.start.slice(0, 4) });
  const rangeLabel =
    period.tab === "year"
      ? yearLabel
      : `${yearLabel} · ${t("stats.range", {
          start: formatDateLabel(period.start, locale),
          end: formatDateLabel(period.end, locale),
        })}`;

  const singleHabit = scope.habitId !== null;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
          {t("nav.stats")}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
          {t(`stats.heading.${period.tab}`)}
        </h1>
        <p className="mt-1 text-xs text-ink-muted">
          {scope.habitName
            ? t("stats.scopeHabit", { name: scope.habitName })
            : t("stats.scopeAll")}{" "}
          · {rangeLabel}
        </p>
      </div>

      <Card className="space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav
            aria-label={t("stats.title")}
            className="flex gap-1 rounded-md border border-line bg-surface/70 p-1"
          >
            {STATS_TABS.map((tab) => {
              const active = tab === period.tab;
              return (
                <Link
                  key={tab}
                  href={hrefFor(tab, 0, scope.habitId)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-sm px-3 py-1.5 text-xs font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                    active ? "bg-brand-soft text-brand-ink" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {t(`stats.tabs.${tab}`)}
                </Link>
              );
            })}
          </nav>

          <div className="flex gap-1">
            {periodOptions(period.tab).map((option) => {
              const active = option.offset === period.offset;
              return (
                <Link
                  key={option.offset}
                  href={hrefFor(period.tab, option.offset, scope.habitId)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-sm border px-2.5 py-1.5 text-xs transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                    active
                      ? "border-line-strong bg-surface text-ink"
                      : "border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink",
                  )}
                >
                  {t(option.labelKey)}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] text-ink-muted">{t("stats.habitScope")}</p>
          <div className="flex flex-wrap gap-1.5">
            <Link
              href={hrefFor(period.tab, period.offset, null)}
              aria-current={singleHabit ? undefined : "page"}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                singleHabit
                  ? "border-line text-ink-muted hover:bg-surface-muted hover:text-ink"
                  : "border-brand bg-brand-soft font-medium text-brand-ink",
              )}
            >
              {t("stats.scopeAll")}
            </Link>
            {habitOptions.map((habit) => {
              const active = habit.id === scope.habitId;
              return (
                <Link
                  key={habit.id}
                  href={hrefFor(period.tab, period.offset, habit.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "max-w-[12rem] truncate rounded-full border px-2.5 py-1 text-xs transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                    active
                      ? "border-brand bg-brand-soft font-medium text-brand-ink"
                      : "border-line text-ink-muted hover:bg-surface-muted hover:text-ink",
                  )}
                >
                  {habit.name}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Metric
            label={t("stats.totalCheckIns")}
            value={String(summary.totalCheckIns)}
            unit={t("dashboard.timesUnit")}
            hint={t("stats.rateHint", {
              actual: summary.totalCheckIns,
              expected: summary.expected,
            })}
          />
          {singleHabit ? (
            <Metric
              label={t("stats.activeDays")}
              value={String(summary.activeDays)}
              unit={t("dashboard.dayUnit")}
            />
          ) : (
            <Metric
              label={t("stats.checkedHabits")}
              value={`${summary.checkedHabits}/${summary.habitCount}`}
              unit={t("stats.habitsUnit")}
            />
          )}
          <Metric
            label={t("stats.completionRate")}
            value={hasExpected ? `${percent}%` : "—"}
            unit=""
            hint={hasExpected ? undefined : t("stats.noExpected")}
            progress={hasExpected ? percent : undefined}
          />
        </div>

        {summary.totalCheckIns === 0 ? (
          <p className="rounded-md border border-dashed border-line bg-surface-muted/40 p-6 text-center text-sm text-ink-soft">
            {singleHabit ? t("stats.emptyHabit") : t("stats.empty")}
          </p>
        ) : period.tab === "year" ? (
          <>
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-soft">{t("stats.monthlyTitle")}</p>
              <ol className="space-y-1.5">
                {summary.months.map((month) => (
                  <li key={month.month} className="flex items-center gap-2 text-xs">
                    <span className="w-11 shrink-0 text-ink-muted">
                      {t("stats.monthLabel", { month: month.month })}
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                      <span
                        className="brand-gradient block h-full rounded-full"
                        style={{ width: `${Math.round(month.rate * 100)}%` }}
                      />
                    </span>
                    <span className="w-14 shrink-0 text-right text-ink">
                      {month.total}
                      <span className="ml-0.5 text-[10px] text-ink-muted">
                        {t("dashboard.timesUnit")}
                      </span>
                    </span>
                    <span className="w-9 shrink-0 text-right text-ink-muted">
                      {month.expected > 0 ? `${Math.round(month.rate * 100)}%` : "—"}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {singleHabit ? null : (
              <HabitList
                habits={summary.habits}
                title={t("stats.perHabitTitle")}
                twoColumns
                valueLabel={(habit) =>
                  t("stats.perHabitValue", { count: habit.count, expected: habit.expected })
                }
              />
            )}
          </>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-soft">{t("stats.dailyTitle")}</p>
              <div className="max-w-md space-y-1.5">
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_KEYS.map((key) => (
                    <div key={key} className="text-center text-[10px] text-ink-muted">
                      {t(`stats.weekShort.${key}`)}
                    </div>
                  ))}
                  {Array.from({ length: leadingBlanks }, (_, index) => (
                    <span key={`blank-${index}`} aria-hidden="true" />
                  ))}
                  {summary.days.map((cell) => (
                    <DayCellView
                      key={cell.date}
                      cell={cell}
                      unit={t("dashboard.timesUnit")}
                      emptyLabel={t("stats.dayEmpty")}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-end gap-1 text-[10px] text-ink-muted">
                  <span>{t("stats.legendLess")}</span>
                  {[1, 2, 3, 4].map((level) => (
                    <span
                      key={level}
                      className={cn("size-3 rounded-sm border", LEVEL_CLASS[level])}
                      aria-hidden="true"
                    />
                  ))}
                  <span>{t("stats.legendMore")}</span>
                </div>
              </div>
            </div>

            {singleHabit ? null : (
              <HabitList
                habits={summary.habits}
                title={t("stats.perHabitTitle")}
                valueLabel={(habit) =>
                  t("stats.perHabitValue", { count: habit.count, expected: habit.expected })
                }
              />
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

function HabitList({
  habits,
  title,
  valueLabel,
  twoColumns = false,
}: {
  habits: StatsHabitRow[];
  title: string;
  valueLabel: (habit: StatsHabitRow) => string;
  twoColumns?: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-ink-soft">{title}</p>
      <ul className={cn("grid gap-1.5", twoColumns && "sm:grid-cols-2")}>
        {habits.map((habit) => (
          <li
            key={habit.id}
            className="flex items-center justify-between gap-2 rounded-sm border border-line bg-surface-muted/50 px-2.5 py-1.5"
          >
            <span className="truncate text-xs text-ink">{habit.name}</span>
            <span className="shrink-0 text-xs text-ink-muted">{valueLabel(habit)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Metric({
  label,
  value,
  unit,
  hint,
  progress,
}: {
  label: string;
  value: string;
  unit: string;
  hint?: string;
  progress?: number;
}) {
  return (
    <div className="rounded-md border border-line bg-surface-muted/60 px-3 py-2">
      <p className="text-[11px] text-ink-muted">{label}</p>
      <p className="mt-0.5 text-lg font-semibold text-ink">
        {value}
        {unit ? (
          <span className="ml-0.5 text-[11px] font-normal text-ink-muted">{unit}</span>
        ) : null}
      </p>
      {progress === undefined ? null : (
        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface">
          <span
            className="brand-gradient block h-full rounded-full"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </span>
      )}
      {hint ? <p className="mt-0.5 truncate text-[10px] text-ink-muted">{hint}</p> : null}
    </div>
  );
}

function DayCellView({
  cell,
  unit,
  emptyLabel,
}: {
  cell: StatsDayCell;
  unit: string;
  emptyLabel: string;
}) {
  const day = Number(cell.date.slice(8, 10));

  return (
    <div
      title={`${cell.date} · ${cell.count > 0 ? `${cell.count} ${unit}` : emptyLabel}`}
      className={cn(
        "flex aspect-square flex-col items-center justify-center gap-0.5 rounded-sm border text-[10px] leading-none",
        LEVEL_CLASS[cell.level],
        cell.isFuture && "opacity-40",
      )}
    >
      <span className="font-medium">{day}</span>
      {cell.count > 0 ? <span className="text-[9px] opacity-80">{cell.count}</span> : null}
    </div>
  );
}
