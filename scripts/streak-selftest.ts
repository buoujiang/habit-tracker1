/**
 * 连续天数 / 达标判定 自测脚本
 * 运行：npm run test:streak
 *
 * 覆盖需求中最容易写错的边界：
 * 1. 每日 N 次只打 2 次不算达标
 * 2. 昨天达标、今天还没打，连续天数不清零
 * 3. 昨天今天都没达标，连续天数归零
 * 4. 跨月（1/31 → 2/1）、跨年（12/31 → 1/1）
 * 5. 闰年 2/29（2024 存在，2023 不存在）
 * 6. 23:59 与 00:00 的时区换算边界
 * 7. 周 / 月 / 年频率「同一天只记 1 次」与周期进度
 */

import {
  addDays,
  eachDay,
  periodRange,
  timeInTimeZone,
  todayInTimeZone,
  weekdayIndex,
} from "../lib/dates";
import {
  calculateStreak,
  dailyTarget,
  groupCounts,
  habitCompleteDays,
  isCompleteOn,
  overallCompleteDays,
  periodProgress,
  todayOverview,
} from "../lib/habits";

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
    return;
  }
  failed += 1;
  console.error(`  ✗ ${name}`, detail === undefined ? "" : JSON.stringify(detail));
}

function equal(name: string, actual: unknown, expected: unknown): void {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), { actual, expected });
}

const daily3 = { id: "h1", frequency_type: "daily" as const, frequency_target: 3 };
const weekly3 = { id: "h2", frequency_type: "weekly" as const, frequency_target: 3 };
const daily1 = { id: "h3", frequency_type: "daily" as const, frequency_target: 1 };

console.log("\n[1] 每日 3 次：打 2 次不算达标");
equal("dailyTarget(daily 3) = 3", dailyTarget(daily3), 3);
check("2 条记录未达标", isCompleteOn(daily3, 2) === false);
check("3 条记录达标", isCompleteOn(daily3, 3) === true);
{
  const counts = groupCounts([
    { habit_id: "h1", check_date: "2026-12-16", occurrence_no: 1 },
    { habit_id: "h1", check_date: "2026-12-16", occurrence_no: 2 },
  ]);
  const days = habitCompleteDays(daily3, counts.get("h1")!);
  check("2/3 当天不计入达标日", days.size === 0);
}

console.log("\n[2] 昨天达标、今天还没打：连续天数不清零");
{
  const today = "2026-12-16";
  const days = new Set(["2026-12-13", "2026-12-14", "2026-12-15"]);
  const streak = calculateStreak(days, today);
  equal("current = 3（从昨天起算）", streak.current, 3);
  equal("longest = 3", streak.longest, 3);
}

console.log("\n[3] 昨天、今天都没达标：连续天数归零");
{
  const today = "2026-12-16";
  const days = new Set(["2026-12-12", "2026-12-13"]);
  const streak = calculateStreak(days, today);
  equal("current = 0", streak.current, 0);
  equal("longest = 2", streak.longest, 2);
}

console.log("\n[4] 跨月与跨年");
{
  equal("1/31 + 1 天 = 2/1", addDays("2026-01-31", 1), "2026-02-01");
  equal("2/28(平年) + 1 天 = 3/1", addDays("2026-02-28", 1), "2026-03-01");
  equal("12/31 + 1 天 = 次年 1/1", addDays("2026-12-31", 1), "2027-01-01");
  equal("1/1 - 1 天 = 上一年 12/31", addDays("2026-01-01", -1), "2025-12-31");

  const streak = calculateStreak(new Set(["2026-01-30", "2026-01-31", "2026-02-01"]), "2026-02-01");
  equal("1/30 → 2/1 连续 3 天", streak.current, 3);

  const yearStreak = calculateStreak(
    new Set(["2026-12-30", "2026-12-31", "2027-01-01"]),
    "2027-01-01",
  );
  equal("12/30 → 1/1 连续 3 天", yearStreak.current, 3);
}

