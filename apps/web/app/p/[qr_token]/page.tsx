"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, QrCode, Sprout } from "lucide-react";
import { Plant } from "@/types";
import {
  getPlantByQrToken,
  isUserAuthenticated,
  recordPlantWatering,
} from "@/lib/data";
import { PlantCircleLogo } from "@/components/shared/PlantCircleLogo";
import { CareCard } from "@/components/plants/CareCard";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/Button";

export default function PublicCareCardPage() {
  const params = useParams<{ qr_token: string }>();
  const router = useRouter();
  const qrToken = params?.qr_token ?? "";

  const [plant, setPlant] = useState<Plant | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loadedToken, setLoadedToken] = useState<string | null>(null);
  const [forceLoadingPreview, setForceLoadingPreview] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isLoading = loadedToken !== qrToken;

  useEffect(() => {
    let active = true;

    Promise.all([getPlantByQrToken(qrToken), isUserAuthenticated()])
      .then(([found, authed]) => {
        if (!active) return;
        setPlant(found);
        setIsAuthenticated(authed);
        setSuccessMessage(null);
        setErrorMessage(null);
        setLoadedToken(qrToken);
      })
      .catch((err) => {
        if (!active) return;
        setPlant(null);
        setErrorMessage(
          err instanceof Error ? err.message : "Unable to load plant care card."
        );
        setLoadedToken(qrToken);
      });

    return () => {
      active = false;
    };
  }, [qrToken]);

  function handleRequireAuth() {
    router.push(`/login?next=${encodeURIComponent(`/p/${qrToken}`)}`);
  }

  async function handleWater(notes?: string) {
    if (!plant) return;
    setErrorMessage(null);
    try {
      const result = await recordPlantWatering(plant.qrToken, notes);
      if (result.requiresAuth) {
        handleRequireAuth();
        return;
      }
      setPlant(result.plant);
      if (result.success) {
        setSuccessMessage(result.message);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to record watering."
      );
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8F2] text-[#26352B] px-4 py-6 sm:py-10">
      <header className="mx-auto mb-6 flex max-w-md items-center justify-between">
        <PlantCircleLogo href="/" size="sm" />
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6B5F] hover:text-[#26352B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Dashboard
        </Link>
      </header>

      <main className="mx-auto max-w-md space-y-6">
        {isLoading || forceLoadingPreview ? (
          <LoadingSkeleton variant="care-card" />
        ) : plant ? (
          <CareCard
            plant={plant}
            isAuthenticated={isAuthenticated}
            onRequireAuth={handleRequireAuth}
            onWater={handleWater}
            successMessage={successMessage}
            errorMessage={errorMessage}
          />
        ) : (
          <EmptyState
            title="Plant care card not found"
            description="This QR code doesn't match an active plant in PlantCircle, or the plant may have been moved."
            icon={<Sprout className="h-6 w-6" />}
            action={
              <Link href="/p/qr_monstera_01">
                <Button size="sm">View sample plant card</Button>
              </Link>
            }
          />
        )}

        <section
          aria-label="Preview QR card states"
          className="rounded-[14px] border border-[#E4E7DC] bg-white/80 p-4 space-y-2.5"
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A6B5F]">
            <QrCode className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
            <span>Preview QR card states</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/p/qr_monstera_01"
              onClick={() => setForceLoadingPreview(false)}
              className="rounded-full border border-[#E4E7DC] bg-[#F7F8F2] px-3 py-1 text-xs font-medium text-[#26352B] hover:border-[#245C43]"
            >
              Needs watering
            </Link>
            <Link
              href="/p/qr_snake_plant_01"
              onClick={() => setForceLoadingPreview(false)}
              className="rounded-full border border-[#E4E7DC] bg-[#F7F8F2] px-3 py-1 text-xs font-medium text-[#26352B] hover:border-[#245C43]"
            >
              Recently watered
            </Link>
            <button
              type="button"
              onClick={() => setForceLoadingPreview((prev) => !prev)}
              className="rounded-full border border-[#E4E7DC] bg-[#F7F8F2] px-3 py-1 text-xs font-medium text-[#26352B] hover:border-[#245C43] cursor-pointer"
            >
              {forceLoadingPreview ? "Exit loading" : "Loading state"}
            </button>
            <Link
              href="/p/unknown-token"
              onClick={() => setForceLoadingPreview(false)}
              className="rounded-full border border-[#E4E7DC] bg-[#F7F8F2] px-3 py-1 text-xs font-medium text-[#26352B] hover:border-[#245C43]"
            >
              Not found
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
