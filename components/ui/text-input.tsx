"use client";

import { useId } from "react";

import { cn } from "@/lib/cn";

export type TextInputProps = Omit<React.ComponentProps<"input">, "id"> & {
  label: string;
  error?: string | null;
  hint?: string;
  id?: string;
};

/** 带标签、错误态（红框 + 说明文字）、无障碍属性的输入框 */
export function TextInput({
  label,
  error,
  hint,
  id,
  className,
  required,
  ...rest
}: TextInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-ink-soft">
        {label}
        {required ? (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <input
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-11 w-full rounded-md border bg-surface px-3 text-sm text-ink transition-colors",
          "placeholder:text-ink-muted",
          "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40",
          "disabled:cursor-not-allowed disabled:opacity-60",
          error ? "border-danger" : "border-line hover:border-line-strong",
          className,
        )}
        {...rest}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
