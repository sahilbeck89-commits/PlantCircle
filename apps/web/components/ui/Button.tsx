import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[14px] text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#245C43]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F2] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[#245C43] text-white hover:bg-[#1D4B36] shadow-xs",
        secondary:
          "bg-[#A8BFA3]/25 text-[#26352B] hover:bg-[#A8BFA3]/40 border border-[#D2D8C8]",
        outline:
          "bg-white text-[#26352B] border border-[#D2D8C8] hover:bg-[#F7F8F2]",
        ghost:
          "text-[#26352B] hover:bg-[#245C43]/8",
        accent:
          "bg-[#E8C978] text-[#26352B] hover:bg-[#DFBE66]",
      },
      size: {
        sm: "h-9 px-3.5 text-xs",
        md: "h-11 px-5 text-sm",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

