"use client";

import { DateField, TimeField } from "@/components/ui/DateTimeFields";
import { formatLocalDate, parseDateToLocal } from "@/lib/dateUtils";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, Pill, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
  initialData?: {
    id: string;
    data: Date;
    horaDormiu: string | null;
    horaAcordou: string | null;
    humor: number | null;
    detalhesExtras: string | null;
    tags: string[];
    hourlyNotes?: HourlyNote[];
  };
}

const humorOptions = [
  { value: "1", emoji: "😢", label: "Muito Ruim" },
  { value: "2", emoji: "😟", label: "Ruim" },
  { value: "3", emoji: "😐", label: "Neutro" },
  { value: "4", emoji: "🙂", label: "Bom" },
  { value: "5", emoji: "😄", label: "Muito Bom" },
];

export function DailyNoteForm({ patientId, initialData }: DailyNoteFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [selectedHumor, setSelectedHumor] = useState<string>(
    initialData?.humor?.toString() || ""
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(
    initialData?.tags || []
  );
  const [newTagName, setNewTagName] = useState("");
  const [activeMedications, setActiveMedications] = useState<any[]>([]);

  const getCurrentBrazilTime = () => {
    const now = new Date();
    const brazilTime = new Date(now.getTime() - (3 * 60 * 60 * 1000));
    const hours = brazilTime.getUTCHours().toString().padStart(2, '0');
    const minutes = brazilTime.getUTCMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  const [hourlyNotes, setHourlyNotes] = useState<HourlyNote[]>(
    initialData?.hourlyNotes || []
  );
  const [newHourlyHora, setNewHourlyHora] = useState(getCurrentBrazilTime());
  const [newHourlyDesc, setNewHourlyDesc] = useState("");
  // Preenchido assim que a anotação existe no servidor, para que uma nova
  // tentativa atualize a mesma em vez de criar outra.
  const [savedNoteId, setSavedNoteId] = useState(initialData?.id);
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    setValue,
    getValues,
  } = useForm<DailyNoteFormData>({
    resolver: zodResolver(dailyNoteSchema),
    defaultValues: {
      data: initialData?.data
        ? formatLocalDate(parseDateToLocal(initialData.data))
        : formatLocalDate(new Date()),
      horaDormiu: initialData?.horaDormiu || "",
      horaAcordou: initialData?.horaAcordou || "",
      humor: initialData?.humor?.toString() || "",
      detalhesExtras: initialData?.detalhesExtras || "",
    },
  });

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addCustomTag = () => {
    const trimmedTag = newTagName.trim();
    if (!trimmedTag) return;

    if (selectedTags.includes(trimmedTag)) {
      alert("Esta tag já foi adicionada");
      return;
    }

    setSelectedTags((prev) => [...prev, trimmedTag]);
    setNewTagName("");
  };

  const removeTag = (tag: string) => {
    setSelectedTags((prev) => prev.filter((t) => t !== tag));
  };

  // Buscar medicamentos ativos
  useEffect(() => {
    const fetchMedications = async () => {
      try {
        const response = await fetch(`/api/medications?patientId=${patientId}`);

        if (response.status === 401) {
          try {
            await fetch("/api/auth/logout", { method: "POST" });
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
      alert("Nenhum medicamento ativo encontrado");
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
      alert("Preencha hora e descrição");
      return;
    }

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
    if (!confirm("Excluir este registro? Ele vai para a lixeira e pode ser restaurado.")) return;

    try {
      const response = await fetch(`/api/notes/${savedNoteId}/hourly/${id}`, {
        method: "DELETE",
      });

      // Se retornar 401, redirecionar para o login
      if (response.status === 401) {
        try {
          await fetch("/api/auth/logout", { method: "POST" });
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
        alert("Erro ao deletar registro");
      }
    } catch (error) {
      console.error(error);
      alert("Erro ao deletar registro");
    }
  };

  const onSubmit = async (data: DailyNoteFormData) => {
    setIsLoading(true);
    setSaveError(null);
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
          await fetch("/api/auth/logout", { method: "POST" });
        } catch (error) {
          console.error("Erro ao fazer logout:", error);
        } finally {
          window.location.href = "/login";
        }
        return;
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Erro ao salvar anotação");
      }

      const result = await response.json();
      setSavedNoteId(result.id);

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

      router.push(`/patients/${patientId}/notes/${result.id}`);
      router.refresh();
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Erro ao salvar anotação");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Data */}
      <div>
        <label htmlFor="data" className="block text-sm font-medium text-slate-300 mb-1">
          Data da Anotação *
        </label>
        <Controller
          control={control}
          name="data"
          render={({ field }) => (
            <DateField
              id="data"
              required
              value={field.value}
              onChange={field.onChange}
              className="w-full px-3 py-2 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-700 text-slate-100"
            />
          )}
        />
        {errors.data && (
          <p className="mt-1 text-sm text-red-400">{errors.data.message}</p>
        )}
      </div>

      {/* Sono */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="horaAcordou" className="block text-sm font-medium text-slate-300 mb-1">
            Hora que Acordou
          </label>
          <Controller
            control={control}
            name="horaAcordou"
            render={({ field }) => (
              <TimeField
                id="horaAcordou"
                value={field.value ?? ""}
                onChange={field.onChange}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
          />
        </div>
        <div>
          <label htmlFor="horaDormiu" className="block text-sm font-medium text-slate-300 mb-1">
            Hora que Dormiu
          </label>
          <Controller
            control={control}
            name="horaDormiu"
            render={({ field }) => (
              <TimeField
                id="horaDormiu"
                value={field.value ?? ""}
                onChange={field.onChange}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
          />
        </div>
      </div>

      {/* Humor */}
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-3">
          Humor
        </label>
        <div className="flex gap-2 justify-between">
          {humorOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setSelectedHumor(option.value);
                setValue("humor", option.value);
              }}
              className={`flex-1 flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all ${selectedHumor === option.value
                  ? "border-blue-500 bg-blue-50"
                  : "border-slate-700 hover:border-slate-600"
                }`}
            >
              <span className="text-3xl">{option.emoji}</span>
              <span className="text-xs text-slate-400">{option.label}</span>
            </button>
          ))}
        </div>
        <input type="hidden" {...register("humor")} />
      </div>

      {/* Tags */}
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">
          Tags (marcar eventos importantes)
        </label>

        {/* Tags comuns sugeridas */}
        <p className="text-xs text-slate-400 mb-2">Tags comuns:</p>
        <div className="flex flex-wrap gap-2 mb-3">
          {COMMON_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={`px-3 py-1 rounded-full text-sm transition-all ${selectedTags.includes(tag)
                  ? "bg-blue-600 text-white"
                  : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Botão para adicionar medicamentos */}
        {activeMedications.length > 0 && (
          <div className="mb-3">
            <button
              type="button"
              onClick={addMedicationsToNote}
              className="flex items-center gap-2 px-4 py-2 bg-green-700 text-white rounded-lg hover:bg-green-600 transition-colors text-sm"
            >
              <Pill size={16} />
              Adicionar Medicamentos Ativos ({activeMedications.length})
            </button>
            <p className="text-xs text-slate-500 mt-1">
              Adiciona a tag &quot;Medicamento&quot; e lista os medicamentos ativos nos detalhes
            </p>
          </div>
        )}

        {/* Tags selecionadas */}
        {selectedTags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3 p-3 bg-slate-900 rounded-lg">
            <p className="w-full text-xs text-slate-400 mb-1">Tags selecionadas:</p>
            {selectedTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-3 py-1 bg-blue-600 text-white rounded-full text-sm"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="hover:opacity-80 rounded-full p-0.5"
                >
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Adicionar tag personalizada */}
        <div className="space-y-1">
          <p className="text-xs text-slate-400 mb-1">Ou adicione uma tag personalizada:</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomTag();
                }
              }}
              maxLength={30}
              placeholder="Digite sua tag..."
              className="flex-1 px-3 py-2 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
            <button
              type="button"
              onClick={addCustomTag}
              disabled={!newTagName.trim()}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors text-sm flex items-center gap-1"
            >
              <Plus size={16} />
              Adicionar
            </button>
          </div>
          {newTagName.length > 0 && (
            <p className="text-xs text-slate-400 text-right">
              {newTagName.length}/30 caracteres
            </p>
          )}
        </div>
      </div>

      {/* Anotações Horárias */}
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">
          <Clock size={16} className="inline mr-2" />
          Registros Horários
        </label>

        {/* Lista de anotações horárias */}
        {hourlyNotes.length > 0 && (
          <div className="space-y-2 mb-3">
            {hourlyNotes.map((note, index) => (
              <div
                key={note.id || index}
                className="flex items-start gap-3 p-3 bg-slate-900 rounded-lg"
              >
                {saveError && !note.id ? (
                  <div className="flex-1 space-y-2">
                    <p className="text-xs text-red-400">Ainda não salvo</p>
                    <TimeField
                      aria-label="Hora do registro não salvo"
                      value={note.hora}
                      onChange={(hora) => updateHourlyNote(index, { hora })}
                      className="px-3 py-2 border border-slate-600 rounded-lg text-sm"
                    />
                    <input
                      type="text"
                      aria-label="Descrição do registro não salvo"
                      value={note.descricao}
                      onChange={(e) => updateHourlyNote(index, { descricao: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-600 rounded-lg text-sm"
                    />
                  </div>
                ) : (
                  <div className="flex-1">
                    <p className="text-sm font-medium text-blue-400">{note.hora}</p>
                    <p className="text-sm text-slate-300">{note.descricao}</p>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    note.id
                      ? deleteHourlyNoteFromServer(note.id)
                      : removeHourlyNote(index)
                  }
                  className="p-1 text-red-400 hover:text-red-300 transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Adicionar nova anotação horária */}
        <div className="space-y-2 p-3 bg-slate-900 rounded-lg">
          <div className="grid grid-cols-3 gap-2">
            <TimeField
              value={newHourlyHora}
              onChange={setNewHourlyHora}
              className="w-full px-3 py-2 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              placeholder="Hora"
            />
            <input
              type="text"
              value={newHourlyDesc}
              onChange={(e) => setNewHourlyDesc(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addHourlyNote();
                }
              }}
              className="col-span-2 px-3 py-2 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              placeholder="Descrição do registro..."
            />
          </div>
          <button
            type="button"
            onClick={addHourlyNote}
            className="w-full px-4 py-2 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 transition-colors text-sm flex items-center justify-center gap-2"
          >
            <Plus size={16} />
            Adicionar Registro
          </button>
        </div>
      </div>

      {/* Detalhes Extras */}
      <div>
        <label htmlFor="detalhesExtras" className="block text-sm font-medium text-slate-300 mb-1">
          Detalhes Extras
        </label>
        <textarea
          {...register("detalhesExtras")}
          id="detalhesExtras"
          rows={4}
          className="w-full px-3 py-2 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Observações adicionais..."
        />
      </div>

      {saveError && (
        <div role="alert" className="p-3 rounded-lg border border-red-500 bg-red-950 text-sm text-red-200">
          {saveError}
        </div>
      )}

      {/* Botões */}
      <div className="flex gap-3 pt-4">
        <button
          type="submit"
          disabled={isLoading}
          className="flex-1 bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium"
        >
          {isLoading ? "Salvando..." : saveError ? "Tentar salvar de novo" : initialData ? "Atualizar" : "Criar Anotação"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="px-4 py-3 border border-slate-600 rounded-lg hover:bg-slate-900 transition-colors"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
