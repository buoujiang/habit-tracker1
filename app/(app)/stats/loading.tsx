import { Card, Skeleton } from "@/components/ui/card";

/** 骨架屏：统计页加载态 */
export default function StatsLoading() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-7 w-36" />
      </div>

      <Card className="space-y-5 p-5">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-8 w-40" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-6 w-16 rounded-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-16 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-40 rounded-md" />
      </Card>
    </div>
  );
}
