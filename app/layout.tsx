import type { Metadata } from "next";

import { resolveLocale } from "@/lib/i18n/server";
import { localeLabels } from "@/lib/i18n/config";
import { APP_NAME } from "@/lib/env";
import { ThemeScript } from "@/components/features/theme-script";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { ToastProvider } from "@/components/ui/toast";
import { I18nProvider } from "@/lib/i18n/provider";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: APP_NAME,
    template: `%s · ${APP_NAME}`,
  },
  description: "Web habit tracker with multi-language UI and browser reminders.",
  applicationName: APP_NAME,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // 语言在服务端解析（Cookie → profiles.language → 浏览器语言 → 简体中文），
  // 保证首屏 HTML 的 lang 属性与文案语言一致，避免闪烁。
  const locale = await resolveLocale();

  return (
    <html lang={localeLabels[locale].htmlLang} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-dvh antialiased">
        <I18nProvider initialLocale={locale}>
          <ToastProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
