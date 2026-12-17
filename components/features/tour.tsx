"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { setOnboardingState } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/provider";
import { TOUR_START_EVENT, TOUR_STEPS, TOUR_STORAGE_KEY } from "@/lib/tour";

type Rect = { top: number; left: number; width: number; height: number };

/**
 * 新手引导：自建高亮遮罩 + 气泡卡片。
 * - 首次登录自动弹出（profiles 未完成 + 本地未标记）
 * - 下一步 / 跳过 / 不再提示
 * - 设置页可通过事件随时重看
 * 跳过只关闭本次（刷新后仍会再次自动弹出）；「不再提示」写入资料与本地缓存，永久关闭。
 */
export function Tour({ autoStart }: { autoStart: boolean }) {
  const { t } = useI18n();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);

  const readStored = (): string | null => {
    try {
      return window.localStorage.getItem(TOUR_STORAGE_KEY);
    } catch {
      return null;
    }
  };

  const writeStored = (value: string) => {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, value);
    } catch {
      // 隐私模式下不可写，忽略即可
    }
  };

  useEffect(() => {
    if (!autoStart) return;
    const stored = readStored();
    if (stored === "done" || stored === "skipped") return;

    // 等页面渲染稳定（尤其是锚点元素）后再弹出，避免气泡飘到错误位置
    const timer = window.setTimeout(() => {
      setIndex(0);
      setOpen(true);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [autoStart]);

  useEffect(() => {
    const handler = () => {
      setIndex(0);
      setOpen(true);
    };
    window.addEventListener(TOUR_START_EVENT, handler);
    return () => window.removeEventListener(TOUR_START_EVENT, handler);
  }, []);

  const measure = useCallback(() => {
    const step = TOUR_STEPS[index];
    if (!step) return;
    const el = document.querySelector(step.target);
    if (!el) {
      setRect(null);
      return;
    }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const box = el.getBoundingClientRect();
    setRect({ top: box.top, left: box.left, width: box.width, height: box.height });
  }, [index]);

  useEffect(() => {
    if (!open) return;
    // 用 rAF 延后到下一帧再测量，避免在 effect 里同步触发状态更新
    const frame = window.requestAnimationFrame(measure);
    // 平滑滚动结束后再量一次，保证高亮框贴合目标
    const timer = window.setTimeout(measure, 340);
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [open, measure]);

  // 气泡定位直接写样式，避免「测量 → setState → 重排」的循环
  useLayoutEffect(() => {
    const el = bubbleRef.current;
    if (!el || !open) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;
    const width = Math.min(340, vw - pad * 2);
    el.style.width = `${width}px`;
    const height = el.offsetHeight;

    if (!rect) {
      el.style.left = `${Math.max(pad, (vw - width) / 2)}px`;
      el.style.top = `${Math.max(pad, (vh - height) / 2)}px`;
      return;
    }

    const left = Math.min(Math.max(pad, rect.left + rect.width / 2 - width / 2), vw - width - pad);
    const below = rect.top + rect.height + 12;
    const top = below + height <= vh - pad ? below : Math.max(pad, rect.top - height - 12);
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [rect, index, open]);

  const finish = () => {
    writeStored("done");
    void setOnboardingState("done");
    setOpen(false);
    router.refresh();
  };

  const never = () => {
    writeStored("skipped");
    void setOnboardingState("skipped");
    setOpen(false);
    router.refresh();
  };

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  if (!open) return null;

  const step = TOUR_STEPS[index];
  const isLast = index === TOUR_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[70]">
      {/* 遮罩：拦截点击，避免引导过程中误操作 */}
      <button
        type="button"
        aria-label={t("common.close")}
        onClick={close}
        className="absolute inset-0 h-full w-full cursor-default bg-black/55"
      />

      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-md ring-2 ring-brand transition-all duration-200"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            boxShadow: "0 0 0 8px rgba(77,107,255,0.25)",
          }}
        />
      ) : null}

      <div
        ref={bubbleRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="animate-pop-in absolute rounded-lg border border-line bg-surface p-4 shadow-float"
      >
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
          {t("tour.stepOf", { current: index + 1, total: TOUR_STEPS.length })}
        </p>
        <h2 id="tour-title" className="mt-1 text-base font-semibold text-ink">
          {t(step.titleKey)}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{t(step.bodyKey)}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={close}>
            {t("tour.skip")}
          </Button>
          <Button variant="ghost" size="sm" className="text-ink-muted" onClick={never}>
            {t("tour.never")}
          </Button>
          <div className="ml-auto flex items-center gap-2">
            {index > 0 ? (
              <Button variant="secondary" size="sm" onClick={() => setIndex(index - 1)}>
                {t("tour.prev")}
              </Button>
            ) : null}
            <Button size="sm" onClick={() => (isLast ? finish() : setIndex(index + 1))}>
              {isLast ? t("tour.done") : t("tour.next")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
