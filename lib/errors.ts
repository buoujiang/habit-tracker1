/**
 * 错误码 → 友好提示 的统一映射表
 * 约束：
 * 1. 面向用户的文案全部走 i18n 键（errors.*），绝不外露英文报错、SQL 语句、堆栈、错误码原文。
 * 2. 所有 catch 分支统一调用 resolveErrorCode() 拿到错误码，再用 t(ERROR_I18N_KEY[code]) 取文案。
 */

export type ErrorCode =
  | "NETWORK"
  | "TIMEOUT"
  | "PERMISSION"
  | "DUPLICATE"
  | "NOT_FOUND"
  | "CONFIG_MISSING"
  | "EMAIL_ALREADY_REGISTERED"
  | "EMAIL_NOT_REGISTERED"
  | "EMAIL_NOT_CONFIRMED"
  | "INVALID_CREDENTIALS"
  | "WRONG_PASSWORD"
  | "SESSION_EXPIRED"
  | "RATE_LIMITED"
  | "WEAK_PASSWORD"
  | "INVALID_EMAIL"
  | "GENERIC";

/** 错误码 → i18n 键（文案在 locales/*.json 的 errors 段） */
export const ERROR_I18N_KEY: Record<ErrorCode, string> = {
  NETWORK: "errors.network",
  TIMEOUT: "errors.timeout",
  PERMISSION: "errors.permission",
  DUPLICATE: "errors.duplicate",
  NOT_FOUND: "errors.notFound",
  CONFIG_MISSING: "errors.configMissing",
  EMAIL_ALREADY_REGISTERED: "errors.emailAlreadyRegistered",
  EMAIL_NOT_REGISTERED: "errors.emailNotRegistered",
  EMAIL_NOT_CONFIRMED: "errors.emailNotConfirmed",
  INVALID_CREDENTIALS: "errors.invalidCredentials",
  WRONG_PASSWORD: "errors.wrongPassword",
  SESSION_EXPIRED: "errors.sessionExpired",
  RATE_LIMITED: "errors.rateLimited",
  WEAK_PASSWORD: "errors.weakPassword",
  INVALID_EMAIL: "errors.invalidEmail",
  GENERIC: "errors.generic",
};

/** 应用内部主动抛出的业务错误，携带稳定错误码 */
export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message?: string) {
    super(message ?? code);
    this.name = "AppError";
    this.code = code;
  }
}

type ErrorLike = {
  code?: unknown;
  status?: unknown;
  message?: unknown;
  name?: unknown;
  error_code?: unknown;
  cause?: unknown;
};

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * 把任意异常解析成稳定的错误码。
 * 顺序很重要：先看结构化 code，再看 HTTP 状态，最后才做文案兜底匹配。
 */
export function resolveErrorCode(error: unknown): ErrorCode {
  if (!error) return "GENERIC";

  const err = error as ErrorLike;
  const code = asString(err.code);
  const name = asString(err.name);
  const message = asString(err.message);
  const status = typeof err.status === "number" ? err.status : 0;
  const lower = message.toLowerCase();

  // 1. 环境变量缺失（自定义错误）
  if (code === "CONFIG_MISSING" || lower.includes("supabase 未配置")) {
    return "CONFIG_MISSING";
  }

  // 2. Postgres / PostgREST 错误码
  if (code === "42501") return "PERMISSION"; // 行级安全策略拒绝
  if (code === "23505") return "DUPLICATE"; // 唯一约束冲突
  if (code === "23503") return "NOT_FOUND"; // 外键指向的数据已不存在
  if (code === "PGRST116") return "NOT_FOUND"; // 查询结果为空
  if (code === "PGRST301" || code === "PGRST302") return "SESSION_EXPIRED";

  // 3. Supabase Auth 错误码
  if (code === "invalid_credentials" || code === "invalid_grant") return "INVALID_CREDENTIALS";
  if (code === "email_not_confirmed") return "EMAIL_NOT_CONFIRMED";
  if (code === "user_already_exists" || code === "email_exists") return "EMAIL_ALREADY_REGISTERED";
  if (code === "weak_password") return "WEAK_PASSWORD";
  if (code === "email_address_invalid" || code === "validation_failed") return "INVALID_EMAIL";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
    return "RATE_LIMITED";
  }
  if (code === "session_not_found" || code === "refresh_token_not_found") return "SESSION_EXPIRED";

  // 4. 网络类错误（断网、DNS 失败、跨域被拦）
  if (
    name === "AuthRetryableFetchError" ||
    name === "TypeError" ||
    lower.includes("failed to fetch") ||
    lower.includes("fetch failed") ||
    lower.includes("networkerror") ||
    lower.includes("network request failed") ||
    lower.includes("load failed")
  ) {
    return "NETWORK";
  }

  // 5. 超时
  if (name === "AbortError" || lower.includes("timeout") || lower.includes("timed out")) {
    return "TIMEOUT";
  }

  // 6. HTTP 状态兜底
  if (status === 401) return "INVALID_CREDENTIALS";
  if (status === 403) return "PERMISSION";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "DUPLICATE";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "NETWORK";

  // 7. 会话失效文案兜底
  if (lower.includes("jwt expired") || lower.includes("invalid jwt")) return "SESSION_EXPIRED";
  if (lower.includes("row-level security")) return "PERMISSION";

  return "GENERIC";
}

/** 统一记录到控制台（只记录原始错误，供开发排查，不展示给用户） */
export function logError(scope: string, error: unknown): void {
  console.error(`[${scope}]`, error);
}
