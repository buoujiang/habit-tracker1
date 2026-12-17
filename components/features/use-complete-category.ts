"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { completeCategory } from "@/actions/checkins";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/provider";

/**
 * 「一键完成」的统一交互：分类页与看板共用同一套提示口径。
 * 返回值一律按记录条数统计：成功 N 条 / 跳过 M 条 / 失败 K 条。
 */
export function useCompleteCategory() {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const refresh = () => startTransition(() => router.refresh());

  const run = async (categoryId: string) => {
    if (loadingId) return;
    setLoadingId(categoryId);

    try {
      const result = await completeCategory(categoryId);

      if (!result.ok) {
        toast.error(result.message, {
          action: { label: t("common.retry"), onClick: () => void run(categoryId) },
        });
        return;
      }

      const { success, skipped, failed, empty } = result.data;

      if (empty) {
        toast.warning(t("categories.noHabits"));
        return;
      }

      if (failed > 0) {
        // 部分失败不静默：给出条数并要求用户确认后重试
        toast.warning(t("dashboard.completeAllPartial", { success, skipped, failed }), {
          duration: 0,
          action: { label: t("dashboard.retry"), onClick: () => void run(categoryId) },
        });
        refresh();
        return;
      }

      if (success === 0) {
        toast.info(t("dashboard.completeAllNothing"));
        return;
      }

      toast.success(t("dashboard.completeAllSuccess", { count: success }), {
        description: skipped > 0 ? t("dashboard.completeAllSkipped", { count: skipped }) : undefined,
      });
      refresh();
    } catch (error) {
      console.error("[complete-category] failed", error);
      toast.error(t("errors.generic"), {
        action: { label: t("common.retry"), onClick: () => void run(categoryId) },
      });
    } finally {
      setLoadingId(null);
    }
  };

  return { run, loadingId };
}
