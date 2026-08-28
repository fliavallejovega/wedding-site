import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface Props {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: Props) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-16 px-6 text-center", className)}>
      {Icon && (
        <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center mb-4">
          <Icon className="h-6 w-6 text-neutral-400" />
        </div>
      )}
      <p className="text-sm font-semibold text-neutral-700 mb-1">{title}</p>
      {description && <p className="text-xs text-neutral-400 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
