"use client";

import { NoteConflictDialog } from "@/components/notes/NoteConflictDialog";
import { TimeStepper } from "@/components/notes/TimeStepper";
import { Button } from "@/components/ui/button";
import { chipClass } from "@/components/ui/chips";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DateField, TimeField } from "@/components/ui/DateTimeFields";
import { Field, Input, inputClass, Label, Textarea } from "@/components/ui/field";
import { authClient } from "@/lib/auth/client";
import { formatLocalDate } from "@/lib/dateUtils";
import { HUMORES } from "@/lib/humor";
import { draftKey, fingerprint, noteFields, readDraft, removeDraft, writeDraft, type NoteFields } from "@/lib/noteDraft";
import { cn } from "@/lib/utils/cn";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Clock, Moon, Pill, Plus, Sun, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const dailyNoteSchema = z.object({
  data: z.string().min(1, "Data é obrigatória"),
  horaDormiu: z.string().optional(),
  horaAcordou: z.string().optional(),
  humor: z.string().optional(),
  detalhesExtras: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

type DailyNoteFormData = z.infer<typeof dailyNoteSchema>;

const COMMON_TAGS = [
  "Ansiedade",
  "Estresse",
  "Insônia",
  "Dor de cabeça",
  "Consulta médica",
  "Medicamento",
  "Exercício",
  "Alimentação",
];

interface HourlyNote {
  id?: string;
  hora: string;
  descricao: string;
}

interface DailyNoteFormProps {
  patientId: string;
  /** Dias que já têm anotação (AAAA-MM-DD), para avisar antes de duplicar. */
  existing?: { id: string; day: string }[];
  initialData?: {
    id: string;
    data: Date;
    horaDormiu: string | null;
    horaAcordou: string | null;
    humor: number | null;
    detalhesExtras: string | null;
    tags: string[];
    hourlyNotes?: HourlyNote[];
    updatedAt?: Date | string;
  };
}

const WAKE_TIMES = ["06:00", "07:00", "08:00", "09:00"];
const SLEEP_TIMES = ["20:00", "21:00", "22:00", "23:00"];

const getCurrentBrazilTime = () => {
  const now = new Date();
  const brazilTime = new Date(now.getTime() - (3 * 60 * 60 * 1000));
  const hours = brazilTime.getUTCHours().toString().padStart(2, '0');
  const minutes = brazilTime.getUTCMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
};

export function DailyNoteForm({ patientId, initialData, existing = [] }: DailyNoteFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [initial, setInitial] = useState<NoteFields>(() => noteFields(initialData));
  const [selectedTags, setSelectedTags] = useState<string[]>(initial.tags);
  const [newTagName, setNewTagName] = useState("");
  const [tagError, setTagError] = useState<string>();
  const [activeMedications, setActiveMedications] = useState<any[]>([]);

  const [hourlyNotes, setHourlyNotes] = useState<HourlyNote[]>(
    initialData?.hourlyNotes || []
  );
  const [newHourlyHora, setNewHourlyHora] = useState(getCurrentBrazilTime);
  const [newHourlyDesc, setNewHourlyDesc] = useState("");
  const [hourlyError, setHourlyError] = useState<string>();
  const [hourlyToDelete, setHourlyToDelete] = useState<HourlyNote | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Preenchido assim que a anotação existe no servidor, para que uma nova
  // tentativa atualize a mesma em vez de criar outra.
  const [savedNoteId, setSavedNoteId] = useState(initialData?.id);
  const [saveError, setSaveError] = useState<string | null>(null);
  // A versão que a tela abriu. O servidor recusa gravar se a anotação já for outra.
  const loadedVersion = initialData?.updatedAt ? new Date(initialData.updatedAt).toISOString() : undefined;
  const [version, setVersion] = useState(loadedVersion);
  // Rascunho escrito sobre uma versão que não é mais a do servidor.
  const [staleBase, setStaleBase] = useState<string | null>(null);
  const [conflict, setConflict] = useState<{ version: string; fields: NoteFields } | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    setValue,
    getValues,
  } = useForm<DailyNoteFormData>({
    resolver: zodResolver(dailyNoteSchema),
    defaultValues: initial,
  });

  // ---- rascunho
  const [base, setBase] = useState(() => fingerprint(initial));
  const [draftReady, setDraftReady] = useState(false);
  const [recovered, setRecovered] = useState(false);
  const finished = useRef(false);

  const values = useWatch({ control });
  const fields: NoteFields = {
    data: values.data ?? "",
    horaAcordou: values.horaAcordou ?? "",
    horaDormiu: values.horaDormiu ?? "",
    humor: values.humor ?? "",
    detalhesExtras: values.detalhesExtras ?? "",
    tags: selectedTags,
  };
  const unsavedHourly = hourlyNotes.filter((note) => !note.id).map(({ hora, descricao }) => ({ hora, descricao }));
  const dirty = fingerprint(fields) !== base || unsavedHourly.length > 0 || newHourlyDesc.trim() !== "";
  const draft = dirty
    ? {
        base: savedNoteId ? (staleBase ?? base) : null,
        versao: version,
        fields,
        hourly: unsavedHourly,
        hora: newHourlyHora,
        descricao: newHourlyDesc,
      }
    : null;
  const draftText = JSON.stringify(draft);

  const applyFields = (next: NoteFields) => {
    const { tags, ...rest } = next;
    for (const [name, value] of Object.entries(rest)) setValue(name as keyof DailyNoteFormData, value);
    setSelectedTags(tags);
  };

  useEffect(() => {
    let start = initial;
    // O dia de hoje é o do aparelho; o que veio pronto do servidor está em UTC.
    if (!initialData) {
      start = { ...initial, data: formatLocalDate(new Date()) };
      setInitial(start);
      setBase(fingerprint(start));
      setValue("data", start.data);
      setNewHourlyHora(getCurrentBrazilTime());
    }

    const found = readDraft(draftKey(patientId, initialData?.id));
    if (found) {
      // Só volta aos campos o que a pessoa de fato mudou. Se a anotação mudou no servidor
      // nesse meio tempo, a versão antiga vai junto e o servidor pede a comparação ao salvar.
      const sameNote = !initialData || found.base === fingerprint(start);
      const edited = sameNote || found.base !== fingerprint(found.fields);
      if (edited) applyFields(found.fields);
      if (edited && !sameNote) {
        setStaleBase(found.base);
        setVersion(found.versao ?? new Date(0).toISOString());
      }
      setHourlyNotes([...(initialData?.hourlyNotes || []), ...found.hourly]);
      if (found.descricao) {
        setNewHourlyHora(found.hora);
        setNewHourlyDesc(found.descricao);
      }
      setRecovered(edited || found.hourly.length > 0 || found.descricao !== "");
    }
    setDraftReady(true);
    // Só na abertura da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draftReady || finished.current) return;
    const key = draftKey(patientId, savedNoteId);
    if (draft) writeDraft(key, draft);
    else removeDraft(key);
    // `draftText` resume o conteúdo de `draft`, que é um objeto novo a cada desenho.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftReady, draftText, patientId, savedNoteId]);

  const discardDraft = () => {
    removeDraft(draftKey(patientId, savedNoteId));
    applyFields(initial);
    setHourlyNotes(initialData?.hourlyNotes || []);
    setNewHourlyDesc("");
    setStaleBase(null);
    setVersion(loadedVersion);
    setRecovered(false);
  };

  const keepSaved = () => {
    const { fields: saved, version: savedVersion } = conflict!;
    applyFields(saved);
    setInitial(saved);
    setBase(fingerprint(saved));
    setVersion(savedVersion);
    setStaleBase(null);
    setRecovered(false);
    setConflict(null);
  };

  const cancel = () => (dirty ? setConfirmDiscard(true) : router.back());

  const clash = !savedNoteId ? existing.find((note) => note.day === fields.data) : undefined;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addCustomTag = () => {
    const trimmedTag = newTagName.trim();
    if (!trimmedTag) return;

    if (selectedTags.includes(trimmedTag)) {
      setTagError("Essa marcação já está escolhida.");
      return;
    }

    setTagError(undefined);
    setSelectedTags((prev) => [...prev, trimmedTag]);
    setNewTagName("");
  };

  // Buscar medicamentos ativos
  useEffect(() => {
    const fetchMedications = async () => {
      try {
        const response = await fetch(`/api/medications?patientId=${patientId}`);

        if (response.status === 401) {
          try {
            await authClient.signOut();
          } catch (error) {
            console.error("Erro ao fazer logout:", error);
          } finally {
            window.location.href = "/login";
          }
          return;
        }

        const meds = await response.json();
        setActiveMedications(meds.filter((m: any) => m.ativo));
      } catch (error) {
        console.error("Erro ao buscar medicamentos:", error);
      }
    };

    fetchMedications();
  }, [patientId]);

  const addMedicationsToNote = () => {
    if (activeMedications.length === 0) {
      toast.info("Nenhum medicamento ativo encontrado.");
      return;
    }

    // Adicionar tag "Medicamento" se não existir
    if (!selectedTags.includes("Medicamento")) {
      setSelectedTags((prev) => [...prev, "Medicamento"]);
    }

    // Adicionar lista de medicamentos aos detalhes extras
    const medsText = activeMedications
      .map((med) => `- ${med.nome} (${med.dosagem}) - ${med.frequencia}`)
      .join("\n");

    const block = `Medicamentos em uso:\n${medsText}`;
    const current = getValues("detalhesExtras") || "";
    if (!current.includes(block)) {
      setValue("detalhesExtras", `${block}\n\n${current}`);
    }
  };

  // Funções para anotações horárias
  const addHourlyNote = () => {
    if (!newHourlyHora || !newHourlyDesc.trim()) {
      setHourlyError("Preencha a hora e o que aconteceu.");
      return;
    }

    setHourlyError(undefined);
    setHourlyNotes((prev) => [
      ...prev,
      { hora: newHourlyHora, descricao: newHourlyDesc.trim() },
    ]);
    setNewHourlyHora("");
    setNewHourlyDesc("");
  };

  const removeHourlyNote = (index: number) => {
    setHourlyNotes((prev) => prev.filter((_, i) => i !== index));
  };

  const updateHourlyNote = (index: number, changes: Partial<HourlyNote>) => {
    setHourlyNotes((prev) =>
      prev.map((note, i) => (i === index ? { ...note, ...changes } : note))
    );
  };

  const deleteHourlyNoteFromServer = async (id: string) => {
    try {
      const response = await fetch(`/api/notes/${savedNoteId}/hourly/${id}`, {
        method: "DELETE",
      });

      // Se retornar 401, redirecionar para o login
      if (response.status === 401) {
        try {
          await authClient.signOut();
        } catch (error) {
          console.error("Erro ao fazer logout:", error);
        } finally {
          window.location.href = "/login";
        }
        return;
      }

      if (response.ok) {
        setHourlyNotes((prev) => prev.filter((note) => note.id !== id));
      } else {
        toast.error("Não foi possível excluir o registro. Tente de novo.");
      }
    } catch {
      toast.error("Não foi possível excluir o registro. Confira a internet e tente de novo.");
    }
  };

  const onSubmit = async (data: DailyNoteFormData, expected: string | undefined) => {
    // O que está digitado e não foi adicionado se perderia calado.
    if (newHourlyDesc.trim()) {
      setHourlyError("Você escreveu um registro e não adicionou. Toque em “Adicionar Registro” ou apague o texto.");
      return;
    }
    setIsLoading(true);
    setSaveError(null);
    setConflict(null);
    const pendingHourlyNotes = hourlyNotes.filter((note) => !note.id);
    const sessionExpired =
      "Sua sessão expirou. Sem fechar esta tela, faça login em outra aba e tente de novo.";
    try {
      const url = savedNoteId ? `/api/notes/${savedNoteId}` : "/api/notes";

      const method = savedNoteId ? "PUT" : "POST";

      // Salvar anotação diária
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          data: data.data,
          horaDormiu: data.horaDormiu || null,
          horaAcordou: data.horaAcordou || null,
          humor: data.humor ? parseInt(data.humor) : null,
          detalhesExtras: data.detalhesExtras || null,
          tags: selectedTags,
          versao: savedNoteId ? expected : undefined,
        }),
      });

      // Se retornar 401, redirecionar para o login. Com registros horários ainda
      // não salvos, fica na tela para não perdê-los.
      if (response.status === 401 && pendingHourlyNotes.length > 0) {
        setSaveError(`Nada foi salvo agora. ${sessionExpired}`);
        return;
      }

      if (response.status === 401) {
        try {
          await authClient.signOut();
        } catch (error) {
          console.error("Erro ao fazer logout:", error);
        } finally {
          window.location.href = "/login";
        }
        return;
      }

      if (response.status === 409) {
        const { atual } = await response.json();
        const saved = noteFields(atual);
        // Salvaram sem mudar nada: não há o que comparar, grava por cima da versão nova.
        if (fingerprint(saved) === (staleBase ?? base)) return await onSubmit(data, atual.updatedAt);
        setConflict({ version: atual.updatedAt, fields: saved });
        return;
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Erro ao salvar anotação");
      }

      const result = await response.json();
      // A anotação já está no servidor: o rascunho passa a ser só o que faltar.
      removeDraft(draftKey(patientId, savedNoteId));
      setSavedNoteId(result.id);
      setBase(fingerprint(fields));
      setVersion(result.updatedAt);
      setStaleBase(null);

      // Salvar anotações horárias novas (que não têm ID)
      let failures = 0;
      let expired = false;
      for (const hourlyNote of pendingHourlyNotes) {
        try {
          const hourlyResponse = await fetch(`/api/notes/${result.id}/hourly`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              hora: hourlyNote.hora,
              descricao: hourlyNote.descricao,
            }),
          });

          if (!hourlyResponse.ok) {
            expired ||= hourlyResponse.status === 401;
            failures++;
            continue;
          }

          const created = await hourlyResponse.json();
          setHourlyNotes((prev) =>
            prev.map((note) =>
              note === hourlyNote ? { ...note, id: created.id } : note
            )
          );
        } catch (error) {
          console.error(error);
          failures++;
        }
      }

      if (failures > 0) {
        setSaveError(
          `A anotação foi salva, mas ${failures} registro(s) por horário não. ` +
            (expired ? sessionExpired : "Confira os registros marcados e tente de novo.")
        );
        return;
      }

      finished.current = true;
      removeDraft(draftKey(patientId, result.id));
      toast.success("Anotação salva.");
      router.push(`/patients/${patientId}/notes/${result.id}`);
      router.refresh();
    } catch (error) {
      setSaveError(
        error instanceof TypeError || !(error instanceof Error)
          ? "Sem resposta do servidor. O que você digitou continua aqui: confira a internet e tente de novo."
          : error.message
      );
    } finally {
      setIsLoading(false);
    }
  };

  const tagOptions = [...COMMON_TAGS, ...selectedTags.filter((tag) => !COMMON_TAGS.includes(tag))];

  return (
    <form onSubmit={handleSubmit((data) => onSubmit(data, version))} className="space-y-7">
      {recovered && (
        <div role="status" className="space-y-2 rounded-xl border border-warning bg-warning-soft p-3">
          <p className="font-semibold text-warning">Recuperamos o que você não tinha salvo.</p>
          {staleBase !== null && <p>A anotação mudou depois disso. Ao salvar, você compara antes de gravar.</p>}
          <Button variant="outline" size="sm" onClick={discardDraft}>
            Descartar rascunho
          </Button>
        </div>
      )}

      <Field label="Dia da anotação" htmlFor="data" error={errors.data?.message}>
        <Controller
          control={control}
          name="data"
          render={({ field }) => (
            <DateField id="data" required value={field.value} onChange={field.onChange} className={inputClass} />
          )}
        />
        {clash && (
          <p role="status" className="rounded-lg border border-warning bg-warning-soft p-3 text-warning">
            Este dia já tem anotação.{" "}
            <Link href={`/patients/${patientId}/notes/${clash.id}/edit`} className="font-bold underline underline-offset-4">
              Editar a anotação desse dia
            </Link>
          </p>
        )}
      </Field>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-lg font-bold">Humor</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(3.75rem,1fr))] gap-1.5">
          {HUMORES.map(({ value, label, icon: Icon, color }) => {
            const selected = fields.humor === String(value);
            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                // Tocar de novo desmarca: um toque sem querer não obriga a escolher um humor.
                onClick={() => setValue("humor", selected ? "" : String(value))}
                className={cn(
                  "flex min-h-20 flex-col items-center justify-start gap-1 rounded-lg border-2 px-1 py-2 text-sm leading-tight",
                  selected ? "border-primary bg-primary-soft font-bold" : "border-border bg-card"
                )}
              >
                <Icon aria-hidden className={cn("size-9", color)} />
                {label}
              </button>
            );
          })}
        </div>
        <input type="hidden" {...register("humor")} />
      </fieldset>

      <Controller
        control={control}
        name="horaAcordou"
        render={({ field }) => (
          <TimeStepper
            id="horaAcordou"
            label="Acordou"
            icon={Sun}
            common={WAKE_TIMES}
            value={field.value ?? ""}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="horaDormiu"
        render={({ field }) => (
          <TimeStepper
            id="horaDormiu"
            label="Dormiu"
            icon={Moon}
            common={SLEEP_TIMES}
            value={field.value ?? ""}
            onChange={field.onChange}
          />
        )}
      />

      <section aria-labelledby="marcacoes" className="space-y-3">
        <h2 id="marcacoes" className="text-lg font-bold">
          O que marcou o dia
        </h2>
        <div role="group" aria-labelledby="marcacoes" className="flex flex-wrap gap-2">
          {tagOptions.map((tag) => {
            const on = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={on}
                data-state={on ? "on" : "off"}
                onClick={() => toggleTag(tag)}
                className={chipClass}
              >
                {on && <Check aria-hidden className="size-4" />}
                {tag}
              </button>
            );
          })}
        </div>
        <Field label="Outra marcação" htmlFor="novaTag" error={tagError}>
          <div className="flex gap-2">
            <Input
              id="novaTag"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomTag();
                }
              }}
              maxLength={30}
              placeholder="Ex: visita da família"
              className="min-w-0 flex-1"
            />
            <Button variant="outline" onClick={addCustomTag} disabled={!newTagName.trim()}>
              Incluir
            </Button>
          </div>
        </Field>
      </section>

      <section aria-labelledby="registros" className="space-y-3">
        <h2 id="registros" className="flex items-center gap-2 text-lg font-bold">
          <Clock aria-hidden className="size-5 text-muted-foreground" />
          Registros por horário
        </h2>

        {hourlyNotes.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {hourlyNotes.map((note, index) => (
              <li key={note.id || index} className="flex flex-wrap items-start gap-3 p-3">
                {saveError && !note.id ? (
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-sm font-semibold text-destructive">Ainda não salvo</p>
                    <TimeField
                      aria-label="Hora do registro não salvo"
                      value={note.hora}
                      onChange={(hora) => updateHourlyNote(index, { hora })}
                      className={inputClass}
                    />
                    <Input
                      aria-label="Descrição do registro não salvo"
                      value={note.descricao}
                      onChange={(e) => updateHourlyNote(index, { descricao: e.target.value })}
                    />
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <p className="font-bold tabular-nums">{note.hora}</p>
                    <p className="break-words">{note.descricao}</p>
                  </div>
                )}
                <Button
                  variant="destructive-outline"
                  size="sm"
                  aria-label={`Excluir registro das ${note.hora}`}
                  onClick={() => (note.id ? setHourlyToDelete(note) : removeHourlyNote(index))}
                >
                  <Trash2 aria-hidden />
                  Excluir
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-start gap-2">
            <div className="w-24">
              <TimeField
                aria-label="Hora do novo registro"
                value={newHourlyHora}
                onChange={setNewHourlyHora}
                className={cn(inputClass, "text-center tabular-nums")}
                placeholder="Hora"
              />
            </div>
            <Input
              aria-label="O que aconteceu"
              value={newHourlyDesc}
              onChange={(e) => setNewHourlyDesc(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addHourlyNote();
                }
              }}
              className="min-w-40 flex-1"
              placeholder="Descrição do registro..."
            />
          </div>
          {hourlyError && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {hourlyError}
            </p>
          )}
          <Button variant="secondary" block onClick={addHourlyNote}>
            <Plus aria-hidden />
            Adicionar Registro
          </Button>
        </div>
      </section>

      <section className="space-y-2">
        <Label htmlFor="detalhesExtras" className="text-lg font-bold">
          Observações
        </Label>
        <Textarea {...register("detalhesExtras")} id="detalhesExtras" rows={4} placeholder="Observações adicionais..." />
        {activeMedications.length > 0 && (
          <>
            <Button variant="outline" block onClick={addMedicationsToNote}>
              <Pill aria-hidden />
              Adicionar Medicamentos Ativos ({activeMedications.length})
            </Button>
            <p className="text-sm text-muted-foreground">
              Escreve a lista nas observações e marca “Medicamento”.
            </p>
          </>
        )}
      </section>

      {/* Sempre ao alcance do polegar. */}
      <div data-save-bar className="sticky bottom-0 -mx-4 space-y-2 border-t border-border bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {saveError && (
          <p role="alert" className="rounded-lg border border-destructive bg-destructive-soft p-3 text-destructive">
            {saveError}
          </p>
        )}
        <div className="flex flex-wrap-reverse gap-2">
          <Button variant="outline" size="lg" onClick={cancel}>
            Cancelar
          </Button>
          <Button type="submit" size="lg" className="flex-1" disabled={isLoading}>
            {isLoading ? "Salvando..." : saveError ? "Tentar salvar de novo" : initialData ? "Salvar alterações" : "Salvar anotação"}
          </Button>
        </div>
      </div>

      {conflict && (
        <NoteConflictDialog
          saved={conflict.fields}
          mine={fields}
          onClose={() => setConflict(null)}
          onUseSaved={keepSaved}
          onOverwrite={handleSubmit((data) => onSubmit(data, conflict.version))}
        />
      )}
      <ConfirmDialog
        open={hourlyToDelete !== null}
        onOpenChange={(open) => !open && setHourlyToDelete(null)}
        title="Excluir este registro?"
        confirmLabel="Sim, excluir"
        onConfirm={() => {
          deleteHourlyNoteFromServer(hourlyToDelete!.id!);
          setHourlyToDelete(null);
        }}
      >
        O registro das {hourlyToDelete?.hora} vai para a lixeira e pode ser restaurado.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Descartar o que você escreveu?"
        confirmLabel="Descartar"
        onConfirm={() => {
          finished.current = true;
          removeDraft(draftKey(patientId, savedNoteId));
          router.back();
        }}
      >
        O que ainda não foi salvo será perdido.
      </ConfirmDialog>
    </form>
  );
}
