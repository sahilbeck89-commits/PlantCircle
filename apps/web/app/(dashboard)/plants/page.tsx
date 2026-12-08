"use client";

import React, { useEffect, useState } from "react";
import { Plant, WateringStatus } from "@/types";
import { getPlants } from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { PlantCard } from "@/components/plants/PlantCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const FILTER_OPTIONS: { value: WateringStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "overdue", label: "Overdue" },
  { value: "due_today", label: "Due today" },
  { value: "healthy", label: "On schedule" },
  { value: "recently_watered", label: "Watered recently" },
];

export default function PlantsPage() {
  const [plants, setPlants] = useState<Plant[] | null>(null);
  const [statusFilter, setStatusFilter] = useState<WateringStatus | "all">("all");

  useEffect(() => {
    let active = true;
    getPlants(statusFilter).then((res) => {
      if (active) setPlants(res);
    });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="My Plants"
        subtitle="Browse all shared plants across your community circles. Tap any card to open its public QR care view."
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter plants">
        {FILTER_OPTIONS.map((option) => {
          const active = statusFilter === option.value;
          return (
            <button
              key={option.value}
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(option.value)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "bg-[#245C43] text-white"
                  : "bg-white text-[#5A6B5F] border border-[#E4E7DC] hover:border-[#A8BFA3] hover:text-[#26352B]"
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {!plants ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <LoadingSkeleton />
          <LoadingSkeleton />
          <LoadingSkeleton />
        </div>
      ) : plants.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {plants.map((plant) => (
            <PlantCard key={plant.id} plant={plant} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No plants in this status"
          description="Switch back to All to view every plant in your community."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStatusFilter("all")}
            >
              View all plants
            </Button>
          }
        />
      )}
    </div>
  );
}

