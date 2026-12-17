# 技术设计说明（TSD）

## 1. 总体架构

```
浏览器（React 19 / Client Components）
  │  用户交互 → Server Actions（apps/actions/*）
  ▼
Next.js 16 App Router（Node.js 运行时）
  │  Server Components 直接查询 Supabase
  ▼
Supabase（Auth + Postgres + RLS）
```

分层约定：

| 层 | 位置 | 职责 | 禁止 |
| --- | --- | --- | --- |
| 领域逻辑 | `lib/dates.ts`、`lib/habits.ts` | 纯函数：日期算术、达标判定、连续天数、周期进度 | 读数据库、读环境变量 |
| 数据聚合 | `lib/data/workspace.ts` | 一次取齐 profile / categories / habits / reminders / check_ins，算成视图模型 | 写库 |
| 写操作 | `actions/*.ts` | 鉴权、校验、写库、`revalidatePath`、错误映射 | 返回原始英文错误 |
| 展示 | `app/**`、`components/**` | 渲染与交互 | 直接 `fetch` Supabase、硬编码文案 |

## 2. 数据模型

五张表，全部开启 RLS，策略统一为 `user_id = auth.uid()`（`profiles` 的归属列就是 `id`）。

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `profiles` | `id`(PK←auth.users)、`email`、`onboarding_done`、`onboarding_skipped`、`timezone`、`language` | `timezone`/`language` 为 null 表示自动（浏览器时区 / 浏览器语言） |
| `categories` | `id`、`user_id`、`name`、`color`、`icon`、`sort_order`、`is_default` | `is_default` 的分类在界面上按当前语言显示名称 |
| `habits` | `id`、`user_id`、`category_id`、`name`、`frequency_type`、`frequency_target`、`icon`、`color` | `frequency_target`：daily 为每日次数 N，其余为周期目标次数 |
| `check_ins` | `id`、`user_id`、`habit_id`、`check_date`(date)、`occurrence_no` | `check_date` 是用户时区下的纯日期 |
| `habit_reminders` | `id`、`user_id`、`habit_id`、`remind_time`(time)、`occurrence_no`、`repeat_type`、`repeat_weekdays`、`repeat_day_of_month`、`repeat_month`、`repeat_day`、`is_enabled` | 一个习惯可多条规则；提醒配置不落在 `habits` 表 |

索引与约束：

- `check_ins (user_id, habit_id, check_date, occurrence_no)` 唯一索引 —— 打卡幂等的最终防线；
- `habits (user_id, category_id, lower(btrim(name)))` 唯一索引 —— 同分类不重名；
- `check_ins (user_id, check_date)`、`(habit_id, check_date)`、`habit_reminders (habit_id)` 等查询索引；
- 五表均有 `updated_at` 与自动刷新触发器；
- 级联：删除分类 → 级联删除习惯 → 级联删除打卡记录与提醒规则。

注册触发器 `handle_new_user()`（`security definer`）在 `auth.users` 插入后创建 `profiles` 与「默认分类」，避免首次使用时没有分类可选。

## 3. 关键业务口径

### 3.1 每日目标条数（唯一口径）

```ts
dailyTarget(habit) = habit.frequency_type === "daily" ? N : 1
```

打卡上限、达标判定、一键完成、看板进度、连续天数全部调用这一个函数，禁止各自实现。

### 3.2 打卡与取消

- 写入前先读当天已有记录，`next = 1..target 中最小的未占用序号`（不是「条数 + 1」，避免历史空号导致越界）；
- 并发或跨设备点击由唯一索引兜底：捕获 `23505` 后回读真实状态，返回 `limit` 或 `recorded`，绝不重复插入；
- 取消打卡只删除 `occurrence_no` 最大的那一条，前面的记录保留，返回「今天还剩 M 次」；
- `check_date` 一律 `todayInTimeZone(用户时区)`，禁止用 UTC 日期或 `new Date()` 默认时区。

### 3.3 一键完成（幂等 + 条数口径）

1. 前置校验：分类归属当前用户、分类下习惯列表、当天已有记录一次性查出；
2. 逐习惯算出 1..target 中缺失的序号，组成待插入数组；
3. `upsert(..., { onConflict: "user_id,habit_id,check_date,occurrence_no", ignoreDuplicates: true })`，重复点击不产生重复记录；
4. 返回 `{ success, skipped, failed, empty }`，全部按**打卡记录条数**统计：成功 = 实际写入条数，跳过 = 已有记录条数，失败 = 写入失败条数；
5. 写入失败不静默：界面弹「成功 N 条 / 跳过 M 条 / 失败 K 条」并带「重试」入口。

### 3.4 达标日与连续天数

- 「达标日」= 当天该习惯记录条数 ≥ `dailyTarget`；只有达标日才计入该习惯的连续天数；
- 当前连续：今天已达标从今天起算，今天未达标允许从昨天起算（今天没打不算断连）；昨天与今天都未达标则归零；
- 历史最长：在全部达标日里找最长连续段；
- 总览连续天数按「当天至少有一个习惯达标」单独统计；
- 周 / 月 / 年目标另算「周期完成进度」，不参与连续天数。

