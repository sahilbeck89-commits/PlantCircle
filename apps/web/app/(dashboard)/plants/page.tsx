"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Plant, WateringStatus } from "@/types";
import { createPlant, deletePlant, getPlants, updatePlant } from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { PlantCard } from "@/components/plants/PlantCard";
import { ImageUpload } from "@/components/shared/ImageUpload";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<WateringStatus | "all">("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingPlantId, setEditingPlantId] = useState<string | null>(null);
  const [plantName, setPlantName] = useState("");
  const [species, setSpecies] = useState("");
  const [intervalDays, setIntervalDays] = useState("7");
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);

  async function loadPlants(filter: WateringStatus | "all") {
    try {
      setErrorMessage(null);
      const res = await getPlants(filter);
      setPlants(res);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to load plants."
      );
    }
  }

  useEffect(() => {
    let active = true;
    getPlants(statusFilter)
      .then((res) => {
        if (active) {
          setErrorMessage(null);
          setPlants(res);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load plants."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  async function handleSavePlant(e: React.FormEvent) {
    e.preventDefault();
    if (!plantName.trim()) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      if (editingPlantId) {
        await updatePlant(editingPlantId, {
          plantName,
          species,
          wateringIntervalDays: Number(intervalDays) || 7,
        });
      } else {
        await createPlant({
          plantName,
          species,
          wateringIntervalDays: Number(intervalDays) || 7,
          imageUrl,
        });
      }
      setPlantName("");
      setSpecies("");
      setIntervalDays("7");
      setImageUrl(undefined);
      setEditingPlantId(null);
      setShowAddForm(false);
      await loadPlants(statusFilter);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to save plant."
      );
    } finally {
      setIsSaving(false);
    }
  }

  function startEditPlant(plant: Plant) {
    setEditingPlantId(plant.id);
    setPlantName(plant.name);
    setSpecies(plant.scientificName || "");
    setIntervalDays(String(plant.wateringIntervalDays || 7));
    setShowAddForm(true);
  }

  async function handleDeletePlant(plant: Plant) {
    if (!window.confirm(`Delete ${plant.name}? This cannot be undone.`)) return;
    try {
      await deletePlant(plant.id);
      await loadPlants(statusFilter);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to delete plant."
      );
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="My Plants"
        subtitle="Browse and manage shared plants across your community circles."
        action={
          <Button
            size="sm"
            onClick={() => {
              setEditingPlantId(null);
              setPlantName("");
              setSpecies("");
              setIntervalDays("7");
              setShowAddForm((prev) => !prev);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showAddForm ? "Cancel" : "Add plant"}
          </Button>
        }
      />

      {showAddForm && (
        <Card elevation="resting" className="p-6">
          <form onSubmit={handleSavePlant} className="grid gap-4 sm:grid-cols-3">
            <Input
              placeholder="Plant name (e.g. Monstera)"
              value={plantName}
              onChange={(e) => setPlantName(e.target.value)}
              required
            />
            <Input
              placeholder="Species (optional)"
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
            />
            <div className="flex gap-2">
              <Input
                type="number"
                min={1}
                max={365}
                value={intervalDays}
                onChange={(e) => setIntervalDays(e.target.value)}
                aria-label="Watering interval in days"
              />
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving..." : "Save"}
              </Button>
            </div>
            <div className="sm:col-span-3">
              <ImageUpload
                bucket="plant-images"
                label="Upload plant photo"
                onUploaded={(url) => setImageUrl(url)}
              />
            </div>
          </form>
        </Card>
      )}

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

      {errorMessage ? (
        <EmptyState
          title="Unable to load plants"
          description={errorMessage}
          action={
            <Link href="/login?next=/plants">
              <Button size="sm">Sign in</Button>
            </Link>
          }
        />
      ) : !plants ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <LoadingSkeleton />
          <LoadingSkeleton />
          <LoadingSkeleton />
        </div>
      ) : plants.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {plants.map((plant) => (
            <div key={plant.id} className="relative group">
              <PlantCard plant={plant} />
              <div className="mt-2 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => startEditPlant(plant)}
                  aria-label={`Edit ${plant.name}`}
                  className="inline-flex items-center gap-1 text-xs text-[#5A6B5F] hover:text-[#245C43] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePlant(plant)}
                  aria-label={`Delete ${plant.name}`}
                  className="inline-flex items-center gap-1 text-xs text-[#5A6B5F] hover:text-[#9A4026] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No plants yet"
          description="Add your first plant or switch filters to see your collection."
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
