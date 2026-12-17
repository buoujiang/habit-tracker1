import type { NextConfig } from "next";

/**
 * Next.js 配置
 * 说明：
 * 1. 关闭 cacheComponents / partialPrefetching：本项目大量依赖 cookies 与登录态，
 *    保持经典动态渲染语义，避免构建期出现「未缓存数据必须在 Suspense 内」的报错。
 * 2. 保留 Turbopack 的 Tailwind CSS loader 配置（Tailwind 4 通过 loader 接入）。
 */
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
