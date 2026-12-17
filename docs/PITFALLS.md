# 踩坑总结

按「现象 → 原因 → 处理」记录本项目实际遇到的问题，便于复现与规避。

## 1. Next.js 16 的破坏性变化

**现象**：按 Next 14 的经验写 `middleware.ts` 与同步 `cookies()`，编译直接报错。
**原因**：Next 16 起 `middleware` 更名为 `proxy`（导出函数名也叫 `proxy`），`cookies()` / `headers()` / `params` / `searchParams` 全部改为异步。
**处理**：守卫放在根目录 `proxy.ts`；所有页面 `const { id } = await params`、`const cookieStore = await cookies()`。

## 2. Turbopack 下的 Tailwind 4 配置

**现象**：默认脚手架在 `next.config.ts` 里开启了 `cacheComponents` / `partialPrefetching`，构建报不兼容。
**处理**：显式关闭这两个实验项，保留 `@tailwindcss/turbopack` 的 `*.css` loader；设计令牌全部写在 `app/globals.css` 的 `@theme inline` 里，Tailwind 4 不再需要 `tailwind.config.js`。

## 3. 打卡打到前一天 / 后一天

**现象**：跨时区或 23:59 打卡时，记录落到错误日期。
**原因**：直接用 `new Date()` 的本地时间或 `toISOString()` 的 UTC 日期落库。
**处理**：
- 日期统一用 `Intl.DateTimeFormat("en-CA", { timeZone })` 取 `YYYY-MM-DD`，避免手工拼接；
- 日期加减一律用 `Date.UTC` 做算术（`addDays`），不使用 `new Date("YYYY-MM-DD")`；
- Server Action 读不到浏览器时区，因此新增 `tz` Cookie：客户端 `TimezoneSync` 写入，服务端 `resolveTimeZone()` 读取。

## 4. Supabase 单次查询最多 1000 行

**现象**：「历史最长连续天数」偶尔算少。
**原因**：PostgREST 默认 `max-rows = 1000`，`select *` 会在 1000 行处静默截断。
**处理**：`fetchAllCheckIns()` 用 `range(from, to)` 循环分页，并加上稳定排序（`check_date, occurrence_no, id`），避免分页重复或漏行。

## 5. 一键完成的幂等

**现象**：连点「一键完成」时，偶尔出现 `23505 duplicate key`。
**原因**：先查条数再插入，两次点击之间读到同样的条数。
**处理**：改成「按 1..N 的最小未占用序号批量 upsert + `ignoreDuplicates: true`」，由 `(user_id, habit_id, check_date, occurrence_no)` 唯一索引兜底；`checkIn()` 也单独捕获 `23505` 并回读真实状态。

## 6. occurrence_no 不能简单用「条数 + 1」

**现象**：删除过中间记录后，再打卡写出 `occurrence_no > N`。
**原因**：`count + 1` 在存在空号时不等于「下一个可用序号」。
**处理**：取 1..target 中最小的未占用序号；取消打卡时删 `occurrence_no` 最大的那条，保证语义一致。

## 7. React 19 + ESLint 新规则 `react-hooks/set-state-in-effect`

**现象**：`npm run lint` 报「Calling setState synchronously within an effect」与「Cannot access refs during render」。
**原因**：挂载后读取 `localStorage` / `Notification.permission` 并写状态；在渲染期直接给 `ref.current` 赋值。
**处理**：
- 读取浏览器外部状态的初始化调用，按需加 `// eslint-disable-next-line react-hooks/set-state-in-effect` 并写明原因（这类同步只发生一次，不是级联更新）；
- 引导里的测量改用 `requestAnimationFrame(measure)`；
- `rulesRef.current = rules` 移到 `useEffect` 中赋值。

## 8. layout 与 page 并发渲染导致重复查询

**现象**：布局需要提醒规则，页面需要看板数据，同一请求里查了两遍数据库。
**处理**：`loadWorkspace` 用 React `cache()` 包一层，同一次请求内共享结果。

## 9. 未登录 / 未配置时页面抛错落到错误边界

**现象**：Supabase 未配置时，`/dashboard` 能跳到登录页，但控制台仍出现 `AppError: CONFIG_MISSING` 堆栈。
**原因**：layout 与 page 并发渲染，layout 先 `redirect`，page 里的数据加载已经抛出异常。
**处理**：页面统一改用 `loadWorkspaceOrRedirect()`，把 `SESSION_EXPIRED` / `CONFIG_MISSING` 转成 `redirect("/login")`，用户看到的是配置提示而不是错误页。

## 10. 默认分类不能硬编码中文名

**现象**：英文界面里显示「默认分类」。
**处理**：`categories.is_default` 标记，界面上按当前语言渲染 `categories.defaultName`；用户手动改名后 `is_default` 置 false，展示他输入的名字。

## 11. 每日次数改小后的历史

**现象**：把「每日 3 次」改成「每日 2 次」时，历史记录被误删或改。
**处理**：不删历史、不回改记录，只在保存后查询当天条数，超出新上限时提示「今天已多打了 X 次，此后每日最多 N 次」。

## 12. 提醒时刻的「用户时区」

**现象**：用户设置 20:00，却在别的时区时间触发。
**原因**：用 `new Date().getHours()` 取本地时间。
**处理**：调度器用 `timeInTimeZone(用户时区)` 取 `HH:mm`，与规则里的 `remind_time` 比较；同一条规则同一天最多触发一次（localStorage 去重）。

## 13. 每月 31 号 / 2 月 29 日

**现象**：设置「每月 31 号提醒」，2 月永远不会触发，用户以为是 bug。
**处理**：保存时就提示「这个日期某些月份不存在，那些月份不会提醒」并允许保存；调度器用 `daysInMonthOf()` 判断当月是否存在该日。

## 14. `Intl.supportedValuesOf` 的兼容性

**现象**：部分浏览器没有 `Intl.supportedValuesOf`。
**处理**：`try/catch` + 兜底时区列表；`Asia/Shanghai`、`Asia/Tokyo` 始终排在选项最前。

## 15. 引导高亮的定位

**现象**：气泡卡片位置漂移、或测量后 setState 触发重排循环。
**处理**：`useLayoutEffect` 里直接写 `style.left/top`（不存 state）；锚点找不到时退化成居中气泡；`resize` / `scroll` 重新测量，滚动结束后再量一次。

## 16. 自测脚本的路径别名

**现象**：`tsx scripts/xxx.ts` 报找不到 `@/lib/dates`。
**处理**：引入 `tsx` 作为 devDependency（它会读取 `tsconfig.json` 的 `paths`），脚本内用相对路径导入，脚本本身只依赖纯函数，不碰数据库。

## 17. 环境变量缺失时的兜底

**现象**：新建项目忘记配 `.env.local`，页面白屏。
**处理**：`lib/env.ts` 统一读取并给出 `isSupabaseConfigured`；`proxy` 在未配置时放行，登录页展示「需要配置哪些变量」的醒目提示，Server Action 返回 `CONFIG_MISSING` 的通俗文案而不是抛原始错误。
