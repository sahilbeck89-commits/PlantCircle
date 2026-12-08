"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, LogOut } from "lucide-react";
import { User } from "@/types";
import { getCurrentUser, logoutUser } from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((res) => {
        if (active) setUser(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load profile."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    await logoutUser();
    router.push("/login");
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Profile"
        subtitle="Your community identity shown when you log plant care."
      />

      {errorMessage ? (
        <EmptyState
          title="Sign in to view your profile"
          description={errorMessage}
          action={
            <Link href="/login?next=/profile">
              <Button size="sm">Sign in</Button>
            </Link>
          }
        />
      ) : !user ? (
        <LoadingSkeleton />
      ) : (
        <Card elevation="resting" className="max-w-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-[#245C43] text-lg font-medium text-white">
              {user.avatarInitials}
            </div>
            <div>
              <h2 className="text-xl font-medium text-[#26352B]">
                {user.name}
              </h2>
              <p className="text-sm text-[#5A6B5F]">{user.role}</p>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#E4E7DC] pt-5 text-sm">
            <div className="flex items-center gap-2.5 text-[#5A6B5F]">
              <ShieldCheck className="h-4 w-4 text-[#245C43]" aria-hidden="true" />
              <span>Authenticated via Supabase Auth</span>
            </div>
          </div>

          <div className="pt-2">
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
