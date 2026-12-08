"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Sprout, Users, Calendar, MessageSquare, UserCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/plants", label: "Plants", icon: Sprout },
  { href: "/schedules", label: "Schedules", icon: Calendar },
  { href: "/groups", label: "Groups", icon: Users },
  { href: "/community", label: "Community", icon: MessageSquare },
  { href: "/profile", label: "Profile", icon: UserCircle },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E4E7DC] bg-white/95 backdrop-blur-xs lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-6 px-1 py-1.5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[12px] px-2 py-1.5 text-[11px] font-medium transition-colors",
                isActive
                  ? "text-[#245C43] bg-[#A8BFA3]/20"
                  : "text-[#5A6B5F] hover:text-[#26352B]"
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

