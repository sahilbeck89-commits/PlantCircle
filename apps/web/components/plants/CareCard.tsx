"use client";

import React, { useState } from "react";
import {
  Droplets,
  Sun,
  MapPin,
  Clock,
  UserCheck,
  CheckCircle2,
  Calendar,
  AlertCircle,
  Lock,
} from "lucide-react";
import { Plant } from "@/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDateTime, formatRelativeTime, formatShortDate } from "@/lib/utils";

interface CareCardProps {
  plant: Plant;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onWater: (notes?: string) => Promise<void>;
  successMessage?: string | null;
  errorMessage?: string | null;
}

export function CareCard({
  plant,
  isAuthenticated,
  onRequireAuth,
  onWater,
  successMessage,
  errorMessage,
}: CareCardProps) {
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRecentlyWatered = plant.wateringStatus === "recently_watered";
  const relativeLastWatered = formatRelativeTime(plant.lastWateredAt);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (isRecentlyWatered || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onWater(notes);
      setNotes("");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card elevation="floating" className="overflow-hidden rounded-[18px]">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F3EA]">
        <img
          src={plant.imageUrl}
          alt={plant.name}
          className="h-full w-full object-cover"
        />
        <div className="absolute top-4 left-4">
          <StatusBadge status={plant.wateringStatus} />
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#245C43]">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {plant.groupName} · {plant.locationDetail}
            </span>
          </div>
          <h1 className="text-2xl font-medium tracking-tight text-[#26352B]">
            {plant.name}
          </h1>
          <p className="text-sm italic text-[#5A6B5F]">{plant.scientificName}</p>
        </div>

        {/* Care requirements */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-[14px] border border-[#E4E7DC] bg-[#F7F8F2] p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A6B5F]">
              <Droplets className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
              <span>Watering</span>
            </div>
            <p className="text-sm font-medium text-[#26352B]">
              {plant.wateringRequirement}
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E4E7DC] bg-[#F7F8F2] p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A6B5F]">
              <Sun className="h-3.5 w-3.5 text-[#C79A28]" aria-hidden="true" />
              <span>Sunlight</span>
            </div>
            <p className="text-sm font-medium text-[#26352B]">
              {plant.sunlightRequirement}
            </p>
          </div>
        </div>

        {/* Last watered summary */}
        <div className="rounded-[14px] border border-[#E4E7DC] bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#5A6B5F]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
              Last watered
            </span>
            <span className="font-medium text-[#26352B]">
              {formatDateTime(plant.lastWateredAt)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-[#5A6B5F]">
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
              Watered by
            </span>
            <span className="font-medium text-[#26352B]">
              {plant.lastWateredBy}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-[#5A6B5F]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
              Next scheduled
            </span>
            <span className="font-medium text-[#26352B]">
              {formatShortDate(plant.nextWateringDate)}
            </span>
          </div>
        </div>

        {plant.notes && (
          <p className="text-xs leading-relaxed text-[#5A6B5F] border-l-2 border-[#A8BFA3] pl-3">
            {plant.notes}
          </p>
        )}

        {successMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[14px] border border-[#A8BFA3] bg-[#EBF2EC] p-3.5 text-sm text-[#245C43]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[14px] border border-[#F0CFC4] bg-[#FDF2EE] p-3.5 text-sm text-[#9A4026]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isRecentlyWatered ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 rounded-[14px] border border-[#E8C978]/70 bg-[#E8C978]/20 p-3.5 text-sm text-[#26352B]">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#6D5310]"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-medium">
                  Already watered {relativeLastWatered}. Skip today!
                </p>
                <p className="text-xs text-[#5A6B5F]">
                  Watered by {plant.lastWateredBy} · Next watering on{" "}
                  {formatShortDate(plant.nextWateringDate)}.
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="lg"
              disabled
              className="w-full h-13 text-base"
            >
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              I watered it
            </Button>
          </div>
        ) : !isAuthenticated ? (
          <div className="space-y-3">
            <p className="text-xs text-[#5A6B5F]">
              Sign in with your PlantCircle account to record watering for this plant.
            </p>
            <Button
              type="button"
              size="lg"
              onClick={onRequireAuth}
              className="w-full h-13 text-base"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              Sign in to water
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="care-notes"
                className="block text-xs font-medium text-[#5A6B5F]"
              >
                Care note (optional)
              </label>
              <Input
                id="care-notes"
                type="text"
                placeholder="e.g. Soil was dry, watered 250 ml"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className="w-full h-13 text-base"
            >
              <Droplets className="h-5 w-5" aria-hidden="true" />
              {isSubmitting ? "Recording watering..." : "I watered it"}
            </Button>
          </form>
        )}
      </div>
    </Card>
  );
}
