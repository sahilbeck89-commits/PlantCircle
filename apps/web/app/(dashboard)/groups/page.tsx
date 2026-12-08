"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Users, Sprout, ArrowRight } from "lucide-react";
import { Group } from "@/types";
import { getGroups } from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

export default function GroupsPage() {
  const [groups, setGroups] = useState<Group[] | null>(null);

  useEffect(() => {
    let active = true;
    getGroups().then((res) => {
      if (active) setGroups(res);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Groups"
        subtitle="Shared spaces where your community coordinates plant watering."
      />

      {!groups ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <LoadingSkeleton />
          <LoadingSkeleton />
          <LoadingSkeleton />
        </div>
      ) : (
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
      )}
    </div>
  );
}

