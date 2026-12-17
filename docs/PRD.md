# PRD 蓝图 — 习惯打卡系统（habit-tracker v1.0.0）

> 状态：待确认（第 1 步交付物）
> 技术栈：Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (Auth / Postgres / RLS)
> 语言：zh / ja / en（自建 i18n Context + locales 字典，不使用 /[locale] 路由）

---

## 1. 项目概述

一个「个人习惯打卡」Web 应用。用户注册后可按分类管理习惯，为习惯设定日 / 周 / 月 / 年目标次数，进行多次打卡、
查看连续天数与周期进度，并配置浏览器端提醒。数据全部存储在 Supabase 云端，通过 RLS 保证多用户数据隔离。

**设计基调**：科技感中性色（浅色为主，可切换深色）+ 大量留白 + 圆角卡片 + 轻阴影 + 克制渐变/玻璃质感；
马卡龙色仅用于分类标签、图标、进度环等小面积点缀。

---

## 2. 核心功能清单

| 模块 | 功能点 | 关键规则 |
| --- | --- | --- |
| 用户 | 邮箱注册 / 登录 / 登出 | 邮箱格式校验；密码 ≥ 8 位；两次密码一致；注册需勾选隐私政策 + 用户协议 |
| 用户 | 登录态持久化 + 路由守卫 | middleware 刷新会话；未登录访问业务页跳 `/login?next=...`；会话过期提示后跳登录 |
| 用户 | 邮箱验证流程 | 若 Supabase 开启 Email Confirm，注册后提示「请查收邮件激活」；未激活登录提示「邮箱未验证」并提供重发入口 |
| 分类 | 增 / 删 / 改 | 名称、颜色（马卡龙 8 色）、图标、排序（sort_order 上移/下移） |
| 分类 | 默认分类 | 注册触发器自动创建；新增习惯未选分类时归入默认分类 |
| 分类 | 一键完成本分类 | 幂等补齐当日未达标习惯；按「记录条数」返回成功 / 跳过 / 失败，失败可重试 |
| 分类 | 删除级联提示 | 二次确认，文案带实际条数：「将级联删除该分类下的 N 个习惯与 M 条打卡记录」 |
| 习惯 | 新增 / 编辑 / 删除 | 名称 1–50 字、同用户同分类不重名；四种频率；删除二次确认并级联打卡记录与提醒规则 |
| 习惯 | 每日 N 次 | N ≥ 1，一天最多 N 条记录，达标判定为当日条数 ≥ N |
| 习惯 | 修改每日次数 | 改小不删历史；若当天已超新上限，仅提示「今天已多打了 X 次，此后每日最多 N 次」 |
| 提醒 | 按次提醒（daily） | 1 ≤ k ≤ N，第 i 个时刻对应第 i 次打卡 |
| 提醒 | 按周期提醒（weekly/monthly/yearly） | 按天 / 按星期几（多选）/ 每月几号 / 每年几月几日 + 时刻 |
| 提醒 | 触发判定 | 到点先判该次/该周期是否已达标，未达标才通知；同一规则同一天最多一次 |
| 提醒 | 非法日期 | 每月 31 号遇小月、2/29 遇非闰年不触发；保存时提前告知 |
| 打卡 | 打卡 / 取消 | 达上限不写入并提示「今天 N 次都完成啦」；取消删除 occurrence_no 最大的一条并提示剩余次数 |
| 打卡 | 日期落库 | check_date 按用户时区换算后写入，禁止 UTC / 默认时区直落 |
| 看板 | 分类分组列表 | 今日 x/y、是否提醒及时刻、周期进度（3/5 次） |
| 看板 | 总览指标 | 总打卡次数、当前连续天数、历史最长连续天数、今日完成进度环形图 |
| 看板 | 空状态 / 骨架屏 | 无习惯、无记录均给引导文案 + 「去创建习惯」按钮；加载态骨架屏 |
| 引导 | 首次登录分步引导 | 分类 → 习惯设置（频率 N 次 + 提醒次数）→ 打卡 → 分类一键完成 → 看板含义 → 设置/帮助 |
| 引导 | 三种操作 | 下一步 / 跳过（本次）/ 不再提示（永久，写 profiles + 本地缓存） |
| 引导 | 重看入口 | 设置页「重看功能演示」完整重播 |
| 设置 | 时区选择 | 优先 Asia/Shanghai、Asia/Tokyo，可搜索其他时区；写 profiles.timezone + 本地缓存；切换需二次确认 |
| 设置 | 语言切换 | zh / ja / en，写 profiles.language + 本地缓存；即时生效无需刷新 |
| 设置 | 主题 | 浅色（默认）/ 深色 / 跟随系统，本地持久化 |
| 关于 | 关于 / 隐私政策 / 用户协议 / 意见反馈 / 版本记录 | 文案集中在 `constants/legal.ts`（常量）渲染，不散落组件 |
| 反馈 | Toast / ConfirmDialog | success / info / warning / error 四语义；错误码 → 友好文案映射表集中管理，全部走 i18n |
| 兜底 | 全局错误边界 | 未捕获异常提示「操作失败了，请稍后重试」并 console.error |

