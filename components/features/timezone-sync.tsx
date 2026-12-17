"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { TZ_COOKIE } from "@/lib/dates";

/**
 * 把浏览器时区写入 tz Cookie，供服务端在「用户未手动选择时区」时使用。
 * 首次写入后刷新一次，让服务端渲染的「今天」立刻按浏览器时区计算；
 * 之后不再刷新，避免循环。
 */
export function TimezoneSync() {
  const router = useRouter();

  useEffect(() => {
    let browserTimeZone = "";
    try {
      browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {
      return;
    }
    if (!browserTimeZone) return;

    const hasCookie = document.cookie
      .split(";")
      .some((item) => item.trim().startsWith(`${TZ_COOKIE}=`));

    document.cookie = `${TZ_COOKIE}=${browserTimeZone}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;

    // 首次进入（还没有 Cookie）时刷新一次，让服务端的「今天」与服务端时区一致
    if (!hasCookie) router.refresh();
  }, [router]);

  return null;
}
