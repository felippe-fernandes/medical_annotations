"use client";

import { Button } from "@/components/ui/button";
import { chipClass } from "@/components/ui/chips";
import { TimeField } from "@/components/ui/DateTimeFields";
import { inputClass, Label } from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";
import type { LucideIcon } from "lucide-react";

const STEP = 30;

/** "23:45" mais 30 minutos vira "00:15". */
export function shiftTime(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const total = (h * 60 + m + minutes + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Hora em um toque (os horários comuns), em passos de meia hora ou digitada. */
export function TimeStepper({
  id,
  label,
  icon: Icon,
  value,
  onChange,
  common,
}: {
  id: string;
  label: string;
  icon: LucideIcon;
  value: string;
  onChange: (value: string) => void;
  common: string[];
}) {
  // Com o campo vazio, o primeiro toque no passo começa do horário comum do meio.
  const step = (minutes: number) => onChange(value ? shiftTime(value, minutes) : common[1]);

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="flex items-center gap-2">
        <Icon aria-hidden className="size-5 text-muted-foreground" />
        {label}
      </Label>
      <div className="flex items-start gap-2">
        <Button variant="outline" aria-label={`${label}: 30 minutos antes`} onClick={() => step(-STEP)}>
          −30
        </Button>
        <div className="min-w-0 flex-1">
          <TimeField
            id={id}
            value={value}
            onChange={onChange}
            placeholder="--:--"
            className={cn(inputClass, "text-center text-2xl font-bold tabular-nums")}
          />
        </div>
        <Button variant="outline" aria-label={`${label}: 30 minutos depois`} onClick={() => step(STEP)}>
          +30
        </Button>
      </div>
      <div role="group" aria-label={`${label}: horários comuns`} className="grid grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))] gap-2">
        {common.map((time) => (
          <button
            key={time}
            type="button"
            aria-pressed={value === time}
            data-state={value === time ? "on" : "off"}
            onClick={() => onChange(value === time ? "" : time)}
            className={cn(chipClass, "px-2 tabular-nums")}
          >
            {time}
          </button>
        ))}
      </div>
    </div>
  );
}
