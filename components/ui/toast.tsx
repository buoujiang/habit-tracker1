"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/i18n/provider";

export type ToastTone = "success" | "info" | "warning" | "error";

export type ToastAction = { label: string; onClick: () => void };

export type ToastOptions = {
  description?: string;
  /** 操作按钮，例如「重试」 */
  action?: ToastAction;
  /** 0 表示不自动关闭 */
  duration?: number;
  /** 相同 key 的提示会替换旧提示，避免连续点击刷屏 */
  key?: string;
};

type ToastItem = {
  id: string;
  tone: ToastTone;
  message: string;
  description?: string;
  action?: ToastAction;
};

type ToastApi = {
  push: (tone: ToastTone, message: string, options?: ToastOptions) => string;
  success: (message: string, options?: ToastOptions) => string;
  info: (message: string, options?: ToastOptions) => string;
  warning: (message: string, options?: ToastOptions) => string;
  error: (message: string, options?: ToastOptions) => string;
  dismiss: (id: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const DEFAULT_DURATION: Record<ToastTone, number> = {
  success: 3200,
  info: 3600,
  warning: 5000,
  error: 5000,
};

const toneBarClass: Record<ToastTone, string> = {
  success: "bg-success",
  info: "bg-info",
  warning: "bg-warning",
  error: "bg-danger",
};

let seq = 0;
function nextId(): string {
  seq += 1;
  return `toast-${Date.now()}-${seq}`;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const keyMap = useRef<Map<string, string>>(new Map());

  const dismiss = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string, options?: ToastOptions) => {
      // 同 key 的旧提示先移除，保证界面不堆叠重复信息
      if (options?.key) {
        const previousId = keyMap.current.get(options.key);
        if (previousId) dismiss(previousId);
      }

      const id = nextId();
      if (options?.key) keyMap.current.set(options.key, id);

      const item: ToastItem = {
        id,
        tone,
        message,
        description: options?.description,
        action: options?.action,
      };
      setItems((current) => [...current.slice(-3), item]);

      const duration = options?.duration ?? DEFAULT_DURATION[tone];
      if (duration > 0) {
        const timer = setTimeout(() => dismiss(id), duration);
        timers.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      push,
      success: (message, options) => push("success", message, options),
      info: (message, options) => push("info", message, options),
      warning: (message, options) => push("warning", message, options),
      error: (message, options) => push("error", message, options),
      dismiss,
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-3 top-3 z-[80] flex transform-gpu flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:top-4 sm:w-[26rem]"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.tone === "error" ? "alert" : "status"}
            className="animate-toast-in pointer-events-auto flex gap-3 overflow-hidden rounded-md border border-line bg-surface p-3 shadow-float"
          >
            <span className={cn("w-1 shrink-0 rounded-full", toneBarClass[item.tone])} aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-medium text-ink">{item.message}</p>
              {item.description ? (
                <p className="text-xs leading-relaxed text-ink-soft">{item.description}</p>
              ) : null}
              {item.action ? (
                <button
                  type="button"
                  onClick={() => {
                    item.action?.onClick();
                    dismiss(item.id);
                  }}
                  className="mt-1 rounded-sm text-xs font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
                >
                  {item.action.label}
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label={t("common.close")}
              className="grid size-7 shrink-0 place-items-center rounded-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              <svg viewBox="0 0 20 20" className="size-3.5" fill="none" aria-hidden="true">
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside <ToastProvider>");
  return context;
}