console.log("\n[5] 闰年 2/29");
{
  equal("2024-02-28 + 1 = 2024-02-29", addDays("2024-02-28", 1), "2024-02-29");
  equal("2024-02-29 + 1 = 2024-03-01", addDays("2024-02-29", 1), "2024-03-01");
  equal("2023-02-28 + 1 = 2023-03-01", addDays("2023-02-28", 1), "2023-03-01");

  const leap = calculateStreak(new Set(["2024-02-28", "2024-02-29", "2024-03-01"]), "2024-03-01");
  equal("闰年 2/28 → 3/1 连续 3 天", leap.current, 3);

  equal("闰年 2 月共 29 天", eachDay("2024-02-01", "2024-02-29").length, 29);
  equal("平年 2 月共 28 天", eachDay("2023-02-01", "2023-02-28").length, 28);
}

console.log("\n[6] 23:59 / 00:00 时区换算");
{
  // UTC 16:00 = 上海次日 00:00；UTC 15:59 = 上海当天 23:59
  equal("UTC 15:59 → 上海 23:59（当天）", todayInTimeZone("Asia/Shanghai", new Date(Date.UTC(2026, 0, 1, 15, 59))), "2026-01-01");
  equal("UTC 16:00 → 上海次日 00:00", todayInTimeZone("Asia/Shanghai", new Date(Date.UTC(2026, 0, 1, 16, 0))), "2026-01-02");
  equal("UTC 15:00 → 东京次日 00:00", todayInTimeZone("Asia/Tokyo", new Date(Date.UTC(2026, 0, 1, 15, 0))), "2026-01-02");
  equal("上海 23:59 的时刻", timeInTimeZone("Asia/Shanghai", new Date(Date.UTC(2026, 0, 1, 15, 59))), "23:59");
  equal("上海 00:00 的时刻", timeInTimeZone("Asia/Shanghai", new Date(Date.UTC(2026, 0, 1, 16, 0))), "00:00");
}

console.log("\n[7] 周 / 月 / 年频率：同日只记 1 次 + 周期进度");
{
  equal("weekly 的单日目标恒为 1", dailyTarget(weekly3), 1);
  check("weekly 同日 1 条即达标", isCompleteOn(weekly3, 1) === true);

  const today = "2026-12-16"; // 周三
  equal("weekdayIndex(周三) = 3", weekdayIndex(today), 3);
  const week = periodRange("weekly", today);
  equal("本周区间", week, { start: "2026-12-14", end: "2026-12-20" });

  const counts = groupCounts([
    { habit_id: "h2", check_date: "2026-12-14", occurrence_no: 1 },
    { habit_id: "h2", check_date: "2026-12-14", occurrence_no: 1 },
    { habit_id: "h2", check_date: "2026-12-15", occurrence_no: 1 },
  ]);
  const progress = periodProgress(weekly3, counts.get("h2")!, today);
  equal("本周达标天数 2（同日重复不重复计数）", progress.done, 2);
  equal("周期目标 3", progress.target, 3);

  const yearRange = periodRange("yearly", today);
  equal("本年区间", yearRange, { start: "2026-01-01", end: "2026-12-31" });
  const monthRange = periodRange("monthly", today);
  equal("本月区间", monthRange, { start: "2026-12-01", end: "2026-12-31" });
}

console.log("\n[8] 总览口径：当天至少一个习惯达标即为达标日");
{
  const today = "2026-12-16";
  const counts = groupCounts([
    // h1（每日 3 次）只打了 2 次 → 不达标
    { habit_id: "h1", check_date: today, occurrence_no: 1 },
    { habit_id: "h1", check_date: today, occurrence_no: 2 },
    // h3（每日 1 次）打了 1 次 → 达标
    { habit_id: "h3", check_date: today, occurrence_no: 1 },
  ]);
  const overall = overallCompleteDays([daily3, daily1], counts);
  check("总览达标日包含今天", overall.has(today));

  const overview = todayOverview([daily3, daily1], counts, today);
  equal("今日进度 done = 3", overview.done, 3); // min(2,3) + min(1,1)
  equal("今日进度 target = 4", overview.target, 4);
}

console.log(`\n结果：通过 ${passed} 项，失败 ${failed} 项\n`);
if (failed > 0) process.exitCode = 1;
