/**
 * 环境变量集中读取
 * 说明：所有配置只从这里取，组件内禁止直接读 process.env，便于统一做缺失判断。
 */

function readEnv(value: string | undefined): string {
  return (value ?? "").trim();
}

export const supabaseUrl = readEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabaseAnonKey = readEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/**
 * 是否已完成 Supabase 配置。
 * 只看「像不像一个真实配置」：地址必须是 http(s)，key 长度足够。
 * 未配置时应用不白屏，而是展示通俗的配置提示。
 */
export const isSupabaseConfigured =
  /^https?:\/\/.+/i.test(supabaseUrl) && supabaseAnonKey.length > 20;

export const APP_NAME = readEnv(process.env.NEXT_PUBLIC_APP_NAME) || "HabitFlow";
export const APP_VERSION = readEnv(process.env.NEXT_PUBLIC_APP_VERSION) || "v1.0.0";

/** 缺失配置时提示用户需要填写哪些变量 */
export const REQUIRED_ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
] as const;
