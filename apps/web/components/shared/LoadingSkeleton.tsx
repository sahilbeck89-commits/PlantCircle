import { cn } from "@/lib/utils";

interface LoadingSkeletonProps {
  variant?: "dashboard" | "care-card" | "card";
  className?: string;
}

function PulseBlock({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-[12px] bg-[#E4E7DC]/80", className)}
    />
  );
}

export function LoadingSkeleton({
  variant = "card",
  className,
}: LoadingSkeletonProps) {
  if (variant === "care-card") {
    return (
      <div className={cn("mx-auto w-full max-w-md space-y-5", className)}>
        <PulseBlock className="h-72 w-full rounded-[18px]" />
        <div className="space-y-3 rounded-[18px] border border-[#E4E7DC] bg-white p-6">
          <PulseBlock className="h-7 w-3/5" />
          <PulseBlock className="h-4 w-2/5" />
          <div className="grid grid-cols-2 gap-3 pt-3">
            <PulseBlock className="h-20 w-full" />
            <PulseBlock className="h-20 w-full" />
          </div>
          <PulseBlock className="mt-4 h-14 w-full rounded-[14px]" />
        </div>
      </div>
    );
  }

  if (variant === "dashboard") {
    return (
      <div className={cn("space-y-8", className)}>
        <div className="space-y-2">
          <PulseBlock className="h-8 w-64" />
          <PulseBlock className="h-4 w-48" />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <PulseBlock className="h-28 w-full rounded-[16px]" />
          <PulseBlock className="h-28 w-full rounded-[16px]" />
          <PulseBlock className="h-28 w-full rounded-[16px]" />
          <PulseBlock className="h-28 w-full rounded-[16px]" />
        </div>
        <PulseBlock className="h-64 w-full rounded-[16px]" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-[16px] border border-[#E4E7DC] bg-white p-5 space-y-3",
        className
      )}
    >
      <PulseBlock className="h-40 w-full" />
      <PulseBlock className="h-5 w-2/3" />
      <PulseBlock className="h-4 w-1/2" />
    </div>
  );
}

