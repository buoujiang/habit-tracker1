"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { signOut } from "@/actions/auth";
import { updateTimezone } from "@/actions/profile";
import { ThemeToggle } from "@/components/features/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { FALLBACK_TIME_ZONE, PRIORITY_TIME_ZONES } from "@/lib/dates";
import { localeLabels, locales, type Locale } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/provider";
import { TOUR_START_EVENT } from "@/lib/tour";

/** Intl.supportedValuesOf 不可用时的兜底列表（常见时区） */
const FALLBACK_ZONE_LIST = [
  FALLBACK_TIME_ZONE,
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Singapore",
  "Asia/Bangkok",
  "Asia/Kolkata",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Moscow",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

const AUTO_VALUE = "__auto";

/**
 * 设置页：功能演示 / 通知权限 / 时区 / 语言与主题 / 账号。
 * 时区切换必须二次确认，并明确告知「只影响此后的写入与今天判定，不回改历史」。
 */
export function SettingsView({
  email,
  profileTimezone,
}: {
  email: string;
  profileTimezone: string | null;
}) {
  const { locale, setLocale, t } = useI18n();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [selected, setSelected] = useState(profileTimezone ?? AUTO_VALUE);
  const [savingZone, setSavingZone] = useState(false);
  const [browserZone, setBrowserZone] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported" | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    // 浏览器时区与通知权限只能挂载后读取（服务端无法预知），同步一次外部状态
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBrowserZone(Intl.DateTimeFormat().resolvedOptions().timeZone || null);
    } catch {
      setBrowserZone(null);
    }
    if (typeof Notification === "undefined") setPermission("unsupported");
    else setPermission(Notification.permission);
  }, []);

  // 优先展示 Asia/Shanghai、Asia/Tokyo，其余从标准时区列表补齐
  const zones = useMemo(() => {
    let supported: string[] = [];
    try {
      const api = (
        Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
      ).supportedValuesOf;
      const list = typeof api === "function" ? api("timeZone") : [];
      if (Array.isArray(list) && list.length > 0) supported = list;
    } catch {
      supported = [];
    }
    const merged = [...PRIORITY_TIME_ZONES, ...supported, ...FALLBACK_ZONE_LIST];
    return [...new Set(merged)];
  }, []);

  const effectiveZone = profileTimezone ?? browserZone ?? FALLBACK_TIME_ZONE;

  async function handleTimezoneChange(next: string) {
    if (next === selected) return;
    const previous = selected;
    setSelected(next);

    const accepted = await confirm({
      title: t("settings.timezoneChangeTitle"),
      description: t("settings.timezoneChangeDesc"),
      confirmText: t("common.confirm"),
      tone: "warning",
    });
    if (!accepted) {
      setSelected(previous);
      return;
    }

    setSavingZone(true);
    try {
      const value = next === AUTO_VALUE ? null : next;
      const result = await updateTimezone(value);
      if (!result.ok) {
        setSelected(previous);
        toast.error(result.message);
        return;
      }
      toast.success(
        t("settings.timezoneChanged", {
          timezone: value ?? browserZone ?? FALLBACK_TIME_ZONE,
        }),
      );
      startTransition(() => router.refresh());
    } catch (error) {
      console.error("[settings] timezone failed", error);
      setSelected(previous);
      toast.error(t("errors.generic"));
    } finally {
      setSavingZone(false);
    }
  }

  async function handleGrantPermission() {
    if (typeof Notification === "undefined") {
      toast.warning(t("settings.notificationUnsupported"));
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") toast.success(t("settings.notificationGranted"));
      else if (result === "denied") toast.error(t("settings.notificationDenied"));
    } catch (error) {
      console.error("[settings] notification permission failed", error);
      toast.error(t("errors.generic"));
    }
  }

  async function handleLogout() {
    if (loggingOut) return;
    const accepted = await confirm({
      title: t("settings.logoutConfirmTitle"),
      description: t("settings.logoutConfirmDesc"),
      confirmText: t("common.logout"),
      tone: "warning",
    });
    if (!accepted) return;

    setLoggingOut(true);
    try {
      await signOut();
    } catch (error) {
      console.error("[settings] logout failed", error);
      toast.error(t("errors.generic"));
      setLoggingOut(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
          {t("nav.settings")}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{t("settings.title")}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t("settings.subtitle")}</p>
      </div>

      <Card className="space-y-3 p-5">
        <div>
          <p className="text-sm font-semibold text-ink">{t("settings.tourTitle")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{t("settings.tourDesc")}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => window.dispatchEvent(new Event(TOUR_START_EVENT))}
        >
          {t("settings.replayTour")}
        </Button>
      </Card>

      <Card className="space-y-3 p-5">
        <div>
          <p className="text-sm font-semibold text-ink">{t("settings.notificationTitle")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
            {t("settings.notificationDesc")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-sm bg-surface-muted px-2 py-1 text-xs text-ink-soft">
            {permission === "granted"
              ? t("settings.notificationGranted")
              : permission === "denied"
                ? t("settings.notificationDenied")
                : permission === "unsupported"
                  ? t("settings.notificationUnsupported")
                  : t("reminders.permissionRequired")}
          </span>
          <Button variant="secondary" size="sm" onClick={() => void handleGrantPermission()}>
            {t("settings.notificationGrant")}
          </Button>
        </div>
        <p className="text-xs leading-relaxed text-ink-muted">{t("reminders.pageClosedHint")}</p>
      </Card>

      <Card className="space-y-3 p-5" data-tour="settings-timezone">
        <div>
          <p className="text-sm font-semibold text-ink">{t("settings.timezoneTitle")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{t("settings.timezoneDesc")}</p>
        </div>

        <select
          aria-label={t("settings.timezoneTitle")}
          value={selected}
          disabled={savingZone}
          onChange={(event) => void handleTimezoneChange(event.target.value)}
          className="h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40 disabled:opacity-60"
        >
          <option value={AUTO_VALUE}>
            {t("settings.timezoneAuto")}
            {browserZone ? ` · ${browserZone}` : ""}
          </option>
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>

        <p className="text-xs font-medium text-ink-soft">
          {t("settings.timezoneTitle")}: {effectiveZone}
          {savingZone ? ` · ${t("settings.saving")}` : ""}
        </p>
        <p className="rounded-md border border-warning/30 bg-warning/10 p-2.5 text-xs leading-relaxed text-ink-soft">
          {t("settings.timezoneHint")}
        </p>
      </Card>

      <Card className="space-y-3 p-5">
        <div>
          <p className="text-sm font-semibold text-ink">{t("settings.languageTitle")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
            {t("settings.languageDesc")}
          </p>
        </div>

        <select
          aria-label={t("settings.languageTitle")}
          value={locale}
          onChange={(event) => setLocale(event.target.value as Locale)}
          className="h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40"
        >
          {locales.map((item) => (
            <option key={item} value={item}>
              {localeLabels[item].native}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{t("settings.themeTitle")}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{t("settings.themeDesc")}</p>
          </div>
          <ThemeToggle />
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <div>
          <p className="text-sm font-semibold text-ink">{t("settings.accountTitle")}</p>
          <p className="mt-0.5 break-all text-xs text-ink-soft">
            {t("common.signedInAs")}: {email}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={loggingOut}
          loadingText={t("common.loggingOut")}
          onClick={() => void handleLogout()}
        >
          {t("common.logout")}
        </Button>
      </Card>
    </div>
  );
}
