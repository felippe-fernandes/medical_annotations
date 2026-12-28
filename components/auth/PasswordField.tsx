"use client";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";

export function PasswordField({
  id,
  label,
  hint,
  ...input
}: { id: string; label: string; hint?: string } & Omit<ComponentProps<"input">, "type" | "id">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div className="flex gap-2">
        <Input {...input} id={id} type={visible ? "text" : "password"} className="min-w-0 flex-1" />
        <Button variant="outline" size="sm" aria-controls={id} aria-pressed={visible} onClick={() => setVisible(!visible)}>
          <Icon aria-hidden />
          {visible ? "Ocultar" : "Mostrar"}
        </Button>
      </div>
    </Field>
  );
}
