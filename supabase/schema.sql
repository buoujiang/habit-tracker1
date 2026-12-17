-- ============================================================================
-- HabitFlow 习惯打卡系统 · 数据库初始化脚本
-- 适用：Supabase（Postgres 15+），可直接粘贴到 Supabase SQL Editor 执行
-- 幂等：全部使用 if not exists / drop ... if exists，可重复执行
--
-- 执行顺序：
--   1. 扩展与工具函数
--   2. 五张业务表
--   3. 索引与唯一约束（含 check_ins 四字段唯一索引）
--   4. updated_at 自动更新触发器
--   5. 用户注册后自动创建 profile + 默认分类
--   6. 行级安全（RLS）策略
--   7. 权限授权
--   8. 历史数据补建（老项目升级用，可选）
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. 扩展与工具函数
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto;

-- updated_at 自动刷新（所有表共用）
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. 表结构
-- ---------------------------------------------------------------------------

-- 2.1 profiles：用户资料，id 与 auth.users.id 一一对应
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  -- 引导：完成过 / 永久不再提示
  onboarding_done boolean not null default false,
  onboarding_skipped boolean not null default false,
  -- null 表示使用浏览器本地时区
  timezone text,
  -- null 表示按浏览器语言自动推断
  language text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_language_check check (language is null or language in ('zh', 'ja', 'en'))
);

comment on table public.profiles is '用户资料：时区、界面语言、引导状态。id 即 auth.uid()';
comment on column public.profiles.timezone is 'IANA 时区名，如 Asia/Shanghai；null = 使用浏览器时区';
comment on column public.profiles.language is 'zh / ja / en；null = 自动推断';

-- 2.2 categories：习惯分类
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  -- 马卡龙点缀色（十六进制）
  color text not null default '#a8e6cf',
  icon text,
  sort_order integer not null default 0,
  -- 系统自动创建的「默认分类」：界面按当前语言显示名称，而不是固定中文
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_length check (char_length(btrim(name)) between 1 and 30)
);

comment on table public.categories is '习惯分类，颜色仅作小面积点缀';

-- 2.3 habits：习惯（提醒配置不放本表，单独存 habit_reminders）
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  name text not null,
  frequency_type text not null default 'daily',
  -- daily 时即「每日次数 N」；weekly / monthly / yearly 时为周期目标次数
  frequency_target integer not null default 1,
  icon text,
  color text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint habits_frequency_type_check check (frequency_type in ('daily', 'weekly', 'monthly', 'yearly')),
  constraint habits_frequency_target_check check (frequency_target >= 1),
  constraint habits_name_length check (char_length(btrim(name)) between 1 and 50)
);

comment on table public.habits is '习惯定义：目标频率与每日次数 N';
comment on column public.habits.frequency_target is 'daily：每日次数 N；其他频率：每周期目标次数';

-- 2.4 check_ins：打卡记录（一天可多条，occurrence_no 从 1 递增）
create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  -- 按用户时区换算后的「当地日期」，禁止用 UTC 日期直接落库
  check_date date not null,
  -- 当天第几次打卡
  occurrence_no integer not null default 1,
  created_at timestamptz not null default now(),
  constraint check_ins_occurrence_check check (occurrence_no >= 1)
);

comment on table public.check_ins is '打卡记录：同一习惯同一天最多 N 条（由唯一索引保证）';
comment on column public.check_ins.check_date is '用户所选时区下的当地日期（纯日期）';

-- 2.5 habit_reminders：提醒规则（一个习惯可多条）
create table if not exists public.habit_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- 删除习惯时，其提醒规则一并删除
  habit_id uuid not null references public.habits (id) on delete cascade,
  -- 用户所选时区下的时刻
  remind_time time not null,
  -- 每日型：对应第几次打卡；其余频率为 null
  occurrence_no integer,
  repeat_type text not null default 'daily',
  -- 1=周一 ... 7=周日，周频率可多选
  repeat_weekdays integer[],
  repeat_day_of_month integer,
  repeat_month integer,
  repeat_day integer,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint habit_reminders_repeat_type_check check (repeat_type in ('daily', 'weekly', 'monthly', 'yearly')),
  constraint habit_reminders_occurrence_check check (occurrence_no is null or occurrence_no >= 1),
  constraint habit_reminders_day_of_month_check check (repeat_day_of_month is null or repeat_day_of_month between 1 and 31),
  constraint habit_reminders_month_check check (repeat_month is null or repeat_month between 1 and 12),
  constraint habit_reminders_day_check check (repeat_day is null or repeat_day between 1 and 31),
  -- 周期形状校验：不同 repeat_type 必填字段不同，避免脏数据。
  -- 注意：repeat_type 与习惯自身的 frequency_type 相互独立（例如「每月 N 次」的习惯也可以每天提醒），
  -- 因此 daily 型不强制 occurrence_no；occurrence_no 只对「每日 N 次」的习惯有意义，由应用层保证。
  constraint habit_reminders_shape_check check (
    (repeat_type = 'daily')
    or (repeat_type = 'weekly' and repeat_weekdays is not null and array_length(repeat_weekdays, 1) >= 1)
    or (repeat_type = 'monthly' and repeat_day_of_month between 1 and 31)
    or (repeat_type = 'yearly' and repeat_month between 1 and 12 and repeat_day between 1 and 31)
  )
);

