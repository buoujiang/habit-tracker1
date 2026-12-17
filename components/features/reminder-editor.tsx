"use client";

import { useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/i18n/provider";
import { hasInvalidDateRisk, isValidTime } from "@/lib/validation/habit";
import type { FrequencyType } from "@/types/database";

/** 表单里的提醒草稿（保存时才转成 habit_reminders 行） */
export type ReminderDraft = {
  /** HH:mm，用户所选时区下的当地时刻 */
  time: string;
  /** 每日 N 次：对应第几次打卡；其余频率为 null */
  occurrenceNo: number | null;
  repeatType: FrequencyType;
  /** 1=周一 … 7=周日 */
  weekdays: number[];
  dayOfMonth: number;
  month: number;
  day: number;
};

const WEEKDAY_KEYS = [
  "",
  "weekdays.mon",
  "weekdays.tue",
  "weekdays.wed",
  "weekdays.thu",
  "weekdays.fri",
  "weekdays.sat",
  "weekdays.sun",
] as const;

const REPEAT_OPTIONS: { value: FrequencyType; labelKey: string }[] = [
  { value: "daily", labelKey: "reminders.repeatDaily" },
  { value: "weekly", labelKey: "reminders.repeatWeekly" },
  { value: "monthly", labelKey: "reminders.repeatMonthly" },
  { value: "yearly", labelKey: "reminders.repeatYearly" },
];

/** 默认时刻：08:00 起按次数均匀铺开，最晚 22:00 */
export function defaultTimeAt(index: number, total: number): string {
  if (total <= 1) return "08:00";
  const hour = Math.min(22, 8 + Math.round((index * 14) / total));
  return `${String(hour).padStart(2, "0")}:00`;
}

/** 每日 N 次的提醒：k 条规则，第 i 条对应第 i 次打卡 */
export function buildDailyReminders(count: number, previous: ReminderDraft[]): ReminderDraft[] {
  const size = Math.max(1, count);
  return Array.from({ length: size }, (_, index) => ({
    time: previous[index]?.time ?? defaultTimeAt(index, size),
    occurrenceNo: index + 1,
    repeatType: "daily" as FrequencyType,
    weekdays: [],
    dayOfMonth: 1,
    month: 1,
    day: 1,
  }));
}

/** 周 / 月 / 年频率的习惯：只有一条「周期提醒」规则 */
export function createPeriodReminder(
  frequency: FrequencyType,
  previous?: ReminderDraft,
): ReminderDraft {
  return {
    time: previous?.time ?? "20:00",
    occurrenceNo: null,
    repeatType: previous?.repeatType ?? (frequency === "weekly" ? "weekly" : "daily"),
    weekdays: previous?.weekdays?.length ? previous.weekdays : [1],
    dayOfMonth: previous?.dayOfMonth ?? 1,
    month: previous?.month ?? 1,
    day: previous?.day ?? 1,
  };
}

type Props = {
  frequencyType: FrequencyType;
  /** 每日 N 次的 N；其余频率传 1 */
  target: number;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  reminders: ReminderDraft[];
  onChange: (next: ReminderDraft[]) => void;
  /** 服务端返回的提醒相关校验错误 */
  error?: string | null;
};

/**
 * 提醒配置编辑器。
 * - 每日 N 次：选提醒次数 k（1 ≤ k ≤ N）+ k 个时刻，第 i 个时刻对应第 i 次打卡；
 * - 周 / 月 / 年：选提醒频率（按天 / 按星期几 / 按每月几号 / 按每年几月几日）+ 时刻；
 * - 页面关闭 / 标签页休眠后提醒无法保证触发，文案里必须明确告知。
 */
export function ReminderEditor({
  frequencyType,
  target,
  enabled,
  onToggle,
  reminders,
  onChange,
  error,
}: Props) {
  const { t } = useI18n();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported" | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) {
      // 读取浏览器通知权限（外部系统状态），只在挂载时同步一次
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPermission("unsupported");
      return;
    }
    setPermission(Notification.permission);
  }, []);

  const isDaily = frequencyType === "daily";
  const rule = reminders[0];
  const invalidDateRisk =
    !isDaily &&
    rule != null &&
    hasInvalidDateRisk({
      repeatType: rule.repeatType,
      dayOfMonth: rule.dayOfMonth,
      month: rule.month,
      day: rule.day,
    });

  const updateRule = (patch: Partial<ReminderDraft>) => {
    if (!rule) return;
    onChange([{ ...rule, ...patch }]);
  };

  return (
    <div className="space-y-3 rounded-md border border-line bg-surface-muted/60 p-4">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => {
            const next = event.target.checked;
            onToggle(next);
            if (next && reminders.length === 0) {
              onChange(
                isDaily
                  ? buildDailyReminders(target, [])
                  : [createPeriodReminder(frequencyType)],
              );
            }
          }}
          className="mt-0.5 size-4 shrink-0 rounded-sm border border-line-strong accent-brand"
        />
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">{t("reminders.title")}</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
            {enabled ? t("reminders.enableHint") : t("reminders.disabledHint")}
          </span>
        </span>
      </label>

      {enabled ? (
        <div className="space-y-3 border-t border-line pt-3">
          {permission === "denied" ? (
            <Alert tone="warning">{t("reminders.permissionDenied")}</Alert>
          ) : permission === "unsupported" ? (
            <Alert tone="warning">{t("reminders.notSupported")}</Alert>
          ) : permission === "default" ? (
            <Alert tone="info">{t("reminders.permissionRequired")}</Alert>
          ) : null}

          {isDaily ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="reminder-count" className="block text-sm font-medium text-ink-soft">
                  {t("reminders.countLabel")}
                </label>
                <select
                  id="reminder-count"
                  value={reminders.length || 1}
                  onChange={(event) =>
                    onChange(buildDailyReminders(Number(event.target.value), reminders))
                  }
                  className="h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40"
                >
                  {Array.from({ length: Math.max(1, target) }, (_, index) => index + 1).map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-ink-muted">{t("reminders.countHint")}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {reminders.map((item, index) => (
                  <TimeField
                    key={index}
                    id={`reminder-time-${index}`}
                    label={
                      reminders.length === 1
                        ? t("reminders.timeLabelSingle")
                        : t("reminders.timeLabel", { index: index + 1 })
                    }
                    value={item.time}
                    invalid={item.time.length > 0 && !isValidTime(item.time)}
                    onChange={(time) => {
                      const next = reminders.slice();
                      next[index] = { ...item, time };
                      onChange(next);
                    }}
                  />
                ))}
              </div>
            </>
          ) : rule ? (
            <>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-ink-soft">
                  {t("reminders.repeatLabel")}
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {REPEAT_OPTIONS.map((option) => {
                    const active = rule.repeatType === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateRule({ repeatType: option.value })}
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

              {rule.repeatType === "weekly" ? (
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-ink-soft">{t("reminders.weekdays")}</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                      const active = rule.weekdays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            const next = active
                              ? rule.weekdays.filter((item) => item !== day)
                              : [...rule.weekdays, day].sort((a, b) => a - b);
                            updateRule({ weekdays: next });
                          }}
                          className={cn(
                            "min-w-11 rounded-sm border px-2 py-1.5 text-xs font-medium transition-colors",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                            active
                              ? "border-brand bg-brand-soft text-brand-ink"
                              : "border-line bg-surface text-ink-soft hover:border-line-strong",
                          )}
                        >
                          {t(WEEKDAY_KEYS[day])}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ) : null}

              {rule.repeatType === "monthly" ? (
                <NumberField
                  id="reminder-day-of-month"
                  label={t("reminders.dayOfMonth")}
                  value={rule.dayOfMonth}
                  min={1}
                  max={31}
                  onChange={(dayOfMonth) => updateRule({ dayOfMonth })}
                />
              ) : null}

              {rule.repeatType === "yearly" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="reminder-month" className="block text-sm font-medium text-ink-soft">
                      {t("reminders.month")}
                    </label>
                    <select
                      id="reminder-month"
                      value={rule.month}
                      onChange={(event) => updateRule({ month: Number(event.target.value) })}
                      className="h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40"
                    >
                      {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                        <option key={month} value={month}>
                          {month}
                        </option>
                      ))}
                    </select>
                  </div>
                  <NumberField
                    id="reminder-day"
                    label={t("reminders.day")}
                    value={rule.day}
                    min={1}
                    max={31}
                    onChange={(day) => updateRule({ day })}
                  />
                </div>
              ) : null}

              <TimeField
                id="reminder-time-period"
                label={t("reminders.timeLabelSingle")}
                value={rule.time}
                invalid={rule.time.length > 0 && !isValidTime(rule.time)}
                onChange={(time) => updateRule({ time })}
              />

              {invalidDateRisk ? <Alert tone="warning">{t("reminders.invalidDate")}</Alert> : null}
            </>
          ) : null}

          <p className="text-xs leading-relaxed text-ink-muted">{t("reminders.pageClosedHint")}</p>
          {error ? (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));

