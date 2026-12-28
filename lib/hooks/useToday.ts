"use client";

import { formatLocalDate } from "@/lib/dateUtils";
import { useEffect, useState } from "react";

/** O dia do aparelho (AAAA-MM-DD). `null` até montar: o servidor não sabe o fuso de quem olha. */
export function useToday(): string | null {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(formatLocalDate(new Date())), []);
  return today;
}