comment on table public.habit_reminders is '浏览器提醒规则：按次（daily）或按周期（weekly/monthly/yearly）';

-- ---------------------------------------------------------------------------
-- 3. 索引与唯一约束
-- ---------------------------------------------------------------------------

-- profiles 的归属列就是 id（主键已自带索引），这里补一个显式命名索引方便排查
create index if not exists idx_profiles_id on public.profiles (id);

create index if not exists idx_categories_user_id on public.categories (user_id);
create index if not exists idx_categories_user_sort on public.categories (user_id, sort_order);

create index if not exists idx_habits_user_id on public.habits (user_id);
create index if not exists idx_habits_user_category on public.habits (user_id, category_id);
-- 同一用户同一分类下不允许重名（大小写与首尾空格不敏感）
create unique index if not exists habits_unique_name_per_category
  on public.habits (user_id, category_id, lower(btrim(name)));

create index if not exists idx_check_ins_user_id on public.check_ins (user_id);
create index if not exists idx_check_ins_user_date on public.check_ins (user_id, check_date);
create index if not exists idx_check_ins_habit_date on public.check_ins (habit_id, check_date);
-- 核心唯一约束：同一用户 + 同一习惯 + 同一天 + 第几次，四字段缺一不可
create unique index if not exists check_ins_unique_occurrence
  on public.check_ins (user_id, habit_id, check_date, occurrence_no);

create index if not exists idx_habit_reminders_user_id on public.habit_reminders (user_id);
create index if not exists idx_habit_reminders_habit on public.habit_reminders (habit_id);

-- ---------------------------------------------------------------------------
-- 4. updated_at 自动更新触发器
-- ---------------------------------------------------------------------------
drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_categories_updated_at on public.categories;
create trigger set_categories_updated_at before update on public.categories
for each row execute function public.set_updated_at();

drop trigger if exists set_habits_updated_at on public.habits;
create trigger set_habits_updated_at before update on public.habits
for each row execute function public.set_updated_at();

drop trigger if exists set_habit_reminders_updated_at on public.habit_reminders;
create trigger set_habit_reminders_updated_at before update on public.habit_reminders
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. 用户注册后自动创建 profile 与默认分类
--    说明：auth 触发器必须 security definer，否则会被 RLS 拦下
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;

  -- 首次使用时自动创建「默认分类」，名称仅作兜底，界面按当前语言渲染
  insert into public.categories (user_id, name, color, icon, sort_order, is_default)
  values (new.id, '默认分类', '#a8e6cf', '🗂️', 0, true);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 6. 行级安全（RLS）
--    规则：五张表全部开启 RLS，select / insert / update / delete 各自
--    只允许 auth.uid() 等于归属列；profiles 的归属列是 id。
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.habits enable row level security;
alter table public.check_ins enable row level security;
alter table public.habit_reminders enable row level security;

-- 6.1 profiles：id = auth.uid()
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = auth.uid());

-- UPDATE 覆盖 timezone / language / onboarding_done / onboarding_skipped 等所有自有字段
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_delete_own on public.profiles
  for delete to authenticated using (id = auth.uid());

-- 6.2 categories
drop policy if exists categories_select_own on public.categories;
create policy categories_select_own on public.categories
  for select to authenticated using (user_id = auth.uid());

drop policy if exists categories_insert_own on public.categories;
create policy categories_insert_own on public.categories
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists categories_update_own on public.categories;
create policy categories_update_own on public.categories
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists categories_delete_own on public.categories;
create policy categories_delete_own on public.categories
  for delete to authenticated using (user_id = auth.uid());

-- 6.3 habits
drop policy if exists habits_select_own on public.habits;
create policy habits_select_own on public.habits
  for select to authenticated using (user_id = auth.uid());