---

## 3. 不做清单（防发散）

- 不做微信 / 手机号 / 第三方 OAuth 登录
- 不做支付、会员、订阅
- 不做后端定时任务、短信、邮件提醒、App Push（例外：浏览器 Web Notification 属已确认需求）
- 不做多人协作、好友、排行榜、社交分享
- 不做后台管理系统、数据导出报表
- 不做原生 App / 小程序，仅 Web
- 不做 zh/ja/en 之外的语种，不做机器实时翻译
- 不做 `/[locale]` URL 语言路由
- 不做「删除分类时转移到默认分类」方案（明确为级联删除）
- 未登录用户不提供任何 Demo 数据（禁止 mock 假数据）

---

## 4. 页面结构与组件拆分

### 4.1 路由表

| 路由 | 类型 | 说明 |
| --- | --- | --- |
| `/` | Server | 会话判断后重定向：有会话 → `/dashboard`，无 → `/login` |
| `/login` | Client | 邮箱密码登录、错误提示、邮箱未验证提示 |
| `/register` | Client | 注册、协议勾选、密码校验 |
| `/auth/callback` | Route Handler | Supabase 邮箱确认回跳，交换 code 写入 cookie |
| `/dashboard` | Server + Client | 看板：总览指标、分类分组习惯列表、一键完成、打卡 |
| `/categories` | Server + Client | 分类管理：增删改、排序、级联删除提示 |
| `/habits/new` | Server + Client | 新增习惯：频率、分类、图标颜色、提醒配置 |
| `/habits/[id]/edit` | Server + Client | 编辑习惯（含提醒规则整体重配） |
| `/settings` | Server + Client | 时区、语言、主题、重看引导、通知权限、退出登录 |
| `/about` | Server | 关于 / 隐私政策 / 用户协议 / 意见反馈 / 版本记录（页内 Tab） |

> 业务页统一放在 `app/(app)/` 路由组，共用 `AppShell`（顶部栏 + 底部移动导航 + 引导容器 + Toast Provider）。

### 4.2 目录规划

```
app/                      页面（server 取数 + client 交互组件）
actions/                  Server Actions：auth / habits / categories / checkins / reminders / profile
components/ui/            Button Card Toast ConfirmDialog Skeleton ProgressRing Modal Switch Select EmptyState
components/features/      HabitList HabitForm CategoryCard CategoryForm ReminderEditor
                          DashboardStats OnboardingTour NotificationGate LanguageSwitcher TimezoneSelect AboutTabs
lib/supabase/             client.ts server.ts middleware.ts
lib/                      i18n.ts timezone.ts date.ts streak.ts checkin.ts reminders.ts errors.ts validation.ts constants.ts
locales/                  zh.json ja.json en.json（键名一一对应，缺键回退 zh）
types/                    database.ts（DB 行类型）domain.ts（视图模型）
supabase/schema.sql       建表 / 索引 / 触发器 / RLS
proxy / middleware.ts     会话刷新 + 未登录拦截
docs/                     PRD.md TSD.md PITFALLS.md DEMO.md SCREENSHOTS.md
```

### 4.3 关键交互线框（文字描述）

**看板页**
```
[顶部栏：Logo | 语言切换 | 时区徽标 | 设置]
[总览卡：环形成今日进度 x/y  ·  总打卡数  ·  当前连续  ·  最长连续]
[分类区块「工作」 完成度 4/6  [一键完成]]
   ├ 习惯行：图标 名称 | 今日 1/3 进度点 | 提醒 08:00/13:00/20:00 | [打卡] [取消]
   └ 周/月/年习惯行额外显示「本周 3/5」
[分类区块「健康」 …]
[空状态：插画 + 「还没有习惯」 + 「去创建习惯」]
```

