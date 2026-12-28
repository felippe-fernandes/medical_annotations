"use client";

import { TOUR_EVENT } from "@/components/tour/Tour";
import { Button } from "@/components/ui/button";
import { Compass } from "lucide-react";

export function ReplayTourButton() {
  return (
    <Button variant="outline" block onClick={() => window.dispatchEvent(new Event(TOUR_EVENT))}>
      <Compass aria-hidden />
      Ver o tour de novo
    </Button>
  );
}
