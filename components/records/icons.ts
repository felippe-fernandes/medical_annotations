import type { RecordKey } from "@/lib/records";
import { Bath, Droplet, Gauge, Scale, Siren, Thermometer, Toilet, Utensils, Zap, type LucideIcon } from "lucide-react";

export const RECORD_ICONS: Record<RecordKey, LucideIcon> = {
  pressao: Gauge,
  glicemia: Droplet,
  temperatura: Thermometer,
  peso: Scale,
  dor: Zap,
  banho: Bath,
  alimentacao: Utensils,
  evacuacao: Toilet,
  intercorrencia: Siren,
};
