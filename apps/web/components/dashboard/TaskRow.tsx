import Link from "next/link";
import { Droplets, Check, ChevronRight } from "lucide-react";
import { Plant } from "@/types";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { formatRelativeTime } from "@/lib/utils";

interface TaskRowProps {
  plant: Plant;
  onQuickWater: (qrToken: string) => void;
  isWatering?: boolean;
}

export function TaskRow({ plant, onQuickWater, isWatering = false }: TaskRowProps) {
  const isRecentlyWatered = plant.wateringStatus === "recently_watered";

  return (
    <div className="flex flex-col gap-4 rounded-[14px] border border-[#E4E7DC] bg-white p-4 transition-colors hover:border-[#A8BFA3] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4 min-w-0">
        <Link
          href={`/p/${plant.qrToken}`}
          className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[12px] bg-[#F1F3EA]"
        >
          <img
            src={plant.imageUrl}
            alt={plant.name}
            className="h-full w-full object-cover"
          />
        </Link>

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/p/${plant.qrToken}`}
              className="text-sm font-medium text-[#26352B] hover:text-[#245C43] truncate"
            >
              {plant.name}
            </Link>
            <StatusBadge status={plant.wateringStatus} />
          </div>
          <p className="text-xs text-[#5A6B5F] truncate">
            {plant.groupName} · Last watered {formatRelativeTime(plant.lastWateredAt)} by{" "}
            {plant.lastWateredBy}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
        <Button
          size="sm"
          variant={isRecentlyWatered ? "secondary" : "primary"}
          disabled={isRecentlyWatered || isWatering}
          onClick={() => onQuickWater(plant.qrToken)}
        >
          {isRecentlyWatered ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Watered
            </>
          ) : (
            <>
              <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
              {isWatering ? "Recording..." : "Mark watered"}
            </>
          )}
        </Button>

        <Link
          href={`/p/${plant.qrToken}`}
          aria-label={`Open care card for ${plant.name}`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#E4E7DC] text-[#5A6B5F] transition-colors hover:bg-[#F7F8F2] hover:text-[#26352B]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

