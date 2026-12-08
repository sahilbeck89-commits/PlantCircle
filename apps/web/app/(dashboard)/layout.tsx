import React from "react";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { PlantCircleLogo } from "@/components/shared/PlantCircleLogo";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex bg-[#F7F8F2] text-[#26352B]">
      <AppSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E4E7DC] bg-[#F7F8F2]/95 px-4 backdrop-blur-xs lg:hidden">
          <PlantCircleLogo href="/" size="sm" />
        </header>

        <main className="flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pt-8 lg:px-10 lg:py-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}

