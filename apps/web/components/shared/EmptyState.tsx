import React from "react";
import { Sprout } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[#D2D8C8] bg-white/70 px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#A8BFA3]/25 text-[#245C43]">
        {icon ?? <Sprout className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-medium text-[#26352B]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#5A6B5F]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

