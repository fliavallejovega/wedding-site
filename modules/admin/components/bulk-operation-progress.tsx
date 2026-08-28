import { cn } from "@/lib/utils";

export type BulkOperationProgressState = {
  kind: string;
  done: number;
  total: number;
  label: string;
};

export function BulkOperationProgress({
  progress,
  barClass = "bg-emerald-500",
  trackClass = "bg-neutral-700",
  className,
}: {
  progress: BulkOperationProgressState;
  barClass?: string;
  trackClass?: string;
  className?: string;
}) {
  const percent =
    progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0;
  const remaining = Math.max(0, progress.total - progress.done);

  return (
    <div className={cn("w-full space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium">{progress.label}</span>
        <span className="shrink-0 tabular-nums text-neutral-400">
          {progress.done}/{progress.total} · {remaining} restantes ({percent}%)
        </span>
      </div>
      <div className={cn("h-2 overflow-hidden rounded-full", trackClass)}>
        <div
          className={cn("h-full rounded-full transition-all duration-300", barClass)}
          style={{ width: `${percent}%` }}
          role="progressbar"
          aria-valuenow={progress.done}
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-label={progress.label}
        />
      </div>
    </div>
  );
}
