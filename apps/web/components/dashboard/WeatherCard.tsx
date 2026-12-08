import { CloudRain, Thermometer } from "lucide-react";
import { WeatherNote } from "@/types";
import { Card } from "@/components/ui/Card";

interface WeatherCardProps {
  weather: WeatherNote;
}

export function WeatherCard({ weather }: WeatherCardProps) {
  return (
    <Card
      elevation="flat"
      className="bg-[#F1F3EA] border-[#D2D8C8] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-white text-[#245C43] border border-[#E4E7DC]"
            aria-hidden="true"
          >
            <CloudRain className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-[#26352B]">
                {weather.location} · {weather.condition}
              </span>
              <span className="inline-flex items-center rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium text-[#5A6B5F] border border-[#D2D8C8]">
                Illustrative mock weather
              </span>
            </div>
            <p className="text-sm text-[#5A6B5F] leading-relaxed">
              {weather.advisory}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-center rounded-[12px] bg-white px-3.5 py-2 text-sm font-medium text-[#26352B] border border-[#E4E7DC]">
          <Thermometer className="h-4 w-4 text-[#245C43]" aria-hidden="true" />
          <span>{weather.temperatureC}°C</span>
        </div>
      </div>
    </Card>
  );
}

