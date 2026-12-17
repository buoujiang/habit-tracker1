# 截图清单

> 截图统一放在 `docs/screenshots/`，命名规则 `编号-页面-状态.png`。
> 桌面：1440×900、deviceScaleFactor 2；移动：390×844、deviceScaleFactor 3；语言 zh-CN、时区 Asia/Shanghai，截前写入「已跳过新手引导」的本地标记（引导步骤图除外）。
> 账号：A=`shot@habitflow-demo.com`（8 个习惯 + 打卡历史，用于绝大多数用例）、B=`shot-empty@habitflow-demo.com`（空数据，用于空状态与 RLS 隔离）。

## 一、认证

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 01 | `01-login.png` | 登录页：左侧卖点列表 + 右侧表单，顶部语言切换 |
| 02 | `02-register-validation.png` | 注册页三条内联校验同时报错（邮箱格式 / 密码长度 / 两次不一致）+ 顶部提示 |
| 03 | `03-register-agreement.png` | 未勾选协议时的内联提示与顶部提示 |
| 04 | `—` | 开启邮箱确认后的「请查收激活邮件」页：当前 Supabase 项目未开启邮箱确认，注册后直接登录，无对应界面（代码里的该状态无法用真实流程复现） |
| 05 | `05-config-missing.png` | 未配置 Supabase 时的顶部配置提示（列出需要补的两个变量），登录按钮置灰 |
| 56 | `56-login-email-unregistered.png` | 未注册邮箱登录：邮箱框下方 + 顶部提示「该邮箱还没有注册，请先注册后再登录」，提示条带「去注册」入口 |
| 57 | `57-login-wrong-password.png` | 已注册邮箱 + 错误密码：密码框下方 + 顶部提示「密码不正确，请重新输入」 |
| 58 | `58-login-validation.png` | 登录页格式校验（邮箱格式 / 密码长度）同时报错 |

## 二、分类

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 06 | `06-categories-empty.png` | 空状态（账号 B）：图标 + 引导文案 + 「新增分类」按钮 |
| 07 | `07-categories-list.png` | 分类卡片列表：马卡龙点缀色、图标、习惯数 / 打卡数、周期达标进度、一键完成 / 编辑 / 排序 / 删除 |
| 08 | `08-category-form.png` | 新增分类表单：名称 + 8 个色板 + 10 个图标 |
| 09 | `09-category-delete-confirm.png` | 删除二次确认，文案带出真实数量：「3 个习惯与 30 条打卡记录」 |
| 59 | `59-category-created.png` | 新增成功：顶部提示「分类已创建」+ 新卡片出现在列表末尾 |

## 三、习惯

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 10 | `10-habit-form-daily.png` | 每日 3 次的习惯表单，提示文案「一天可以打 3 次卡，打满才算当天达标」 |
| 11 | `11-habit-reminder-daily.png` | 每日 3 次开启提醒：提醒次数 3 + 三个时刻（第 1/2/3 次提醒时间） |
| 11b | `11b-reminder-single-time.png` | 提醒次数为 1 时，标签简化为「提醒时间」 |
| 11c | `11c-reminder-time-picker.png` | 时刻选择面板：时 / 分双列、马卡龙渐变选中态，点「完成」关闭 |
| 12 | `12-habit-reminder-weekly.png` | 每周 3 次 + 按星期几（周一 / 周三 / 周五选中），时刻标签为「提醒时间」 |
| 13 | `—` | 时刻改为面板选择后无法再手输 25:99 这类非法格式，该项截图已废弃 |
| 14 | `14-reminder-invalid-date.png` | 每月 31 号：表单内即时提示「这个日期某些月份不存在，那些月份不会提醒（已按你的设置保存）」 |
| 61 | `61-habit-form-yearly.png` | 每年 2 月 29 日：月 / 日两个字段 + 同一条非法日期提示 |
| 15 | `15-habit-name-duplicate.png` | 同分类重名：提醒区红色错误 + 表单下方提示条 + 顶部提示「这个分类下已经有同名习惯了，请换一个名字」 |
| 63 | `63-habit-edit.png` | 编辑已有习惯：数据回填（每日 3 次 + 3 个提醒时刻），左下角「删除」按钮 |
| 64 | `64-habit-delete-confirm.png` | 删除习惯二次确认，文案带出「23 条打卡记录」 |

