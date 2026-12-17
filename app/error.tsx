"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/provider";

/** 未捕获异常兜底：展示通俗文案 + 重试，同时把原始错误记录到控制台便于排查 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    console.error("[unhandled error]", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <Card className="w-full max-w-md p-6 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-danger/12 text-danger">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
            <path d="M12 8v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="12" cy="16.4" r="1" fill="currentColor" />
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </div>
        <h1 className="mt-4 text-lg font-semibold text-ink">{t("errors.generic")}</h1>
        <p className="mt-1.5 text-sm text-ink-soft">{t("errors.timeout")}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button onClick={reset}>{t("common.retry")}</Button>
        </div>
      </Card>
    </div>
  );
}
