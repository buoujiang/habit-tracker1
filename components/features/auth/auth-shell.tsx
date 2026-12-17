import Link from "next/link";

import { LanguageSwitcher } from "@/components/features/language-switcher";
import { APP_NAME } from "@/lib/env";
import { getTranslator } from "@/lib/i18n/server";

function LogoMark() {
  return (
    <span className="brand-gradient grid size-8 place-items-center rounded-md shadow-card">
      <svg viewBox="0 0 20 20" className="size-4 text-white" fill="none" aria-hidden="true">
        <path
          d="M4.2 10.6l3.6 3.6L15.8 6"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** 登录 / 注册共用外壳：桌面端左侧品牌介绍，右侧表单卡片 */
export async function AuthShell({
  title,
  subtitle,
  notice,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  notice?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const t = await getTranslator();
  const highlights = [t("auth.highlight1"), t("auth.highlight2"), t("auth.highlight3")];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <LogoMark />
          <span className="text-sm font-semibold tracking-tight text-ink">{APP_NAME}</span>
        </Link>
        <LanguageSwitcher />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
        <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.05fr_minmax(0,26rem)]">
          <section className="hidden lg:block">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1 text-xs text-ink-soft">
              <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
              {t("app.description")}
            </p>
            <h2 className="mt-5 text-3xl font-semibold leading-tight tracking-tight text-ink">
              {t("app.tagline")}
            </h2>
            <ul className="mt-6 space-y-3">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-ink-soft">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-ink">
                    <svg viewBox="0 0 20 20" className="size-3" fill="none" aria-hidden="true">
                      <path
                        d="M4.5 10.5l3.2 3.2 7.8-8"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="glass rounded-lg p-6 shadow-card sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
            <p className="mt-1.5 text-sm text-ink-soft">{subtitle}</p>
            {notice ? <div className="mt-4">{notice}</div> : null}
            <div className="mt-6">{children}</div>
            {footer ? (
              <div className="mt-6 border-t border-line pt-4 text-sm text-ink-soft">{footer}</div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