/**
 * 时刻选择器：原生 time 控件的下拉面板由浏览器绘制、无法定制样式，
 * 因此改用自绘面板（马卡龙配色），取值格式与语义不变（HH:mm）。
 */
function TimeField({
  id,
  label,
  value,
  invalid,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  /** 面板展开方向：下方空间不够时向上弹，避免被视口裁掉 */
  const [upward, setUpward] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // 打开时把已选的小时 / 分钟滚到列中间，避免用户自己翻找
  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelectorAll<HTMLElement>('[data-selected="true"]').forEach((node) => {
      const column = node.parentElement;
      if (!column) return;
      column.scrollTop = node.offsetTop - column.clientHeight / 2 + node.offsetHeight / 2;
    });
  }, [open]);

  const handleToggle = () => {
    if (!open) {
      const rect = boxRef.current?.getBoundingClientRect();
      setUpward(rect ? window.innerHeight - rect.bottom < 340 : false);
    }
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const safe = isValidTime(value) ? value : "08:00";
  const [hour, minute] = safe.split(":");

  return (
    <div className="space-y-1.5" ref={boxRef}>
      <label htmlFor={id} className="block text-sm font-medium text-ink-soft">
        {label}
      </label>

      <div className="relative">
        <button
          id={id}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={handleToggle}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-md border bg-surface px-3 text-left text-sm transition-colors",
            "focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
            invalid ? "border-danger" : "border-line hover:border-line-strong",
          )}
        >
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-[#a8e6cf] to-[#a8d8ea] text-[#22414c] shadow-[0_4px_10px_-6px_rgba(74,166,150,0.9)]"
            >
              <svg viewBox="0 0 20 20" className="size-3.5" fill="none">
                <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" />
                <path d="M10 6.4V10l2.7 1.9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <span className="font-semibold tabular-nums tracking-wide text-ink">{safe}</span>
          </span>
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            fill="none"
            className={cn("size-4 text-ink-muted transition-transform", open ? "rotate-180" : "")}
          >
            <path d="M6 8l4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {open ? (
          <div
            role="dialog"
            aria-label={label}
            className={cn(
              "absolute left-0 z-50 w-[19rem] max-w-full overflow-hidden rounded-2xl border border-[#ece4f8] bg-gradient-to-b from-white to-[#fbf8ff] p-3 shadow-[0_24px_64px_-28px_rgba(77,107,255,0.55)] dark:border-line dark:from-[#161e30] dark:to-[#131a29]",
              upward ? "bottom-[calc(100%+0.5rem)]" : "top-[calc(100%+0.5rem)]",
            )}
            ref={panelRef}
          >
            <div className="mb-2 flex items-center justify-between rounded-lg bg-[#f6f2ff] px-2.5 py-1.5 dark:bg-brand-soft">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                {t("reminders.timeLabelSingle")}
              </span>
              <span className="text-sm font-semibold tabular-nums text-brand-ink dark:text-brand">
                {safe}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div data-column="hour">
                <p className="mb-1 px-1 text-[11px] font-semibold tracking-wide text-ink-muted">HH</p>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1 [mask-image:linear-gradient(to_bottom,black_88%,transparent)]">
                  {HOURS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={item === hour}
                      data-selected={item === hour}
                      onClick={() => onChange(`${item}:${minute}`)}
                      className={cn(
                        "w-full rounded-lg px-2 py-1.5 text-center text-sm tabular-nums transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
                        item === hour
                          ? "bg-gradient-to-br from-[#a8e6cf] to-[#a8d8ea] font-semibold text-[#1f3b45] shadow-[0_6px_16px_-10px_rgba(74,166,150,0.9)]"
                          : "text-ink-soft hover:bg-[#eefaf5] dark:hover:bg-brand-soft",
                      )}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div data-column="minute">
                <p className="mb-1 px-1 text-[11px] font-semibold tracking-wide text-ink-muted">MM</p>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1 [mask-image:linear-gradient(to_bottom,black_88%,transparent)]">
                  {MINUTES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={item === minute}
                      data-selected={item === minute}
                      onClick={() => onChange(`${hour}:${item}`)}
                      className={cn(
                        "w-full rounded-lg px-2 py-1.5 text-center text-sm tabular-nums transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
                        item === minute
                          ? "bg-gradient-to-br from-[#cbb8ff] to-[#ffb3c1] font-semibold text-[#2b2140] shadow-[0_6px_16px_-10px_rgba(155,120,255,0.9)]"
                          : "text-ink-soft hover:bg-[#f7f1ff] dark:hover:bg-brand-soft",
                      )}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-2 flex justify-end border-t border-[#efe7fb] pt-2 dark:border-line">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-gradient-to-r from-[#a8e6cf] to-[#cbb8ff] px-3 py-1.5 text-xs font-semibold text-[#22303f] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                {t("common.done")}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {invalid ? (
        <p role="alert" className="text-xs text-danger">
          {t("validation.reminderTimeInvalid")}
        </p>
      ) : null}
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink-soft">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, Math.trunc(next))));
        }}
        className="h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40"
      />
    </div>
  );
}
