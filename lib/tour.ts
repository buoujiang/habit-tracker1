/**
 * 新手引导配置：步骤、锚点与本地缓存键。
 * 高亮遮罩与气泡卡片全部自建（不引入大型库），移动端同样可用。
 */

/** 设置页「重看功能演示」通过这个事件通知引导组件重新开始 */
export const TOUR_START_EVENT = "habitflow:start-tour";

/** 本地兜底：避免刷新后重复自动弹出（数据库 profiles 是主来源） */
export const TOUR_STORAGE_KEY = "habitflow.tour-state";

export type TourStep = {
  titleKey: string;
  bodyKey: string;
  /** 高亮目标：data-tour 属性选择器；找不到时退化为居中气泡 */
  target: string;
};

export const TOUR_STEPS: TourStep[] = [
  { titleKey: "tour.s1Title", bodyKey: "tour.s1Body", target: '[data-tour="nav-categories"]' },
  { titleKey: "tour.s2Title", bodyKey: "tour.s2Body", target: '[data-tour="habit-new"]' },
  { titleKey: "tour.s3Title", bodyKey: "tour.s3Body", target: '[data-tour="habit-checkin"]' },
  { titleKey: "tour.s4Title", bodyKey: "tour.s4Body", target: '[data-tour="category-complete"]' },
  { titleKey: "tour.s5Title", bodyKey: "tour.s5Body", target: '[data-tour="stats"]' },
  { titleKey: "tour.s6Title", bodyKey: "tour.s6Body", target: '[data-tour="nav-settings"]' },
];
