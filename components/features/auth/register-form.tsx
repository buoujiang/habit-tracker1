"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { resendConfirmation, signUp } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/provider";
import {
  validateConfirmPassword,
  validateEmail,
  validatePassword,
} from "@/lib/validation/auth";

type FieldErrors = {
  email?: string;
  password?: string;
  confirmPassword?: string;
  agreement?: string;
};

export function RegisterForm({ configured }: { configured: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [waitingConfirm, setWaitingConfirm] = useState(false);
  const [resending, setResending] = useState(false);

  async function attempt(): Promise<void> {
    if (pending) return;

    const emailKey = validateEmail(email);
    const passwordKey = validatePassword(password);
    const confirmKey = validateConfirmPassword(password, confirmPassword);

    const nextErrors: FieldErrors = {
      email: emailKey ? t(emailKey) : undefined,
      password: passwordKey ? t(passwordKey) : undefined,
      confirmPassword: confirmKey ? t(confirmKey) : undefined,
      agreement: agreed ? undefined : t("validation.agreementRequired"),
    };

    if (nextErrors.email || nextErrors.password || nextErrors.confirmPassword || nextErrors.agreement) {
      setFieldErrors(nextErrors);
      // 表单内联提示 + 弹窗补强：整体再给一条最靠前的错误
      toast.warning(
        nextErrors.email ?? nextErrors.password ?? nextErrors.confirmPassword ?? nextErrors.agreement!,
      );
      return;
    }

    setFieldErrors({});
    setPending(true);

    try {
      const result = await signUp({ email, password, confirmPassword, agreed });

      if (!result.ok) {
        if (result.field) {
          setFieldErrors({ [result.field]: result.message });
        }
        toast.error(result.message, {
          key: "register-error",
          action:
            result.code === "NETWORK"
              ? { label: t("common.retry"), onClick: () => void attempt() }
              : undefined,
        });
        setPending(false);
        return;
      }

      toast.success(result.notice ?? t("auth.signUpActive"));

      if (result.needsEmailConfirm) {
        // 开启邮箱确认时必须明确提示「请查收邮件激活」
        setWaitingConfirm(true);
        setPending(false);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      console.error("[register] unexpected error", error);
      toast.error(t("errors.generic"), {
        key: "register-error",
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
      console.error("[register] resend failed", error);
      toast.error(t("errors.generic"));
    } finally {
      setResending(false);
    }
  }

  if (waitingConfirm) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-success/35 bg-success/10 p-4 text-sm">
          <p className="font-semibold text-ink">{t("auth.checkEmailTitle")}</p>
          <p className="mt-1 text-ink-soft">{t("auth.checkEmailBody", { email })}</p>
        </div>
        <Button variant="secondary" fullWidth loading={resending} onClick={() => void handleResend()}>
          {t("auth.resendEmail")}
        </Button>
        <Button fullWidth onClick={() => router.replace("/login")}>
          {t("auth.goLogin")}
        </Button>
      </div>
    );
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
        autoComplete="new-password"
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

      <TextInput
        label={t("auth.confirmPassword")}
        type="password"
        name="confirmPassword"
        autoComplete="new-password"
        placeholder={t("auth.confirmPasswordPlaceholder")}
        value={confirmPassword}
        error={fieldErrors.confirmPassword}
        onChange={(event) => {
          setConfirmPassword(event.target.value);
          if (fieldErrors.confirmPassword) {
            setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
          }
        }}
        disabled={pending}
        required
      />

      <div className="space-y-1.5">
        <label className="flex items-start gap-2 text-sm text-ink-soft">
          <input
            type="checkbox"
            name="agreement"
            checked={agreed}
            onChange={(event) => {
              setAgreed(event.target.checked);
              if (fieldErrors.agreement) setFieldErrors((prev) => ({ ...prev, agreement: undefined }));
            }}
            disabled={pending}
            aria-invalid={fieldErrors.agreement ? true : undefined}
            className="mt-0.5 size-4 shrink-0 rounded-sm border border-line-strong accent-brand"
          />
          <span className="leading-relaxed">
            {t("auth.agreePrefix")}{" "}
            <Link href="/legal/privacy" className="font-medium text-brand hover:underline">
              {t("auth.privacy")}
            </Link>{" "}
            {t("auth.and")}{" "}
            <Link href="/legal/terms" className="font-medium text-brand hover:underline">
              {t("auth.terms")}
            </Link>
          </span>
        </label>
        {fieldErrors.agreement ? (
          <p role="alert" className="text-xs text-danger">
            {fieldErrors.agreement}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        fullWidth
        loading={pending}
        loadingText={t("auth.registering")}
        disabled={!configured}
        title={configured ? undefined : t("auth.submitBlocked")}
      >
        {t("auth.register")}
      </Button>

      <p className="text-center text-sm text-ink-soft">
        {t("auth.hasAccount")}{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          {t("auth.goLogin")}
        </Link>
      </p>
    </form>
  );
}