对应实现：`lib/habits.ts` 的 `habitCompleteDays` / `overallCompleteDays` / `calculateStreak` / `periodProgress`，边界用例见 `scripts/streak-selftest.ts`。

### 3.5 时区链路

```
浏览器 Intl 时区 → tz Cookie（TimezoneSync 写入）
                        │
用户设置页选择 ──────────┼→ profiles.timezone（优先）
                        ▼
        resolveTimeZone() → 生效时区 → todayInTimeZone() → check_date / 今天判定 / 提醒时刻
```

- Server Action 读不到浏览器时区，因此必须通过 Cookie 显式传递；
- 切换时区只影响此后的写入、「今天」判定、连续天数回溯与提醒时刻，不回改历史 `check_date`；
- 切换前二次确认，确认文案说明上述行为，并提示「切换时区可能影响当天打卡归属日期，请谨慎修改」。

### 3.6 提醒（浏览器端）

- 规则存 `habit_reminders`：每日 N 次 → k 条规则，`occurrence_no` = 第几次打卡；周 / 月 / 年 → 单条规则 + 重复周期；
- 调度器 `ReminderScheduler` 挂在 `(app)` 布局，30s 轮询 + `visibilitychange` 立即检查，只在页面可见时触发；
- 命中判断：`remind_time === 当前 HH:mm` 且当天符合重复周期（周几 / 几号 / 几月几日）；
- 达标判断：按次提醒看 `todayCount >= occurrence_no`，按周期提醒看 `periodDone >= periodTarget`，已达标静默；
- 去重：`localStorage["habitflow.reminder.{ruleId}.{date}"]`，同一规则同一天最多触发一次；
- 通知：`Notification.permission === "granted"` 时推浏览器通知，同时始终给页面内 Toast（带「打卡」快捷按钮）；
- 每月 31 号遇小月、每年 2 月 29 日遇非闰年 → 当月 / 当年不触发，并在保存时就提示。

### 3.7 i18n

- 字典：`locales/{zh,ja,en}.json`，`Messages = typeof zh`，ja / en 少任何键都会编译期报错；
- 读取顺序：`profiles.language` → Cookie → 浏览器 `Accept-Language` → 简体中文；
- 切换语言：写 Cookie + localStorage + `profiles.language` + `router.refresh()`，客户端与服务端文案同时跟随；
- 不使用 `/[locale]` 动态路由，避免重构路由结构；
- 日期与连续天数计算不受语言影响，仍按用户时区。

### 3.8 错误与提示

- 错误码 → 文案映射集中在 `lib/errors.ts`（`ERROR_I18N_KEY`），文案在 `locales/*.json` 的 `errors` 段；
- 统一返回 `ActionResult`（`ok/code/message`），Server Action 捕获异常后调用 `actionFailure()`：记录原始错误到控制台，返回当前语言的通俗文案；
- 覆盖：网络断开 / 超时、Supabase 未配置、邮箱已注册 / 未激活 / 格式错误、密码错误 / 不一致 / 强度不足、会话过期、419/42501 权限、23505 重复、表单校验、提醒时刻与数量、非法日期、达到上限、通知权限、删除确认、一键完成结果、加载失败、空数据、未捕获异常兜底；
- TOAST 与 ConfirmDialog 均支持 success / info / warning / error 四种语义，文案随语言即时切换。

## 4. 路由表

| 路由 | 权限 | 说明 |
| --- | --- | --- |
| `/` | 公开 | 分流：已登录 → `/dashboard`，未登录 → `/login` |
| `/login`、`/register` | 公开 | 邮箱登录 / 注册（含协议勾选） |
| `/auth/callback` | 公开 | 邮箱激活回调 |
| `/legal/privacy`、`/legal/terms` | 公开 | 隐私政策 / 用户协议 |
| `/dashboard` | 需登录 | 看板 |
| `/categories` | 需登录 | 分类管理 |
| `/habits/new`、`/habits/[id]/edit` | 需登录 | 习惯表单 |
| `/settings` | 需登录 | 设置 |
| `/about` | 需登录 | 关于 / 隐私 / 协议 / 反馈 / 版本记录 |

路由守卫在 `proxy.ts`（Next 16 中 middleware 更名为 proxy）：未登录访问业务页 → 跳登录并带 `next` 与 `reason=session_expired`；已登录访问登录/注册页 → 跳看板；Supabase 未配置 → 放行并展示配置提示。

## 5. 设计令牌

`app/globals.css` 内定义：颜色（bg / surface / line / ink / brand / success / warning / danger / info）、马卡龙点缀色 8 个、圆角 8/12/16/24、阴影 `shadow-card` / `shadow-float`、`.glass` 玻璃拟态、`.brand-gradient`、`.shimmer` 骨架屏、`animate-pop-in` / `animate-toast-in` / `animate-fade-in`。响应式：手机单列，`sm` 起双列，桌面最多两列卡片网格。
