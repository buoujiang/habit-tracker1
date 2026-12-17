"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { checkIn } from "@/actions/checkins";
import { useToast } from "@/components/ui/toast";
import { daysInMonthOf, timeInTimeZone, todayInTimeZone, weekdayIndex } from "@/lib/dates";
import type { SchedulerRule } from "@/lib/data/workspace";
import { useI18n } from "@/lib/i18n/provider";

/** 同一条提醒规则同一天最多触发一次；键里带日期，跨天自动失效 */
const STORAGE_PREFIX = "habitflow.reminder";

function hasFired(ruleId: string, date: string): boolean {
  try {
    return window.localStorage.getItem(`${STORAGE_PREFIX}.${ruleId}.${date}`) === "1";
  } catch {
    return false;
  }
}

function markFired(ruleId: string, date: string): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}.${ruleId}.${date}`, "1");
  } catch {
    // 隐私模式下写不进去时，退化为「本次会话内不重复」
  }
}

/** 该规则今天是否命中（星期几 / 每月几号 / 每年几月几日 / 每天） */
function matchesToday(rule: SchedulerRule, date: string): boolean {
  const dayOfMonth = Number(date.slice(8, 10));
  const month = Number(date.slice(5, 7));

  if (rule.repeatType === "weekly") {
    return (rule.weekdays ?? []).includes(weekdayIndex(date));
  }
  if (rule.repeatType === "monthly") {
    if (!rule.dayOfMonth) return false;
    // 每月 31 号遇到小月不会触发（dayOfMonth 超过当月天数时自然不匹配）
    if (rule.dayOfMonth > daysInMonthOf(date)) return false;
    return rule.dayOfMonth === dayOfMonth;
  }
  if (rule.repeatType === "yearly") {
    if (!rule.month || !rule.day) return false;
    if (rule.month !== month) return false;
    if (rule.day > daysInMonthOf(date)) return false;
    return rule.day === dayOfMonth;
  }
  return true;
}

/** 该次（或该周期）是否已经达标：达标就不打扰 */
function isSatisfied(rule: SchedulerRule): boolean {
  if (rule.occurrenceNo != null) return rule.todayCount >= rule.occurrenceNo;
  if (rule.periodTarget > 0) return rule.periodDone >= rule.periodTarget;
  return rule.completedToday;
}

/**
 * 浏览器提醒调度器。
 * 实现边界（与需求一致，不做后端推送 / 短信 / 邮件）：
 * - Web Notification + 页面定时器（30s 轮询一次，只在页面可见时触发）；
 * - 到达提醒时刻先判断该次 / 该周期是否已达标，已达标不打扰；
 * - 同一条规则同一天最多触发一次；
 * - 页面关闭或标签页休眠后无法保证触发，文案里已明确告知。
 */
export function ReminderScheduler({ rules, timeZone }: { rules: SchedulerRule[]; timeZone: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();

  // 规则随数据刷新变化，但不想因此重建定时器
  const rulesRef = useRef(rules);
  useEffect(() => {
    rulesRef.current = rules;
  }, [rules]);

  useEffect(() => {
    if (rules.length === 0) return;

    const showReminder = (rule: SchedulerRule, date: string) => {
      markFired(rule.ruleId, date);

      const body =
        rule.occurrenceNo != null
          ? t("reminders.notifyOccurrence", { index: rule.occurrenceNo })
          : t("reminders.notifyPeriod");

      // 浏览器通知：只有拿到权限才推送，否则给出通俗引导
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          const notification = new Notification(`${rule.habitName} · ${t("reminders.title")}`, {
            body,
            tag: `habitflow-${rule.ruleId}-${date}`,
          });
          notification.onclick = () => {
            window.focus();
            notification.close();
          };
        } catch (error) {
          console.error("[reminder] notification failed", error);
        }
      } else {
        const denied =
          typeof Notification !== "undefined" && Notification.permission === "denied";
        toast.info(denied ? t("reminders.permissionDenied") : t("reminders.permissionRequired"), {
          key: "reminder-permission",
          duration: 6000,
        });
      }

      // 页面内提示：无论通知权限如何都要给，避免用户错过
      toast.warning(`${rule.habitName} · ${t("reminders.title")}`, {
        key: `reminder-${rule.ruleId}`,
        description: body,
        duration: 0,
        action: {
          label: t("habits.checkIn"),
          onClick: () => {
            void checkIn(rule.habitId).then(() => router.refresh());
          },
        },
      });
    };

    const tick = () => {
      // 标签页休眠 / 后台时不跑，避免堆积一堆过期提醒
      if (document.visibilityState !== "visible") return;

      const now = new Date();
      const date = todayInTimeZone(timeZone, now);
      const time = timeInTimeZone(timeZone, now);

      for (const rule of rulesRef.current) {
        if (rule.time !== time) continue;
        if (!matchesToday(rule, date)) continue;
        if (hasFired(rule.ruleId, date)) continue;

        if (isSatisfied(rule)) {
          // 已达标不打扰，但仍然标记，避免反复判定
          markFired(rule.ruleId, date);
          continue;
        }

        showReminder(rule, date);
      }
    };

    tick();
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
    // t / toast 变化（切换语言）时重建，保证通知文案跟随当前语言
  }, [rules.length, timeZone, t, toast, router]);

  return null;
}
