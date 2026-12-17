import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LegalDocument } from "@/components/features/legal-document";
import { Card } from "@/components/ui/card";
import { PRIVACY_SECTIONS, TERMS_SECTIONS } from "@/constants/legal";
import { APP_NAME } from "@/lib/env";
import { getTranslator } from "@/lib/i18n/server";

type DocKey = "privacy" | "terms";

const DOCUMENTS: Record<DocKey, { sections: typeof PRIVACY_SECTIONS; titleKey: string }> = {
  privacy: { sections: PRIVACY_SECTIONS, titleKey: "about.tabs.privacy" },
  terms: { sections: TERMS_SECTIONS, titleKey: "about.tabs.terms" },
};

function isDocKey(value: string): value is DocKey {
  return value === "privacy" || value === "terms";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ doc: string }>;
}): Promise<Metadata> {
  const { doc } = await params;
  const t = await getTranslator();
  if (!isDocKey(doc)) return { title: t("errors.notFound") };
  return { title: doc === "privacy" ? t("about.tabs.privacy") : t("about.tabs.terms") };
}

/**
 * 公开的隐私政策 / 用户协议页（不需要登录，注册页的勾选确认会链接到这里）。
 * 文案与关于页共用同一份配置，避免两处内容不一致。
 */
export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  if (!isDocKey(doc)) notFound();

  const t = await getTranslator();
  const target = DOCUMENTS[doc];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/login" className="text-sm font-semibold tracking-tight text-ink">
          {APP_NAME}
        </Link>
        <Link
          href="/login"
          className="rounded-sm text-sm font-medium text-ink-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
        >
          {t("common.back")}
        </Link>
      </div>

      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink">{t(target.titleKey)}</h1>

      <Card className="mt-4 p-5">
        <LegalDocument
          updatedKey={`legal.${doc}.updated`}
          sections={target.sections}
        />
      </Card>
    </div>
  );
}
