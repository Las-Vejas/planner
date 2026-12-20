import { Skeleton } from "@/components/ui/skeleton";

export function DaySkeleton() {
  return (
    <div className="grid gap-3">
      <Skeleton className="h-12 w-full" />
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-xl" />
      ))}
    </div>
  );
}