**习惯编辑页**
```
名称(1-50)  分类(下拉, 默认分类)  颜色(8 色马卡龙)  图标(预设)
频率：[每日|每周|每月|每年] × 次数 N（daily 时即每日次数）
提醒：开关 [关闭 → 不生成任何规则]
   若 daily：提醒次数 k (1≤k≤N) → k 个时刻选择器（第 i 次 08:00）
   若周期：按天 / 按星期几(多选) / 每月几号(1-31) / 每年(月+日) + 时刻
   非法日期提示：某些月份不存在 → 允许保存但告知
[保存]（loading 防重复）  [删除习惯]（二次确认）
```

---

## 5. 数据模型

### 5.1 表结构（详细 SQL 将在第 3 步写入 `supabase/schema.sql`）

**profiles**（id 与 auth.users.id 一一对应）

| 字段 | 类型 | 约束/默认 | 说明 |
| --- | --- | --- | --- |
| id | uuid | PK, references auth.users(id) on delete cascade | 等于 auth.uid() |
| email | text | not null | 冗余存邮箱便于展示 |
| onboarding_done | boolean | default false | 完成过引导 |
| onboarding_skipped | boolean | default false | 永久不再提示 |
| timezone | text | null | null = 用浏览器时区 |
| language | text | null, check in ('zh','ja','en') | null = 自动推断 |
| created_at / updated_at | timestamptz | default now() / 触发器 | |

**categories**

| 字段 | 类型 | 约束/默认 |
| --- | --- | --- |
| id | uuid | PK, default gen_random_uuid() |
| user_id | uuid | not null, references auth.users on delete cascade |
| name | text | not null, 1–20 字 |
| color | text | not null, default 马卡龙色值 |
| icon | text | nullable，图标 key |
| sort_order | integer | not null default 0 |
| is_default | boolean | not null default false（系统「默认分类」标记，见待确认项 D1） |
| created_at / updated_at | timestamptz | |

**habits**

| 字段 | 类型 | 约束/默认 |
| --- | --- | --- |
| id | uuid | PK |
| user_id | uuid | not null |
| category_id | uuid | not null, references categories on delete cascade |
| name | text | not null, 1–50 字 |
| frequency_type | text | check in ('daily','weekly','monthly','yearly') |
| frequency_target | integer | check ≥ 1；daily 时为每日次数 N |
| icon / color | text | nullable |
| is_archived | boolean | not null default false |
| created_at / updated_at | timestamptz | |

唯一约束：`unique (user_id, category_id, lower(name))`（同用户同分类不重名）
> 提醒配置不放本表。

**check_ins**

| 字段 | 类型 | 约束/默认 |
| --- | --- | --- |
| id | uuid | PK |
| user_id | uuid | not null |
| habit_id | uuid | not null, references habits on delete cascade |
| check_date | date | not null（按用户时区换算后的当地日期） |
| occurrence_no | integer | not null default 1（当天第几次） |
| created_at | timestamptz | default now() |

**habit_reminders**

| 字段 | 类型 | 约束/默认 |
| --- | --- | --- |
| id | uuid | PK |
| user_id | uuid | not null |
| habit_id | uuid | not null, references habits on delete cascade |
| remind_time | time | not null（用户时区下的时刻） |
| occurrence_no | integer | null（daily 型 = 第几次，1..N） |
| repeat_type | text | check in ('daily','weekly','monthly','yearly') |
| repeat_weekdays | integer[] | null（1=周一 … 7=周日） |
| repeat_day_of_month | integer | null, 1–31 |
| repeat_month | integer | null, 1–12 |
| repeat_day | integer | null, 1–31 |
| is_enabled | boolean | not null default true |
| created_at / updated_at | timestamptz | |

### 5.2 索引与唯一约束

- `check_ins` 唯一索引：`unique (user_id, habit_id, check_date, occurrence_no)`（四字段，缺一不可）
- 五张表均建 `user_id` 索引；`check_ins` 额外 `(user_id, check_date)`（看板/连续天数查询）
- `habits (user_id, category_id)`、`habit_reminders (user_id, habit_id)` 普通索引

### 5.3 触发器

