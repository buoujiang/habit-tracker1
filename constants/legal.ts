/**
 * 隐私政策 / 用户协议 / 版本记录的结构化配置。
 * 面向用户的长文案统一放在 locales/*.json 的 legal 段，这里只维护「顺序 + 键名 + 常量」，
 * 组件里不允许硬编码大段文字。
 */

/** 意见反馈里展示的联系邮箱（替换成真实邮箱只改这里） */
export const CONTACT_EMAIL = "cuiting12138@outlook.com";

export type LegalSection = {
  titleKey: string;
  bodyKey: string;
};

export const PRIVACY_SECTIONS: LegalSection[] = [
  { titleKey: "legal.privacy.collectTitle", bodyKey: "legal.privacy.collectBody" },
  { titleKey: "legal.privacy.purposeTitle", bodyKey: "legal.privacy.purposeBody" },
];

export const TERMS_SECTIONS: LegalSection[] = [
  { titleKey: "legal.terms.usageTitle", bodyKey: "legal.terms.usageBody" },
  { titleKey: "legal.terms.disclaimerTitle", bodyKey: "legal.terms.disclaimerBody" },
  { titleKey: "legal.terms.changesTitle", bodyKey: "legal.terms.changesBody" },
];

export type ChangelogEntry = {
  version: string;
  date: string;
  titleKey: string;
};

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: "v1.0.0",
    date: "2026-12-16",
    titleKey: "legal.changelog.v100Title",
  },
];
