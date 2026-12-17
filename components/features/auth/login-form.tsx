"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { resendConfirmation, signIn } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/provider";
import { validateEmail, validatePassword } from "@/lib/validation/auth";

export function LoginForm({ nextPath, configured }: { nextPath: string; configured: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [pending, setPending] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [resending, setResending] = useState(false);

  async function attempt(): Promise<void> {
    // 防重复提交：提交中直接忽略
    if (pending) return;

    const emailKey = validateEmail(email);
    const passwordKey = validatePassword(password);
    if (emailKey || passwordKey) {
      setFieldErrors({
        email: emailKey ? t(emailKey) : undefined,
        password: passwordKey ? t(passwordKey) : undefined,
      });
      toast.warning(t(emailKey ?? passwordKey ?? "errors.generic"));
      return;
    }

    setFieldErrors({});
    setNeedsConfirm(false);
    setPending(true);

    try {
      const result = await signIn({ email, password });

      if (!result.ok) {
        if (result.field === "email") setFieldErrors({ email: result.message });
        if (result.field === "password") setFieldErrors({ password: result.message });
        setNeedsConfirm(result.code === "EMAIL_NOT_CONFIRMED");

        // 网络故障给「重试」；邮箱未注册直接给「去注册」入口
        const action =
          result.code === "NETWORK"
            ? { label: t("common.retry"), onClick: () => void attempt() }
            : result.code === "EMAIL_NOT_REGISTERED"
              ? { label: t("auth.goRegister"), onClick: () => router.push("/register") }
              : undefined;

        toast.error(result.message, { key: "login-error", action });
        setPending(false);
        return;
      }

      toast.success(t("auth.loginSuccess"));
      router.replace(nextPath);
      router.refresh();
      // 保持 pending 直到跳转完成，避免用户在跳转间隙再次点击
    } catch (error) {
      console.error("[login] unexpected error", error);
      toast.error(t("errors.generic"), {
        key: "login-error",
        action: { label: t("common.retry"), onClick: () => void attempt() },
      });
      setPending(false);
    }
  }

  async function handleResend(): Promise<void> {
    if (resending) return;
    setResending(true);
    try {
      const result = await resendConfirmation(email);
      if (result.ok) {
        toast.success(result.notice ?? t("auth.resendSent"));
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error("[login] resend failed", error);
      toast.error(t("errors.generic"));
    } finally {
      setResending(false);
    }
  }

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void attempt();
      }}
    >
      <TextInput
        label={t("auth.email")}
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        placeholder={t("auth.emailPlaceholder")}
        value={email}
        error={fieldErrors.email}
        onChange={(event) => {
          setEmail(event.target.value);
          if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
        }}
        disabled={pending}
        required
      />

      <TextInput
        label={t("auth.password")}
        type="password"
        name="password"
        autoComplete="current-password"
        placeholder={t("auth.passwordPlaceholder")}
        value={password}
        error={fieldErrors.password}
        onChange={(event) => {
          setPassword(event.target.value);
          if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
        }}
        disabled={pending}
        required
      />

      {needsConfirm ? (
        <div className="rounded-md border border-warning/35 bg-warning/10 p-3 text-sm">
          <p className="text-ink-soft">{t("errors.emailNotConfirmed")}</p>
          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={resending}
            className="mt-2 text-xs font-semibold text-brand underline-offset-4 hover:underline disabled:opacity-60"
          >
            {resending ? t("common.loading") : t("auth.resendEmail")}
          </button>
        </div>
      ) : null}

      <Button
        type="submit"
        fullWidth
        loading={pending}
        loadingText={t("auth.loggingIn")}
        disabled={!configured}
        title={configured ? undefined : t("auth.submitBlocked")}
      >
        {t("auth.login")}
      </Button>

      <p className="text-center text-sm text-ink-soft">
        {t("auth.noAccount")}{" "}
        <Link href="/register" className="font-semibold text-brand hover:underline">
          {t("auth.goRegister")}
        </Link>
      </p>
    </form>
  );
}
