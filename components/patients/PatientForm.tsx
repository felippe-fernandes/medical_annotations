"use client";

import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/DateTimeFields";
import { Field, Input, inputClass } from "@/components/ui/field";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

const patientSchema = z.object({
  nome: z.string().min(1, "Nome é obrigatório"),
  dataNascimento: z.string().optional(),
});

type PatientFormData = z.infer<typeof patientSchema>;

interface PatientFormProps {
  initialData?: {
    id: string;
    nome: string;
    dataNascimento: Date | null;
  };
}

export function PatientForm({ initialData }: PatientFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PatientFormData>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      nome: initialData?.nome || "",
      dataNascimento: initialData?.dataNascimento
        ? new Date(initialData.dataNascimento).toISOString().split('T')[0]
        : "",
    },
  });

  const onSubmit = async (data: PatientFormData) => {
    setIsLoading(true);
    try {
      const url = initialData
        ? `/api/patients/${initialData.id}`
        : "/api/patients";

      const method = initialData ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: data.nome,
          dataNascimento: data.dataNascimento || null,
        }),
      });

      if (!response.ok) throw new Error("Erro ao salvar paciente");

      const result = await response.json();
      toast.success(initialData ? "Paciente atualizado." : "Paciente cadastrado.");
      router.push(`/patients/${result.id}`);
      router.refresh();
    } catch {
      toast.error("Não foi possível salvar. Confira a internet e tente de novo; o que você digitou continua aqui.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Nome" htmlFor="nome" error={errors.nome?.message}>
        <Input {...register("nome")} id="nome" autoComplete="off" placeholder="Nome de quem você cuida" />
      </Field>

      <Field label="Data de nascimento (opcional)" htmlFor="dataNascimento" hint="Dia, mês e ano.">
        <Controller
          control={control}
          name="dataNascimento"
          render={({ field }) => (
            <DateField id="dataNascimento" value={field.value ?? ""} onChange={field.onChange} className={inputClass} />
          )}
        />
      </Field>

      <div className="space-y-2 pt-2">
        <Button type="submit" size="lg" block disabled={isLoading}>
          {isLoading ? "Salvando..." : initialData ? "Atualizar" : "Cadastrar paciente"}
        </Button>
        <Button variant="outline" block onClick={() => router.back()}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
