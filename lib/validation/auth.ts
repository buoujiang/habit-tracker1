/** 表单校验（登录 / 注册）。返回 i18n 键，由调用方翻译成当前语言文案。 */

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_MIN_LENGTH = 8;

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return "validation.emailRequired";
  if (!EMAIL_PATTERN.test(email)) return "validation.emailInvalid";
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "validation.passwordRequired";
  if (value.length < PASSWORD_MIN_LENGTH) return "validation.passwordTooShort";
  return null;
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
  if (!confirmPassword) return "validation.passwordRequired";
  if (password !== confirmPassword) return "validation.passwordMismatch";
  return null;
}

/** 只允许站内相对路径，防止被构造成开放重定向 */
export function safeNextPath(next: string | undefined | null): string {
  if (!next) return "/dashboard";
  if (!next.startsWith("/") || next.startsWith("//")) return "/dashboard";
  return next;
}