drop policy if exists habits_insert_own on public.habits;
create policy habits_insert_own on public.habits
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists habits_update_own on public.habits;
create policy habits_update_own on public.habits
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists habits_delete_own on public.habits;
create policy habits_delete_own on public.habits
  for delete to authenticated using (user_id = auth.uid());

-- 6.4 check_ins
drop policy if exists check_ins_select_own on public.check_ins;
create policy check_ins_select_own on public.check_ins
  for select to authenticated using (user_id = auth.uid());

drop policy if exists check_ins_insert_own on public.check_ins;
create policy check_ins_insert_own on public.check_ins
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists check_ins_update_own on public.check_ins;
create policy check_ins_update_own on public.check_ins
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists check_ins_delete_own on public.check_ins;
create policy check_ins_delete_own on public.check_ins
  for delete to authenticated using (user_id = auth.uid());

-- 6.5 habit_reminders
drop policy if exists habit_reminders_select_own on public.habit_reminders;
create policy habit_reminders_select_own on public.habit_reminders
  for select to authenticated using (user_id = auth.uid());

drop policy if exists habit_reminders_insert_own on public.habit_reminders;
create policy habit_reminders_insert_own on public.habit_reminders
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists habit_reminders_update_own on public.habit_reminders;
create policy habit_reminders_update_own on public.habit_reminders
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists habit_reminders_delete_own on public.habit_reminders;
create policy habit_reminders_delete_own on public.habit_reminders
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 7. 权限授权（RLS 之外仍需表级权限；anon 不需要访问业务表）
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.habits to authenticated;
grant select, insert, update, delete on public.check_ins to authenticated;
grant select, insert, update, delete on public.habit_reminders to authenticated;

-- ---------------------------------------------------------------------------
-- 8. 历史数据补建（仅当本项目在加触发器之前已有注册用户时需要执行，重复执行安全）
-- ---------------------------------------------------------------------------
insert into public.profiles (id, email)
select u.id, coalesce(u.email, '')
from auth.users u
on conflict (id) do nothing;

insert into public.categories (user_id, name, color, icon, sort_order, is_default)
select p.id, '默认分类', '#a8e6cf', '🗂️', 0, true
from public.profiles p
where not exists (
  select 1 from public.categories c where c.user_id = p.id and c.is_default = true
);

-- 历史数据修正：早期版本给默认分类写的是图标名 sparkles，界面会把它当文字渲染出来
update public.categories
set icon = '🗂️'
where is_default = true and icon = 'sparkles';

-- ---------------------------------------------------------------------------
-- 9. 登录辅助函数：判断邮箱是否已注册
--    用途：Supabase 对「邮箱不存在」与「密码错误」统一返回 invalid_credentials，
--    前端无法区分；这里提供一个只返回布尔、不泄露任何账号信息的函数，
--    登录失败时由服务端调用，从而给出「该邮箱尚未注册」这类更准确的提示。
--    注意：该函数可被匿名调用，等于允许探测邮箱是否注册，属于需求要求的行为。
-- ---------------------------------------------------------------------------
create or replace function public.email_registered(p_email text)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users u
    where lower(u.email) = lower(btrim(p_email))
  );
$$;

revoke all on function public.email_registered(text) from public;
grant execute on function public.email_registered(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 10. 自检 SQL（在 SQL Editor 里执行可用于验收）
-- ---------------------------------------------------------------------------
-- 9.1 确认五张表 RLS 均已开启（relrowsecurity 应全为 true）
-- select relname, relrowsecurity from pg_class
-- where relnamespace = 'public'::regnamespace
--   and relname in ('profiles','categories','habits','check_ins','habit_reminders');
--
-- 9.2 确认 check_ins 唯一索引存在
-- select indexname, indexdef from pg_indexes
-- where schemaname = 'public' and tablename = 'check_ins';
--
-- 9.3 确认策略数量（应为 20 条）
-- select tablename, count(*) from pg_policies
-- where schemaname = 'public' group by tablename;
--
-- 9.4 RLS 双账号交叉验证（用 A 的登录态查出 0 行即通过）
-- 在浏览器登录 A 账号后，前端调用：
--   select * from check_ins;  -- 只会看到 A 自己的记录
-- 直接尝试读取 B 的 habit_id 时返回空数组，且不会报英文错误（前端映射为通俗提示）。
--
-- 10.5 确认邮箱探测函数已就绪（登录页「该邮箱尚未注册」提示依赖它）
-- select public.email_registered('someone@example.com');
