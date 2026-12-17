# HabitFlow · 习惯打卡系统

一个可完整运行的打卡系统：邮箱注册登录、习惯分类、每日 N 次打卡、分类一键完成、浏览器提醒、看板统计与连续天数、中文 / 日本語 / English 三语界面、新手引导、隐私政策与用户协议。

- 技术栈：Next.js（App Router）+ TypeScript + Tailwind CSS + Supabase（Auth + Postgres + RLS）
- 版本：v1.0.0
- 需求与决策记录：[docs/PRD.md](docs/PRD.md)
- 技术设计：[docs/TSD.md](docs/TSD.md)
- 踩坑总结：[docs/PITFALLS.md](docs/PITFALLS.md)
- 演示脚本：[docs/DEMO.md](docs/DEMO.md)
- 截图清单：[docs/SCREENSHOTS.md](docs/SCREENSHOTS.md)

## 1. 环境准备

| 依赖 | 版本要求 |
| --- | --- |
| Node.js | ≥ 20（开发时使用 26.x） |
| npm | ≥ 10 |
| Supabase 项目 | 云端免费版即可（需要 Project URL 与 anon key） |

```bash
npm install
```

## 2. 配置环境变量

把 `.env.example` 复制为 `.env.local`，填入自己的 Supabase 项目信息：

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_APP_NAME=HabitFlow
NEXT_PUBLIC_APP_VERSION=v1.0.0
```

约束（强制）：

- `.env.local` 已被 `.gitignore` 忽略，禁止提交；
- 严禁把 `service_role` key 写进任何前端变量或代码；
- 不设置时区与默认语言环境变量：时区由用户在设置页选择（未选择时用浏览器时区），语言按 `profiles.language` → 本地缓存 → 浏览器语言 → 简体中文 决定；
- 未配置时应用不会白屏：登录页会展示醒目的配置提示，业务页会跳转登录页。

## 3. 初始化数据库

1. 打开 Supabase 控制台 → SQL Editor；
2. 粘贴 [supabase/schema.sql](supabase/schema.sql) 全文并执行（脚本幂等，可重复执行）；
3. 脚本会创建五张表、索引与唯一约束、`updated_at` 触发器、注册后自动建 profile + 默认分类的触发器、20 条 RLS 策略，并在末尾附带自检 SQL（默认注释）。

邮箱验证（可选但推荐）：Authentication → Providers → Email 中开启 *Confirm email*。开启后注册会提示「请查收激活邮件」，未激活登录会得到明确提示。

## 4. 本地运行

```bash
npm run dev     # 开发模式
npm run build   # 生产构建
npm run start   # 启动生产服务
```

打开 http://localhost:3000 ，注册账号后即可使用。

## 5. 质量校验

```bash
npm run typecheck   # next typegen + tsc --noEmit
npm run lint        # eslint
npm run test:streak # 连续天数 / 达标判定自测（36 项边界用例）
```

## 6. 目录结构

```
app/
  (app)/                 需要登录的业务页（layout 内挂载提醒调度器、时区同步、新手引导）
    dashboard/           看板：环形进度、统计、按分类分组的打卡
    categories/          分类管理：增删改、排序、一键完成
    habits/new|edit/     习惯表单：频率 N 次、图标颜色、提醒规则
    settings/            时区、语言、主题、通知权限、重看引导、退出登录
    about/               关于 / 隐私政策 / 用户协议 / 意见反馈 / 版本记录
  login, register        邮箱登录、注册（含协议勾选）
  legal/[doc]            公开的隐私政策与用户协议（注册页链接）
  auth/callback          邮箱激活回调
actions/                 所有写操作 Server Actions（auth / profile / categories / habits / checkins）
components/ui/           Button / TextInput / Card / Alert / Toast / ConfirmDialog
components/features/     业务组件（分类、习惯表单、提醒编辑器、看板、提醒调度器、引导、设置、关于）
lib/                     领域逻辑（dates / habits）、数据聚合（data/workspace）、校验、错误映射、i18n
locales/                 zh / ja / en 三语字典（键名一一对应，缺键回退中文）
supabase/schema.sql      数据库初始化脚本
scripts/                 自测脚本
docs/                    PRD、TSD、踩坑总结、演示脚本、截图清单
```

## 7. 部署

路线 A（推荐）：把仓库推到 GitHub，在 Vercel 导入项目，配置上面 4 个环境变量后部署即可。

路线 B（网络受限时）：本地 `npm run build && npm run start`，配合录屏或局域网演示（`npm run start -- -H 0.0.0.0`）。

## 8. 已知限制

- 提醒基于浏览器 Web Notification + 页面定时器：页面关闭或标签页休眠后无法保证触发（文案已明确告知），不做后端定时推送、短信、邮件；
- 看板会读取用户的全部打卡记录用于计算「历史最长连续」，单次最多分页拉取 5 万条（个人使用规模足够）；
- 意见反馈为占位实现，联系邮箱集中在 `constants/legal.ts` 的 `CONTACT_EMAIL`，替换即生效。
