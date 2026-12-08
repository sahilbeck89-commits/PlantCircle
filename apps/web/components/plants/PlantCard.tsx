import Link from "next/link";
import { Calendar, QrCode } from "lucide-react";
import { Plant } from "@/types";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatShortDate } from "@/lib/utils";

interface PlantCardProps {
  plant: Plant;
}

export function PlantCard({ plant }: PlantCardProps) {
  return (
    <Card
      elevation="resting"
      className="group overflow-hidden transition-all duration-200 hover:border-[#A8BFA3]"
    >
      <Link href={`/p/${plant.qrToken}`} className="block">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F3EA]">
          <img
            src={plant.imageUrl}
            alt={plant.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute top-3 left-3">
            <StatusBadge status={plant.wateringStatus} />
          </div>
          <div
            className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-[10px] bg-white/90 text-[#26352B] border border-[#E4E7DC]"
            title="View public QR care card"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="p-5 space-y-3">
          <div>
            <h3 className="text-base font-medium text-[#26352B] group-hover:text-[#245C43] transition-colors">
              {plant.name}
            </h3>
            <p className="text-xs italic text-[#5A6B5F]">{plant.scientificName}</p>
          </div>

          <div className="flex items-center justify-between border-t border-[#E4E7DC] pt-3 text-xs text-[#5A6B5F]">
            <span className="truncate pr-2">{plant.groupName}</span>
            <span className="inline-flex shrink-0 items-center gap-1 text-[#26352B] font-medium">
              <Calendar className="h-3.5 w-3.5 text-[#245C43]" aria-hidden="true" />
              {plant.wateringStatus === "overdue"
                ? "Overdue"
                : plant.wateringStatus === "due_today"
                ? "Today"
                : formatShortDate(plant.nextWateringDate)}
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}