## 四、看板与打卡

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 16 | `16-dashboard-empty.png` | 无习惯空状态（账号 B）：图标 + 引导文案 + 「去创建习惯」 |
| 17 | `17-dashboard-overview.png` | 环形进度 9/13 + 总打卡次数 / 当前连续 / 历史最长；分类分组与习惯行 |
| 17b | `17b-dashboard-full.png` | 看板整页长图（含「生活」等下方分类），用于展示完整布局 |
| 18 | `18-dashboard-partial.png` | 每日 4 次只打 3 次（喝水 今日 3/4，无「已达标」标记） |
| 19 | `19-dashboard-completed.png` | 已达标标记 + 周期进度（阅读 已达标，本周 3/3） |
| 20 | `20-checkin-limit.png` | 达到上限再点：提示「今天 3 次都完成啦」 |
| 21 | `21-cancel-confirm.png` | 取消打卡二次确认「取消一次打卡？」+ 说明只删最后一条 |
| 22 | `22-cancel-success.png` | 取消成功提示「已取消 1 次，今天还剩 1 次」，行内计数回退到 2/3 |
| 23 | `23-complete-all-success.png` | 一键完成成功：「成功一键打卡 5 条记录」，生活分类两条习惯变为已达标 |
| 24 | `24-complete-all-nothing.png` | 重复点击一键完成：「这个分类今天已经全部达标了」 |
| 25 | `25-complete-all-skipped.png` | 部分跳过：同时出现「成功一键打卡 1 条记录」与「有 4 条记录已达标，已自动跳过」（失败分支需模拟写库异常，未截图） |

## 五、提醒

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 26 | `26-notification-prompt.png` | 设置页「通知权限」卡片：未授权状态 + 「开启通知权限」按钮 + 页面关闭/休眠的提示 |
| 27 | `27-browser-notification.png` | 到点提醒：页面内提醒卡片「早睡 · 打卡提醒 / 第 1 次还没打卡，现在补上吧」+ 「打卡」按钮（通知权限已授予时同时推送系统通知，系统通知本身由浏览器渲染，无法在无头环境下截取） |
| 28 | `28-reminder-skip-when-done.png` | 已达标时同一条规则不再打扰：页面无提醒卡片，早睡行显示「已达标」 |

## 六、设置与引导

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 29 | `29-settings-timezone.png` | 设置页：功能演示 / 通知权限 / 时区（Asia/Shanghai、Asia/Tokyo 优先）+ 当前生效时区与风险提示 / 界面语言与主题 / 账号 |
| 30 | `30-timezone-confirm.png` | 切换时区的二次确认弹窗（说明只影响此后写入与今天判定） |
| 31 | `31-language-en.png` | 英文界面（设置页整页），语言为下拉列表 |
| 32 | `32-language-ja.png` | 日语界面（看板） |
| 33 | `33-theme-dark.png` | 深色模式看板 |
| 34 | `34-tour-step1.png` | 新手引导第 1 步（第 1/6 步，高亮「分类」导航 + 气泡卡片） |
| 35 | `35-tour-step6.png` | 引导第 6 步（高亮「设置」，文案说明多语言与时区） |
| 36 | `36-tour-replay.png` | 设置页「功能演示」卡片与「重看功能演示」入口 |
| 68 | `68-logout-confirm.png` | 退出登录二次确认弹窗 |
| 69 | `69-notification-granted.png` | 通知权限已授予状态下的同一张卡片（状态标签为「通知权限已开启」） |

## 七、关于与协议

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 38 | `38-about-privacy.png` | 关于页默认 tab：隐私政策（收集哪些数据 + 数据用途），顶部四个 tab |
| 38b | `38b-legal-privacy.png` | 独立页 `/legal/privacy`：注册页与关于页链接过去的隐私政策全文（含更新日期） |
| 39 | `39-legal-terms.png` | 独立页 `/legal/terms`：用户协议（使用规范 + 免责说明 + 协议变更） |
| 40a | `40a-about-feedback.png` | 关于页「意见反馈」tab（联系邮箱） |
| 40b | `40b-about-changelog.png` | 关于页「版本记录」tab（v1.0.0 标题 + 日期） |

