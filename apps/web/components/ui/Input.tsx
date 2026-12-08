import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          "flex h-11 w-full rounded-[12px] border border-[#D2D8C8] bg-white px-3.5 py-2 text-sm text-[#26352B] placeholder:text-[#7C8B80] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#245C43]/30 focus-visible:border-[#245C43] disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

