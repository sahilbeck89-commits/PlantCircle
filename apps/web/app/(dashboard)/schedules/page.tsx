"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Bell, BellOff, Plus, Trash2 } from "lucide-react";
import { CareSchedule, Plant, ScheduleCareType } from "@/types";
import {
  createSchedule,
  deleteSchedule,
  getPlants,
  getSchedules,
  toggleScheduleReminder,
} from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { formatShortDate } from "@/lib/utils";

const CARE_TYPES: ScheduleCareType[] = [
  "watering",
  "fertilizing",
  "pruning",
  "misting",
  "other",
];

export default function SchedulesPage() {
  const [schedules, setSchedules] = useState<CareSchedule[] | null>(null);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [plantId, setPlantId] = useState("");
  const [careType, setCareType] = useState<ScheduleCareType>("watering");
  const [frequencyDays, setFrequencyDays] = useState("7");
  const [isSaving, setIsSaving] = useState(false);

  async function refresh() {
    const [schedList, plantList] = await Promise.all([
      getSchedules(),
      getPlants(),
    ]);
    setSchedules(schedList);
    setPlants(plantList);
    if (!plantId && plantList.length > 0) {
      setPlantId(plantList[0].id);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([getSchedules(), getPlants()])
      .then(([schedList, plantList]) => {
        if (!active) return;
        setSchedules(schedList);
        setPlants(plantList);
        if (plantList.length > 0) setPlantId(plantList[0].id);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load schedules."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!plantId) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await createSchedule({
        plantId,
        careType,
        frequencyDays: Number(frequencyDays) || 7,
      });
      setShowForm(false);
      await refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to create schedule."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggle(schedule: CareSchedule) {
    try {
      const updated = await toggleScheduleReminder(
        schedule.id,
        !schedule.reminderEnabled
      );
      setSchedules((prev) =>
        prev ? prev.map((s) => (s.id === updated.id ? updated : s)) : prev
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to update reminder."
      );
    }
  }

  async function handleDelete(schedule: CareSchedule) {
    if (!window.confirm("Delete this care schedule?")) return;
    try {
      await deleteSchedule(schedule.id);
      setSchedules((prev) =>
        prev ? prev.filter((s) => s.id !== schedule.id) : prev
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to delete schedule."
      );
    }
  }

  const plantNameMap = new Map(plants.map((p) => [p.id, p.name]));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Care Schedules"
        subtitle="Manage recurring watering, fertilizing, and care intervals for your plants."
        action={
          <Button
            size="sm"
            onClick={() => setShowForm((prev) => !prev)}
            disabled={plants.length === 0}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showForm ? "Cancel" : "New schedule"}
          </Button>
        }
      />

      {showForm && (
        <Card elevation="resting" className="p-6">
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-4">
            <select
              value={plantId}
              onChange={(e) => setPlantId(e.target.value)}
              aria-label="Select plant"
              className="h-11 rounded-[12px] border border-[#D2D8C8] bg-white px-3 text-sm text-[#26352B]"
            >
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={careType}
              onChange={(e) => setCareType(e.target.value as ScheduleCareType)}
              aria-label="Care type"
              className="h-11 rounded-[12px] border border-[#D2D8C8] bg-white px-3 text-sm text-[#26352B]"
            >
              {CARE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <Input
              type="number"
              min={1}
              max={365}
              value={frequencyDays}
              onChange={(e) => setFrequencyDays(e.target.value)}
              aria-label="Frequency in days"
            />

            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save schedule"}
            </Button>
          </form>
        </Card>
      )}

      {errorMessage ? (
        <EmptyState
          title="Unable to load schedules"
          description={errorMessage}
          action={
            <Link href="/login?next=/schedules">
              <Button size="sm">Sign in</Button>
            </Link>
          }
        />
      ) : !schedules ? (
        <LoadingSkeleton variant="dashboard" />
      ) : schedules.length > 0 ? (
        <div className="space-y-3">
          {schedules.map((s) => (
            <Card
              key={s.id}
              elevation="resting"
              className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#26352B] capitalize">
                  {plantNameMap.get(s.plantId) || "Plant"} · {s.careType}
                </p>
                <p className="inline-flex items-center gap-1.5 text-xs text-[#5A6B5F]">
                  <Calendar className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
                  Every {s.frequencyDays} days · Next due{" "}
                  {formatShortDate(s.nextDueAt)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={s.reminderEnabled ? "secondary" : "outline"}
                  onClick={() => handleToggle(s)}
                >
                  {s.reminderEnabled ? (
                    <>
                      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                      Reminders on
                    </>
                  ) : (
                    <>
                      <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Paused
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDelete(s)}
                  aria-label="Delete schedule"
                >
                  <Trash2 className="h-4 w-4 text-[#9A4026]" aria-hidden="true" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No care schedules yet"
          description="Create recurring watering or fertilizing reminders for your plants."
        />
      )}
    </div>
  );
}

