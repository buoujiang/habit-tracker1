import { cn } from "@/lib/cn";

export type AlertTone = "info" | "success" | "warning" | "danger";

const toneClass: Record<AlertTone, string> = {
  info: "border-info/30 bg-info/10 text-ink",
  success: "border-success/30 bg-success/10 text-ink",
  warning: "border-warning/30 bg-warning/10 text-ink",
  danger: "border-danger/30 bg-danger/10 text-ink",
};

const dotClass: Record<AlertTone, string> = {
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/** 页面内联提示条：用于会话过期、配置缺失、表单整体错误等场景 */
export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-md border p-3 text-sm animate-fade-in", toneClass[tone], className)}
    >
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", dotClass[tone])} aria-hidden="true" />
      <div className="space-y-1">
        {title ? <p className="font-medium text-ink">{title}</p> : null}
        {children ? <div className="text-ink-soft">{children}</div> : null}
      </div>
    </div>
  );
}
