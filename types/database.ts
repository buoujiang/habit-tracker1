/**
 * 数据库类型定义（对应 supabase/schema.sql 中的五张表）
 * 全项目统一从这里取类型，禁止随手写 any。
 */

/** 习惯目标频率类型 */
export type FrequencyType = "daily" | "weekly" | "monthly" | "yearly";

/** 界面语言 */
export type AppLanguage = "zh" | "ja" | "en";

export type ProfileRow = {
  id: string;
  email: string;
  onboarding_done: boolean;
  onboarding_skipped: boolean;
  timezone: string | null;
  language: AppLanguage | null;
  created_at: string;
  updated_at: string;
}

export type CategoryRow = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string | null;
  sort_order: number;
  /** 系统自动创建的「默认分类」标记：界面按当前语言显示名称 */
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export type HabitRow = {
  id: string;
  user_id: string;
  category_id: string;
  name: string;
  frequency_type: FrequencyType;
  /** daily 时即「每日次数 N」；weekly/monthly/yearly 时为周期目标次数 */
  frequency_target: number;
  icon: string | null;
  color: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export type CheckInRow = {
  id: string;
  user_id: string;
  habit_id: string;
  /** 按用户时区换算后的当地日期，形如 2026-12-16 */
  check_date: string;
  /** 当天第几次打卡，从 1 开始 */
  occurrence_no: number;
  created_at: string;
}

export type HabitReminderRow = {
  id: string;
  user_id: string;
  habit_id: string;
  /** 用户所选时区下的时刻，形如 20:00:00 */
  remind_time: string;
  /** daily 型：对应第几次打卡；其余频率为 null */
  occurrence_no: number | null;
  repeat_type: FrequencyType;
  /** 1=周一 ... 7=周日 */
  repeat_weekdays: number[] | null;
  repeat_day_of_month: number | null;
  repeat_month: number | null;
  repeat_day: number | null;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

type TableDef<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDef<
        ProfileRow,
        Partial<Omit<ProfileRow, "created_at" | "updated_at">> & { id: string; email: string },
        Partial<Omit<ProfileRow, "id" | "created_at">>
      >;
      categories: TableDef<
        CategoryRow,
        Partial<Omit<CategoryRow, "created_at" | "updated_at">> & { user_id: string; name: string },
        Partial<Omit<CategoryRow, "id" | "created_at">>
      >;
      habits: TableDef<
        HabitRow,
        Partial<Omit<HabitRow, "created_at" | "updated_at">> & {
          user_id: string;
          category_id: string;
          name: string;
          frequency_type: FrequencyType;
          frequency_target: number;
        },
        Partial<Omit<HabitRow, "id" | "created_at">>
      >;
      check_ins: TableDef<
        CheckInRow,
        Partial<Omit<CheckInRow, "created_at">> & {
          user_id: string;
          habit_id: string;
          check_date: string;
        },
        Partial<Omit<CheckInRow, "id" | "created_at">>
      >;
      habit_reminders: TableDef<
        HabitReminderRow,
        Partial<Omit<HabitReminderRow, "created_at" | "updated_at">> & {
          user_id: string;
          habit_id: string;
          remind_time: string;
          repeat_type: FrequencyType;
        },
        Partial<Omit<HabitReminderRow, "id" | "created_at">>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      /** 登录时判断邮箱是否已注册（只返回布尔，不返回账号信息） */
      email_registered: {
        Args: { p_email: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Profile = ProfileRow;
export type Category = CategoryRow;
export type Habit = HabitRow;
export type CheckIn = CheckInRow;
export type HabitReminder = HabitReminderRow;

