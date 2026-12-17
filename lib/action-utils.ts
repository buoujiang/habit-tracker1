import { ERROR_I18N_KEY, logError, resolveErrorCode, type ErrorCode } from "@/lib/errors";
import { getTranslator } from "@/lib/i18n/server";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; message: string };

/** 统一把异常转成「错误码 + 当前语言的通俗文案」，并记录原始错误到控制台 */
export async function actionFailure<T>(
  scope: string,
  error: unknown,
): Promise<ActionResult<T>> {
  const t = await getTranslator();
  const code = resolveErrorCode(error);
  logError(scope, error);
  return { ok: false, code, message: t(ERROR_I18N_KEY[code]) };
}

/** 校验失败：直接返回某个 i18n 键对应的文案 */
export async function validationFailure<T>(key: string): Promise<ActionResult<T>> {
  const t = await getTranslator();
  return { ok: false, code: "GENERIC", message: t(key) };
}
