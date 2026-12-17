"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/i18n/provider";

export type ConfirmTone = "info" | "success" | "warning" | "danger";

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  /** 语义色：删除类操作用 danger，影响提示条与确认按钮 */
  tone?: ConfirmTone;
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

const barClass: Record<ConfirmTone, string> = {
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/** 全局确认弹窗：await 用法，返回用户是否确认 */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  const confirm = useCallback<ConfirmFn>((next) => {
    return new Promise<boolean>((resolve) => {
      // 若已有未关闭的弹窗，先把上一次当作取消处理，避免 Promise 悬空
      resolverRef.current?.(false);
      resolverRef.current = resolve;
      setOptions(next);
    });
  }, []);

  const close = useCallback((value: boolean) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setOptions(null);
  }, []);

  // Esc 关闭 + 打开时锁定页面滚动 + 自动聚焦到「取消」，避免误触危险操作
  useEffect(() => {
    if (!options) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKeyDown);

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => cancelRef.current?.focus(), 30);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = originalOverflow;
      clearTimeout(timer);
    };
  }, [options, close]);

  const tone = options?.tone ?? "info";

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options ? (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-4 backdrop-blur-sm sm:items-center"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby={options.description ? "confirm-dialog-desc" : undefined}
            className="animate-pop-in w-full max-w-md overflow-hidden rounded-lg border border-line bg-surface shadow-float"
          >
            <div className={cn("h-1 w-full", barClass[tone])} aria-hidden="true" />
            <div className="space-y-3 p-5">
              <h2 id="confirm-dialog-title" className="text-base font-semibold text-ink">
                {options.title}
              </h2>
              {options.description ? (
                <p id="confirm-dialog-desc" className="text-sm leading-relaxed text-ink-soft">
                  {options.description}
                </p>
              ) : null}
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button ref={cancelRef} variant="secondary" onClick={() => close(false)}>
                  {options.cancelText ?? t("common.cancel")}
                </Button>
                <Button
                  variant={tone === "danger" ? "danger" : "primary"}
                  onClick={() => close(true)}
                >
                  {options.confirmText ?? t("common.confirm")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return context;
}