1. `on_auth_user_created`：`after insert on auth.users` → 创建 `profiles(id, email)` + 一条 `is_default = true` 的分类（`默认分类`，sort_order 0）
2. `set_updated_at`：五表的 `before update` 触发器统一刷新 `updated_at`

### 5.4 RLS 策略（五表全开）

| 表 | select | insert | update | delete |
| --- | --- | --- | --- | --- |
| profiles | `id = auth.uid()` | `id = auth.uid()` | `id = auth.uid()`（覆盖 timezone / language / onboarding_*） | `id = auth.uid()` |
| categories | `user_id = auth.uid()` | 同左 | 同左 | 同左 |
| habits | `user_id = auth.uid()` | 同左 | 同左 | 同左 |
| check_ins | `user_id = auth.uid()` | 同左 | 同左 | 同左 |
| habit_reminders | `user_id = auth.uid()` | 同左 | 同左 | 同左 |

- `INSERT` 使用 `with check (user_id = auth.uid())`，防止伪造他人 user_id
- profiles 的归属规则：`profiles.id` 即 `auth.uid()`，无独立 user_id 字段
- 触发器中创建 profile 使用 `security definer`，避免 RLS 阻断

---

## 6. 关键算法与口径（实现约定）

### 6.1 时区（唯一来源）

`时区来源优先级：profiles.timezone → 浏览器时区（cookie 传递）→ Asia/Shanghai`

- 浏览器时区由客户端写入 `tz` cookie（`Intl.DateTimeFormat().resolvedOptions().timeZone`），服务端 Server Action 读取该 cookie
- 服务端「今天」= `new Date(now.toLocaleString('en-US', { timeZone }))` 思路换算后的 `YYYY-MM-DD`（用 `Intl.DateTimeFormat('en-CA', { timeZone })` 直接得到 `YYYY-MM-DD`，避免手工偏移误差）
- 打卡写入、连续天数回溯、提醒时刻判定三处共用 `lib/timezone.ts` 同一函数
- 切换时区不改写历史 `check_date`；二次确认弹窗说明此行为

### 6.2 达标判定

```
当日达标(habit, date) = count(check_ins where check_date = date) >= (daily ? frequency_target : 1)
周期进度(weekly)      = 本周达标日数 / frequency_target（仅展示，不参与连续天数）
```

### 6.3 连续天数

- **单习惯**：从今天往前逐日回溯；若今天未达标则起点改为昨天；遇到未达标日停止
- **总览**：当日「至少 1 个习惯达标」记为达标日，同规则回溯
- 用纯函数 `calculateStreak(dates, target, today)` 实现，UTC 无关（直接比较 `YYYY-MM-DD` 字符串 + Date.UTC 做日期加减，避免本地时区干扰）
- 历史最长：遍历全部达标日期求最长连续段

**必测边界用例**
1. 每日 3 次只打 2 次 → 该日不达标，不累计
2. 昨天达标、今天未打 → 连续天数 = 1（不断连）
3. 中断两天 → 归零
4. 跨月（1/31 → 2/1）+ 跨年（12/31 → 1/1）
5. 闰年 2024-02-29 与 2023-02-28 相邻日判定

### 6.4 打卡写入（每日 N 次）

1. 服务端算 `today`（用户时区）与当日已有条数 `m`
2. `m >= N` → 返回 `{ ok: false, code: 'LIMIT_REACHED', limit: N }`，提示「今天 N 次都完成啦」，不写入
3. 否则插 `occurrence_no = m + 1`
4. 并发兜底：唯一索引冲突（23505）→ 同一条上限提示，不抛原始错误
5. 取消：`delete ... order by occurrence_no desc limit 1`，返回剩余次数 M，提示「已取消 1 次，今天还剩 M 次」

### 6.5 一键完成（幂等）

1. 取该分类下今天全部习惯 + 当日记录条数
2. 计算每个习惯缺口 `gap = target - m`（>0 才写）；目标条数按「记录条数」累计
3. 单次批量 `insert` 多条记录（含 occurrence_no 递增）
4. 冲突/失败时逐条降级重试，最终返回 `{ inserted, skipped, failed, failedHabitIds }`
5. 失败时 Toast 明确「成功 N 条 / 跳过 M 条 / 失败 K 条」+ 重试按钮；分类下无习惯 → 引导去创建

### 6.6 提醒（纯前端）

