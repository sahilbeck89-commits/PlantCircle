"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Users, Sprout, ArrowRight, Plus } from "lucide-react";
import { Group } from "@/types";
import { createGroup, getGroups } from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

export default function GroupsPage() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getGroups()
      .then((res) => {
        if (active) setGroups(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load groups."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await createGroup({ name, description, visibility: "public" });
      setName("");
      setDescription("");
      setShowCreate(false);
      const updated = await getGroups();
      setGroups(updated);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to create group."
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Groups"
        subtitle="Shared spaces where your community coordinates plant watering."
        action={
          <Button size="sm" onClick={() => setShowCreate((prev) => !prev)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showCreate ? "Cancel" : "Create group"}
          </Button>
        }
      />

      {showCreate && (
        <Card elevation="resting" className="p-6">
          <form onSubmit={handleCreateGroup} className="grid gap-4 sm:grid-cols-3">
            <Input
              placeholder="Group name (e.g. Oakwood Lounge)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              placeholder="Location or description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Creating..." : "Create group"}
            </Button>
          </form>
        </Card>
      )}

      {errorMessage ? (
        <EmptyState
          title="Unable to load groups"
          description={errorMessage}
          action={
            <Link href="/login?next=/groups">
              <Button size="sm">Sign in</Button>
            </Link>
          }
        />
      ) : !groups ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <LoadingSkeleton />
          <LoadingSkeleton />
          <LoadingSkeleton />
        </div>
      ) : groups.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <Card key={group.id} elevation="resting" className="p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-lg font-medium text-[#26352B]">
                  {group.name}
                </h2>
                <p className="inline-flex items-center gap-1.5 text-xs text-[#5A6B5F]">
                  <MapPin className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
                  {group.location}
                </p>
              </div>

              <div className="flex items-center gap-5 border-t border-[#E4E7DC] pt-4 text-xs text-[#5A6B5F]">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
                  {group.memberCount} members
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Sprout className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
                  {group.plantCount} plants
                </span>
              </div>

              <Link
                href="/plants"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#245C43] hover:underline"
              >
                View group plants
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No groups yet"
          description="Create a plant-care circle for your hostel, classroom, or office."
        />
      )}
    </div>
  );
}
