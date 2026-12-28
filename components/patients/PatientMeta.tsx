"use client";

import { ageOn, friendlyDay } from "@/lib/friendlyDate";
import { useToday } from "@/lib/hooks/useToday";

/** "78 anos · nasceu em 12/03/1948". */
export function PatientAge({ birth }: { birth: string | null }) {
  const today = useToday();
  if (!birth) return <>Data de nascimento não informada</>;

  const age = today ? ageOn(birth, today) : null;
  const written = birth.split("-").reverse().join("/");
  return <>{age === null ? `Nasceu em ${written}` : `${age} anos · nasceu em ${written}`}</>;
}

/** "Última anotação: ontem". Ignora as marcadas para depois de hoje. */
export function LastNote({ days }: { days: string[] }) {
  const today = useToday();
  if (days.length === 0) return <>Nenhuma anotação ainda</>;
  if (!today) return <>{"\u00a0"}</>;

  const last = days.find((day) => day <= today);
  return <>{last ? `Última anotação: ${friendlyDay(last, today)}` : "Nenhuma anotação até hoje"}</>;
}