- 全局 `ReminderScheduler`（Client）：每 30 秒 tick，仅在页面可见时执行
- 匹配：当日已加载的 reminders 中 `is_enabled` 且「当前时区 HH:mm == remind_time」且周期条件命中（daily 恒真 / weekly weekday ∈ repeat_weekdays / monthly day == repeat_day_of_month（不存在的日期自动不触发）/ yearly month+day 同时命中）
- 达标静默：daily 型判 `occurrence_no` 对应第 i 次是否已完成（条数 ≥ i）；周期型判该周期进度是否已达标
- 去重：`localStorage` key `reminder:{ruleId}:{date}`，同一规则同一天仅一次
- 授权：`Notification.permission !== 'granted'` → 页面内提示开启；`!('Notification' in window)` → 说明不支持
- 文案中明确：页面关闭 / 标签页休眠后不保证触发

### 6.7 错误处理

`lib/errors.ts` 中央映射：`Supabase/Postgres 错误码 → i18n key`
（`42501` 权限不足、`23505` 唯一冲突、`23503` 外键、`PGRST116` 未找到、网络错误、`AUTH_*`、`EMAIL_NOT_CONFIRMED` 等）
所有文案走 `errors.*` i18n 键，绝不外露英文原文、SQL、堆栈。

### 6.8 i18n

- `I18nProvider` + `useI18n()`，`locales/{zh,ja,en}.json` 键名严格一一对应
- 优先级：`profiles.language` → `localStorage` → `navigator.language` → `zh`
- 缺键回退 zh，再缺则返回键名（开发期可见）
- 浏览器通知文案取触发时的当前语言

---

## 7. 已确认决策

| 编号 | 决策 | 状态 |
| --- | --- | --- |
| D1 | `categories` 增加 `is_default` 字段，界面按当前语言显示「默认分类 / デフォルト / Default」（数据库内 name 仅作兜底） | ✅ 已确认 |
| D2 | 分类名称**不做**重名拦截，仅习惯做「同用户同分类不重名」校验 | ✅ 已确认（按需求字面执行） |
| D3 | 五张表统一补 `updated_at`，由触发器自动维护 | ✅ 已确认 |
| D4 | 浏览器时区通过 `tz` cookie 传给服务端（`profiles.timezone` 优先） | ✅ 已确认 |
| D5 | 部署安排：**先本地跑通**，第 7 步再推 GitHub + Vercel；README 给 A/B 双路线 | ✅ 已确认 |
| D6 | Supabase 使用你已有的云端项目，凭据由你填入 `.env.local`，我不接触 `service_role` | ✅ 已确认 |

---

## 8. 风险点

1. **Supabase 凭据**：我无法代你创建云端项目，需要你提供 `NEXT_PUBLIC_SUPABASE_URL` 与 `NEXT_PUBLIC_SUPABASE_ANON_KEY`（写入 `.env.local`，不入 Git）。
2. **邮箱确认开关**：若开启 Email Confirm，本地测试需真实邮箱收信；建议第 2 步先用一个测试项目验证。
3. **浏览器通知**：`localhost` 可用，Vercel 需 HTTPS（默认满足）；标签页休眠无法触发属于需求已接受的限制。
4. **时区边界**：连续天数与时区换算是最易错点，将以纯函数 + 单测用例覆盖（第 5 步）。
5. **一键完成并发**：依赖唯一索引 + 逐条降级重试，第 5 步需真实双标签页验证幂等。

---

## 9. 里程碑

| 步骤 | 交付 |
| --- | --- |
| 1 | 本文档（PRD 蓝图 + 页面结构 + 数据模型），等确认 |
| 2 | Next.js + Tailwind + TS 初始化、Supabase 客户端、`.env.example`、登录/注册/登出、路由守卫、Git 首次 commit |
| 3 | `supabase/schema.sql` 五表 + 索引 + RLS + 触发器，云端执行验证 |
| 4 | 分类与习惯 CRUD + 频率 N 次 + 提醒规则配置 + 校验提示 |
| 5 | 打卡 / 取消 / 一键完成 / 时区换算 / 达标判定 / 连续天数 / 看板统计 |
| 6 | 浏览器提醒、引导、i18n 三语、时区控件、关于页、Toast + 错误映射、UI 打磨 |
| 7 | build 自测、RLS 双账号验证、README / TSD / 踩坑总结 / 演示脚本 / 截图清单 |
