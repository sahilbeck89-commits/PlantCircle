import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: "flat" | "resting" | "floating";
}

export function Card({
  className,
  elevation = "resting",
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-[16px] bg-white text-[#26352B]",
        elevation === "flat" && "elevation-flat",
        elevation === "resting" && "elevation-resting",
        elevation === "floating" && "elevation-floating",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex flex-col gap-1.5 p-6", className)} {...props} />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-6 pb-6", className)} {...props} />;
}

