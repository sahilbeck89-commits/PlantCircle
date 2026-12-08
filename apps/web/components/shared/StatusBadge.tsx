import { WateringStatus } from "@/types";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: WateringStatus;
  className?: string;
}

const STATUS_CONFIG: Record<
  WateringStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  overdue: {
    label: "Overdue",
    dotClass: "bg-[#B85438]",
    badgeClass: "bg-[#FDF2EE] text-[#9A4026] border-[#F0CFC4]",
  },
  due_today: {
    label: "Due today",
    dotClass: "bg-[#C79A28]",
    badgeClass: "bg-[#E8C978]/25 text-[#6D5310] border-[#E8C978]/60",
  },
  healthy: {
    label: "On schedule",
    dotClass: "bg-[#245C43]",
    badgeClass: "bg-[#A8BFA3]/25 text-[#245C43] border-[#A8BFA3]/55",
  },
  recently_watered: {
    label: "Watered recently",
    dotClass: "bg-[#245C43]",
    badgeClass: "bg-[#EBF2EC] text-[#245C43] border-[#C5D8C6]",
  },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        config.badgeClass,
        className
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", config.dotClass)}
        aria-hidden="true"
      />
      {config.label}
    </span>
  );
}

