import { Card, Skeleton } from "@/components/ui/card";

/** 骨架屏：看板加载态 */
export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-7 w-36" />
      </div>

      <Card className="flex flex-col items-center gap-5 p-5 sm:flex-row">
        <Skeleton className="size-[132px] rounded-full" />
        <div className="grid w-full grid-cols-3 gap-2">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-16 rounded-md" />
          ))}
        </div>
      </Card>

      {[0, 1].map((group) => (
        <div key={group} className="space-y-2">
          <Skeleton className="h-4 w-32" />
          {[0, 1].map((row) => (
            <Skeleton key={row} className="h-[76px] rounded-md" />
          ))}
        </div>
      ))}
    </div>
  );
}
