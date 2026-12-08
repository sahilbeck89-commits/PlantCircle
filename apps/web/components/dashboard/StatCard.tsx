import React from "react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number | string;
  helper?: string;
  icon: React.ReactNode;
  tone?: "default" | "attention" | "success";
  className?: string;
}

export function StatCard({
  label,
  value,
  helper,
  icon,
  tone = "default",
  className,
}: StatCardProps) {
  return (
    <Card elevation="resting" className={cn("p-5 sm:p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-[#5A6B5F]">
            {label}
          </p>
          <p className="text-2xl font-medium tracking-tight text-[#26352B] sm:text-3xl">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]",
            tone === "attention" && "bg-[#E8C978]/30 text-[#6D5310]",
            tone === "success" && "bg-[#A8BFA3]/25 text-[#245C43]",
            tone === "default" && "bg-[#F7F8F2] text-[#245C43]"
          )}
          aria-hidden="true"
        >
          {icon}
        </div>
      </div>
      {helper && (
        <p className="mt-3 text-xs text-[#5A6B5F]">{helper}</p>
      )}
    </Card>
  );
}

