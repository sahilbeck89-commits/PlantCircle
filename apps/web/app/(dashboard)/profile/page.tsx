"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, LogOut, CheckCircle2 } from "lucide-react";
import { User } from "@/types";
import {
  getCurrentUser,
  getProfileDetails,
  logoutUser,
  updateProfile,
} from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ImageUpload } from "@/components/shared/ImageUpload";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getProfileDetails().catch(() => null)])
      .then(([res, details]) => {
        if (!active) return;
        setUser(res);
        setFullName(details?.full_name ?? res.name);
        setUsername(details?.username ?? "");
        setBio(details?.bio ?? "");
        setLocation(details?.location ?? "");
        setAvatarUrl(details?.avatar_url ?? undefined);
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

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setSavedNotice(null);
    setErrorMessage(null);
    try {
      const updated = await updateProfile({
        fullName,
        username: username || undefined,
        bio: bio || undefined,
        location: location || undefined,
        avatarUrl,
      });
      setUser((prev) =>
        prev
          ? {
              ...prev,
              name: updated.full_name || updated.username || prev.name,
            }
          : prev
      );
      setSavedNotice("Profile updated.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to update profile."
      );
    } finally {
      setIsSaving(false);
    }
  }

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

      {errorMessage && !user ? (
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
            <div className="flex h-14 w-14 overflow-hidden items-center justify-center rounded-[16px] bg-[#245C43] text-lg font-medium text-white">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                user.avatarInitials
              )}
            </div>
            <div>
              <h2 className="text-xl font-medium text-[#26352B]">
                {user.name}
              </h2>
              <p className="text-sm text-[#5A6B5F]">{user.role}</p>
            </div>
          </div>

          {savedNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-[12px] border border-[#A8BFA3] bg-[#EBF2EC] p-3 text-xs text-[#245C43]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{savedNotice}</span>
            </div>
          )}

          {errorMessage && (
            <p className="text-xs text-[#9A4026]" role="alert">
              {errorMessage}
            </p>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4 border-t border-[#E4E7DC] pt-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                aria-label="Full name"
              />
              <Input
                placeholder="Username (optional)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                aria-label="Username"
              />
            </div>

            <Input
              placeholder="Location (e.g. Oakwood Wing 2)"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-label="Location"
            />

            <Input
              placeholder="Short bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              aria-label="Bio"
            />

            <ImageUpload
              bucket="avatars"
              label="Upload avatar"
              onUploaded={(url) => setAvatarUrl(url)}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button type="submit" size="sm" disabled={isSaving}>
                {isSaving ? "Saving..." : "Save profile"}
              </Button>

              <Button type="button" variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </form>

          <div className="flex items-center gap-2.5 border-t border-[#E4E7DC] pt-4 text-xs text-[#5A6B5F]">
            <ShieldCheck className="h-4 w-4 text-[#245C43]" aria-hidden="true" />
            <span>Authenticated via Supabase Auth</span>
          </div>
        </Card>
      )}
    </div>
  );
}
