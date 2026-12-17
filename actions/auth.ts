"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { isSupabaseConfigured } from "@/lib/env";
import { ERROR_I18N_KEY, logError, resolveErrorCode, type ErrorCode } from "@/lib/errors";
import { getTranslator } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  validateConfirmPassword,
  validateEmail,
  validatePassword,
} from "@/lib/validation/auth";

export type AuthField = "email" | "password" | "confirmPassword" | "agreement";

/**
 * Server Action 统一返回结构。
 * 失败时一定带 code（稳定错误码）与 message（当前语言的通俗文案），
 * 前端既能直接展示 message，也能按 code 做二次处理（例如邮箱未激活时展示重发按钮）。
 */
export type AuthActionResult =
  | { ok: true; notice?: string; needsEmailConfirm?: boolean }
  | { ok: false; code: ErrorCode; message: string; field?: AuthField };

/**
 * 探测邮箱是否已注册。
 * Supabase 对「邮箱不存在」与「密码错误」都返回 invalid_credentials，
 * 这里调用 email_registered() 区分两种情况；函数缺失或调用失败时返回 null，
 * 调用方回落到原来的通用文案，不影响登录主流程。
 */
async function isEmailRegistered(
  supabase: Awaited<ReturnType<typeof createClient>>,
  email: string,
): Promise<boolean | null> {
  try {
    const { data, error } = await supabase.rpc("email_registered", { p_email: email });
    if (error) {
      logError("signIn.emailRegistered", error);
      return null;
    }
    return data === true;
  } catch (error) {
    logError("signIn.emailRegistered", error);
    return null;
  }
}

/** 登录：邮箱 + 密码 */
export async function signIn(input: { email: string; password: string }): Promise<AuthActionResult> {
  const t = await getTranslator();

  const emailError = validateEmail(input.email);
  if (emailError) {
    return { ok: false, code: "INVALID_EMAIL", message: t(emailError), field: "email" };
  }

  const passwordError = validatePassword(input.password);
  if (passwordError) {
    return { ok: false, code: "INVALID_CREDENTIALS", message: t(passwordError), field: "password" };
  }

  if (!isSupabaseConfigured) {
    return { ok: false, code: "CONFIG_MISSING", message: t(ERROR_I18N_KEY.CONFIG_MISSING) };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: input.email.trim(),
      password: input.password,
    });

    if (error) {
      const code = resolveErrorCode(error);
      logError("signIn", error);

      // 凭据错误再细分为「邮箱未注册」与「密码不对」，提示更贴近真实原因
      if (code === "INVALID_CREDENTIALS") {
        const registered = await isEmailRegistered(supabase, input.email.trim());
        if (registered === false) {
          return {
            ok: false,
            code: "EMAIL_NOT_REGISTERED",
            message: t(ERROR_I18N_KEY.EMAIL_NOT_REGISTERED),
            field: "email",
          };
        }
        if (registered === true) {
          return {
            ok: false,
            code: "WRONG_PASSWORD",
            message: t(ERROR_I18N_KEY.WRONG_PASSWORD),
            field: "password",
          };
        }
      }

      return {
        ok: false,
        code,
        message: t(ERROR_I18N_KEY[code]),
        // 邮箱未激活时把提示落到邮箱输入框旁，并允许重发激活邮件
        field: code === "EMAIL_NOT_CONFIRMED" ? "email" : undefined,
      };
    }

    return { ok: true };
  } catch (error) {
    const code = resolveErrorCode(error);
    logError("signIn", error);
    return { ok: false, code, message: t(ERROR_I18N_KEY[code]) };
  }
}

/** 注册：邮箱 + 密码 + 确认密码 + 协议勾选 */
export async function signUp(input: {
  email: string;
  password: string;
  confirmPassword: string;
  agreed: boolean;
}): Promise<AuthActionResult> {
  const t = await getTranslator();

  const emailError = validateEmail(input.email);
  if (emailError) {
    return { ok: false, code: "INVALID_EMAIL", message: t(emailError), field: "email" };
  }

  const passwordError = validatePassword(input.password);
  if (passwordError) {
    return { ok: false, code: "WEAK_PASSWORD", message: t(passwordError), field: "password" };
  }

  const confirmError = validateConfirmPassword(input.password, input.confirmPassword);
  if (confirmError) {
    return { ok: false, code: "GENERIC", message: t(confirmError), field: "confirmPassword" };
  }

  if (!input.agreed) {
    return {
      ok: false,
      code: "GENERIC",
      message: t("validation.agreementRequired"),
      field: "agreement",
    };
  }

  if (!isSupabaseConfigured) {
    return { ok: false, code: "CONFIG_MISSING", message: t(ERROR_I18N_KEY.CONFIG_MISSING) };
  }

  try {
    const headerList = await headers();
    const origin = headerList.get("origin") ?? "http://localhost:3000";
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: { emailRedirectTo: `${origin}/auth/callback` },
    });

    if (error) {
      const code = resolveErrorCode(error);
      logError("signUp", error);
      return { ok: false, code, message: t(ERROR_I18N_KEY[code]), field: "email" };
    }

    // Supabase 在「开启邮箱确认 + 邮箱已存在」时会返回一个 identities 为空的假用户，
    // 这里识别出来给出明确提示，避免用户傻等激活邮件。
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        code: "EMAIL_ALREADY_REGISTERED",
        message: t(ERROR_I18N_KEY.EMAIL_ALREADY_REGISTERED),
        field: "email",
      };
    }

    const needsConfirm = !data.session;
    return {
      ok: true,
      notice: t(needsConfirm ? "auth.signUpNeedConfirm" : "auth.signUpActive"),
      needsEmailConfirm: needsConfirm,
    };
  } catch (error) {
    const code = resolveErrorCode(error);
    logError("signUp", error);
    return { ok: false, code, message: t(ERROR_I18N_KEY[code]) };
  }
}

/** 重新发送激活邮件 */
export async function resendConfirmation(email: string): Promise<AuthActionResult> {
  const t = await getTranslator();

  const emailError = validateEmail(email);
  if (emailError) {
    return { ok: false, code: "INVALID_EMAIL", message: t(emailError), field: "email" };
  }

  if (!isSupabaseConfigured) {
    return { ok: false, code: "CONFIG_MISSING", message: t(ERROR_I18N_KEY.CONFIG_MISSING) };
  }

  try {
    const headerList = await headers();
    const origin = headerList.get("origin") ?? "http://localhost:3000";
    const supabase = await createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${origin}/auth/callback` },
    });

    if (error) {
      const code = resolveErrorCode(error);
      logError("resendConfirmation", error);
      return { ok: false, code, message: t(ERROR_I18N_KEY[code]) };
    }

    return { ok: true, notice: t("auth.resendSent") };
  } catch (error) {
    const code = resolveErrorCode(error);
    logError("resendConfirmation", error);
    return { ok: false, code, message: t(ERROR_I18N_KEY[code]) };
  }
}

/** 退出登录：清 Cookie 后回到登录页（失败也照样回登录页，避免卡在业务页） */
export async function signOut(): Promise<void> {
  if (isSupabaseConfigured) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch (error) {
      logError("signOut", error);
    }
  }
  redirect("/login?reason=logout");
}
