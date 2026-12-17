import Link from "next/link";

import { getTranslator } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getTranslator();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-5xl font-semibold tracking-tight text-brand">404</p>
      <p className="text-base font-medium text-ink">{t("errors.pageNotFound")}</p>
      <Link
        href="/dashboard"
        className="mt-2 rounded-md brand-gradient px-4 py-2 text-sm font-medium text-white shadow-card"
      >
        {t("nav.dashboard")}
      </Link>
    </div>
  );
}
