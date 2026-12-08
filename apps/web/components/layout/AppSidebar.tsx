"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Sprout, Users, Calendar, MessageSquare, UserCircle, QrCode, LogOut } from "lucide-react";
import { PlantCircleLogo } from "@/components/shared/PlantCircleLogo";
import { logoutUser } from "@/lib/data";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/plants", label: "My Plants", icon: Sprout },
  { href: "/schedules", label: "Schedules", icon: Calendar },
  { href: "/groups", label: "Groups", icon: Users },
  { href: "/community", label: "Community", icon: MessageSquare },
  { href: "/profile", label: "Profile", icon: UserCircle },
];

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await logoutUser();
    router.push("/login");
  }

  return (
    <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E4E7DC] lg:bg-white/80 lg:sticky lg:top-0 lg:h-screen">
      <div className="flex h-16 items-center px-6 border-b border-[#E4E7DC]">
        <PlantCircleLogo href="/" />
      </div>

      <nav className="flex-1 space-y-1.5 px-4 py-6" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-[#245C43] text-white"
                  : "text-[#5A6B5F] hover:bg-[#F7F8F2] hover:text-[#26352B]"
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-[#E4E7DC] p-4">
        <Link
          href="/p/qr_monstera_01"
          className="flex items-center gap-3 rounded-[14px] border border-[#E4E7DC] bg-[#F7F8F2] p-3 text-xs transition-colors hover:border-[#A8BFA3]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#245C43]/10 text-[#245C43]">
            <QrCode className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-medium text-[#26352B]">
              Try Public QR Card
            </span>
            <span className="block truncate text-[#5A6B5F]">
              Preview scan view
            </span>
          </span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-[12px] px-3.5 py-2 text-xs font-medium text-[#5A6B5F] transition-colors hover:bg-[#F7F8F2] hover:text-[#26352B] cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}

