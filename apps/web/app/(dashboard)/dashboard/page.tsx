"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sprout, AlertTriangle, Droplets, Users, CheckCircle2 } from "lucide-react";
import { DashboardData, WateringStatus } from "@/types";
import { getDashboardData, recordPlantWatering } from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { TaskRow } from "@/components/dashboard/TaskRow";
import { WeatherCard } from "@/components/dashboard/WeatherCard";
import { PlantCard } from "@/components/plants/PlantCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const FILTER_OPTIONS: { value: WateringStatus | "all"; label: string }[] = [
  { value: "all", label: "All plants" },
  { value: "overdue", label: "Overdue" },
  { value: "due_today", label: "Due today" },
  { value: "healthy", label: "On schedule" },
  { value: "recently_watered", label: "Watered recently" },
];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<WateringStatus | "all">("all");
  const [wateringToken, setWateringToken] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getDashboardData()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load dashboard."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleQuickWater(qrToken: string) {
    if (!data) return;
    setWateringToken(qrToken);
    try {
      const result = await recordPlantWatering(qrToken);
      if (result.requiresAuth) {
        setToastMessage(result.message);
        return;
      }
      const updated = await getDashboardData();
      setData(updated);
      setToastMessage(result.message);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : "Unable to record watering."
      );
    } finally {
      setWateringToken(null);
    }
  }

  if (errorMessage) {
    return (
      <EmptyState
        title="Sign in to view your dashboard"
        description={errorMessage}
        action={
          <Link href="/login?next=/dashboard">
            <Button size="sm">Sign in</Button>
          </Link>
        }
      />
    );
  }

  if (!data) {
    return <LoadingSkeleton variant="dashboard" />;
  }

  const filteredPlants =
    statusFilter === "all"
      ? data.allPlants
      : data.allPlants.filter((plant) => plant.wateringStatus === statusFilter);

  return (
    <div className="space-y-10">
      <PageHeader
        title={`Good morning, ${data.user.name}`}
        subtitle="Let's keep your green spaces thriving."
        action={
          <Link href="/p/qr_monstera_01">
            <Button variant="outline" size="sm">
              Preview QR Care Card
            </Button>
          </Link>
        }
      />

      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-[#A8BFA3] bg-[#EBF2EC] px-4 py-3 text-sm text-[#245C43]"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {toastMessage}
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Overview statistics */}
      <section aria-label="Overview statistics">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            label="Total plants"
            value={data.stats.totalPlants}
            helper="Across shared spaces"
            icon={<Sprout className="h-5 w-5" />}
            tone="success"
          />
          <StatCard
            label="Needs attention"
            value={data.stats.needingAttention}
            helper="Overdue or due today"
            icon={<AlertTriangle className="h-5 w-5" />}
            tone={data.stats.needingAttention > 0 ? "attention" : "default"}
          />
          <StatCard
            label="Watered today"
            value={data.stats.wateredToday}
            helper="Logged by community"
            icon={<Droplets className="h-5 w-5" />}
            tone="success"
          />
          <StatCard
            label="Active groups"
            value={data.stats.activeGroups}
            helper="Hostel, lab & studio"
            icon={<Users className="h-5 w-5" />}
          />
        </div>
      </section>

      {/* 2. Needs attention today */}
      <section aria-labelledby="attention-heading" className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2
            id="attention-heading"
            className="text-lg font-medium text-[#26352B]"
          >
            Needs attention today
          </h2>
          <span className="text-xs text-[#5A6B5F]">
            Ordered by overdue, then due today
          </span>
        </div>

        {data.attentionPlants.length > 0 ? (
          <div className="space-y-3">
            {data.attentionPlants.map((plant) => (
              <TaskRow
                key={plant.id}
                plant={plant}
                onQuickWater={handleQuickWater}
                isWatering={wateringToken === plant.qrToken}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="All caught up for today"
            description="Every plant in your circles has been watered on schedule. Check back tomorrow."
            icon={<CheckCircle2 className="h-6 w-6" />}
          />
        )}
      </section>

      {/* 3. Weather note */}
      <section aria-label="Weather advisory">
        <WeatherCard weather={data.weatherNote} />
      </section>

      {/* 4. My plant collection */}
      <section aria-labelledby="collection-heading" className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2
            id="collection-heading"
            className="text-lg font-medium text-[#26352B]"
          >
            My plant collection
          </h2>

          <div
            role="tablist"
            aria-label="Filter plants by watering status"
            className="flex flex-wrap gap-2"
          >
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
        </div>

        {filteredPlants.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPlants.map((plant) => (
              <PlantCard key={plant.id} plant={plant} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No plants match this filter"
            description="Try switching back to All plants to see your full community collection."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusFilter("all")}
              >
                Show all plants
              </Button>
            }
          />
        )}
      </section>
    </div>
  );
}

