import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <div className="pt-12 space-y-8">
      <div className="flex justify-between items-end">
        <Skeleton className="h-16 w-48" />
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="space-y-0 hairline-t">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="grid grid-cols-12 gap-3 hairline-b py-4 px-1">
            <div className="col-span-5 space-y-1">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
            <Skeleton className="col-span-2 h-4 ml-auto w-10" />
            <Skeleton className="col-span-2 h-4 ml-auto w-16" />
            <Skeleton className="col-span-2 h-4 ml-auto w-16" />
            <Skeleton className="col-span-1 h-4 ml-auto w-10" />
          </div>
        ))}
      </div>
    </div>
  );
}
