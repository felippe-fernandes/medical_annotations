"use client";

import { Button } from "@/components/ui/button";
import { DateField, TimeField } from "@/components/ui/DateTimeFields";
import { Field, Input, inputClass, Textarea } from "@/components/ui/field";
import { LIMITS, type AppointmentFields } from "@/lib/appointments";
import { useState } from "react";

const EMPTY = { date: "", time: "", professional: "", specialty: "", place: "", notes: "" };

export function AppointmentForm({
  initial,
  busy,
  error,
  onSubmit,
}: {
  initial?: AppointmentFields;
  busy: boolean;
  error?: string;
  onSubmit: (fields: typeof EMPTY) => void;
}) {
  // Só os campos do formulário: mandar `status` junto faria o servidor tratar como mudança de situação.
  const [fields, setFields] = useState(
    () =>
      Object.fromEntries(
        Object.keys(EMPTY).map((key) => [key, initial?.[key as keyof typeof EMPTY] ?? ""])
      ) as typeof EMPTY
  );
  const set = (key: keyof typeof EMPTY) => (value: string) => setFields((current) => ({ ...current, [key]: value }));

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(fields);
      }}
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
        <Field label="Data" htmlFor="consulta-data">
          <DateField id="consulta-data" required value={fields.date} onChange={set("date")} className={inputClass} />
        </Field>
        <Field label="Hora" htmlFor="consulta-hora">
          <TimeField id="consulta-hora" required value={fields.time} onChange={set("time")} className={inputClass} />
        </Field>
      </div>
      {(
        [
          ["specialty", "Especialidade", "Ex: Neurologia"],
          ["professional", "Profissional", "Ex: Dra. Ana"],
          ["place", "Local", "Ex: Clínica Centro, sala 3"],
        ] as const
      ).map(([key, label, placeholder]) => (
        <Field key={key} label={label} htmlFor={`consulta-${key}`}>
          <Input
            id={`consulta-${key}`}
            maxLength={LIMITS[key]}
            placeholder={placeholder}
            value={fields[key]}
            onChange={(e) => set(key)(e.target.value)}
          />
        </Field>
      ))}
      <Field label="Observações" htmlFor="consulta-notes">
        <Textarea
          id="consulta-notes"
          maxLength={LIMITS.notes}
          placeholder="O que levar, o que perguntar, o que foi dito..."
          value={fields.notes}
          onChange={(e) => set("notes")(e.target.value)}
        />
      </Field>
      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" block disabled={busy}>
        {busy ? "Salvando..." : "Salvar consulta"}
      </Button>
    </form>
  );
}
