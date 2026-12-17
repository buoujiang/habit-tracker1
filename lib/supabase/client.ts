"use client";

import { createBrowserClient } from "@supabase/ssr";

import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/env";
import { AppError } from "@/lib/errors";
import type { Database } from "@/types/database";

type BrowserSupabaseClient = ReturnType<typeof createBrowserClient<Database>>;

let cached: BrowserSupabaseClient | null = null;

/** 浏览器端 Supabase 客户端（单例，会话存于 Cookie，便于服务端 SSR 复用） */
export function createClient(): BrowserSupabaseClient {
  if (!isSupabaseConfigured) throw new AppError("CONFIG_MISSING");
  if (!cached) {
    cached = createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
  }
  return cached;
}

/** 未配置时返回 null，调用方据此展示配置引导而不是白屏崩溃 */
export function tryCreateClient(): BrowserSupabaseClient | null {
  return isSupabaseConfigured ? createClient() : null;
}