## 八、移动端（390×844）

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 41 | `41-mobile-dashboard.png` | 看板单列布局 + 底部 5 项导航（看板 / 分类 / 统计 / 设置 / 关于） |
| 42 | `42-mobile-categories.png` | 分类单列卡片 |
| 43 | `43-mobile-tour.png` | 引导气泡在移动端的定位（高亮底部「分类」） |
| 44 | `44-mobile-settings.png` | 设置页首屏（功能演示 / 通知权限 / 时区） |
| 44b | `44b-mobile-settings-account.png` | 设置页滚动到底：界面语言下拉、主题切换、账号与退出登录 |
| 53 | `53-mobile-stats.png` | 移动端统计页首屏，5 项底部导航，实测横向溢出 0px |
| 53b | `53b-mobile-stats-list.png` | 移动端统计页滚动到各习惯打卡次数列表 |
| 70 | `70-mobile-about.png` | 移动端关于页：tab 横向排列可滚动，隐私政策正文 |
| 71 | `71-mobile-habit-form.png` | 移动端新增习惯表单首屏（名称 / 分类 / 频率 / 次数 / 图标 / 颜色） |
| 71b | `71b-mobile-habit-reminder.png` | 移动端习惯表单滚动到提醒配置（开启提醒后的次数与时刻） |

## 九、统计页（周 / 月 / 年）

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 49 | `49-stats-week.png` | 整体周统计（导航第 3 项）：周期总打卡 34 / 已打卡习惯 6/8 / 完成率 + 本周每日热力方格 + 各习惯打卡次数 |
| 50 | `50-stats-month.png` | 月统计：当月每日热力方格（首日按星期对齐）+ 各习惯本月次数 |
| 51 | `51-stats-year.png` | 年统计：1–12 月月度打卡数与完成率（不渲染全年日历）；没有应打卡基数的月份完成率显示「—」+ 两列习惯列表 |
| 52 | `52-stats-empty.png` | 空周期（账号 B）：打卡数 / 习惯数为 0，完成率显示「—」并提示「该周期还没有应打卡记录」，正文为「该周期暂无打卡记录，快去完成习惯打卡吧」 |
| 54 | `54-stats-habit-week.png` | 单习惯周统计（选中「服药」）：统计范围 chips + 周期总打卡 / 打卡天数 / 完成率 |
| 73 | `73-stats-habit-month.png` | 单习惯月统计：热力方格与指标同步切到所选习惯 |
| 55 | `55-stats-habit-year.png` | 单习惯年统计：切换年后仍保持所选习惯，月度分布同步（无应打卡基数的月份为「—」） |
| 74 | `74-stats-last-week.png` | 上周（offset=1）：周期切换按钮生效，范围文案带具体日期；该周习惯尚未创建，应打卡为 0，完成率显示「—」而不是 0% |
| 76 | `76-stats-habit-empty.png` | 单习惯空周期（冥想，从未打卡）：完成率 0%（该周仍有应打卡基数 1 次）+「该周期这个习惯还没有打卡记录，去完成一次吧」 |

## 十、工程与验证

| 编号 | 文件名 | 内容要点 |
| --- | --- | --- |
| 45 | `45-schema-rls.png` | Supabase SQL Editor 执行 `supabase/schema.sql`：编辑器内可见脚本头部说明，结果区为 **Success. No rows returned**（脚本幂等，可重复执行） |
| 45b | `45b-rls-policies-1.png` ~ `45b-rls-policies-3.png` | `pg_policies` 策略明细：共 20 条（5 张业务表 × select/insert/update/delete 各 1 条），USING / WITH CHECK 全部为 `user_id = auth.uid()`；结果一屏放不下，分三段截 |
| 45c | `45c-table-rows.png` | 五张业务表真实行数：profiles / categories / habits / check_ins / habit_reminders（两个演示账号的数据） |
| 46 | `46-selftest.png` | `npm run test:streak` 终端输出：8 组共 36 项边界用例全部通过 |
| 47 | `47-build.png` | `npm run build` 终端输出：编译通过 + 13 条路由表（全部为动态服务端渲染） |
| 48 | `48-rls-two-accounts.png` | 两个真实账号交叉验证：A 用自己的 token 只读到自己的 8 行；显式查询 B 的 habits / check_ins 均返回 0 行；匿名密钥无数据 |
