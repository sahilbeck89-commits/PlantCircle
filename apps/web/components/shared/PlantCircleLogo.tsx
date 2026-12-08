import Link from "next/link";
import { cn } from "@/lib/utils";

interface PlantCircleLogoProps {
  className?: string;
  href?: string;
  size?: "sm" | "md";
}

export function PlantCircleLogo({
  className,
  href = "/",
  size = "md",
}: PlantCircleLogoProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-[12px] bg-[#245C43] text-white",
          size === "sm" ? "h-8 w-8" : "h-9 w-9"
        )}
        aria-hidden="true"
      >
        <svg
          width={size === "sm" ? "18" : "20"}
          height={size === "sm" ? "18" : "20"}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeOpacity="0.35"
          />
          <path
            d="M8.5 15.5C8.5 11.2 11.4 8.2 16.2 7.8C15.8 12.6 12.8 15.5 8.5 15.5Z"
            fill="#A8BFA3"
          />
          <path
            d="M8.5 15.5C10.4 13.6 12.5 11.7 14.8 9.4"
            stroke="#245C43"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span
        className={cn(
          "font-medium tracking-tight text-[#26352B]",
          size === "sm" ? "text-base" : "text-lg"
        )}
      >
        PlantCircle
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center focus-visible:outline-none">
      {content}
    </Link>
  );
}

