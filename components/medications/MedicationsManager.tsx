"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ExportMedications } from "@/components/medications/ExportMedications";
import { ReminderTimes, type ReminderRow } from "@/components/medications/ReminderTimes";
import { StockDialog } from "@/components/medications/StockDialog";
import { useMedications } from "@/components/medications/useMedications";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ListSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { authClient } from "@/lib/auth/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { AlarmClock, History, Package, Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { stockPhrase } from "@/lib/stock";
import type { Medication } from "@/lib/types/medication";
import { useState } from "react";
import { toast } from "sonner";

const FIELD_LABELS: Record<string, string> = {
  nome: "Nome",
  dosagem: "Dosagem",
  frequencia: "Frequência",
  observacoes: "Observações",
  ativo: "Situação",
  horarios: "Lembrete",
};

const EMPTY_FORM = {
  nome: "",
  dosagem: "",
  frequencia: "",
  observacoes: "",
  motivo: "",
  times: [] as ReminderRow[],
};

/** O corpo que o servidor espera: só os horários preenchidos. */
const toBody = ({ times, ...data }: typeof EMPTY_FORM) => ({
  ...data,
  reminderTimes: times.map((row) => row.value).filter(Boolean),
});

const written = (campo: string, value: string | null) => {
  if (campo === "ativo") return value === "true" ? "ativo" : "desativado";
  return value || "sem texto";
};

interface MedicationsManagerProps {
  patientId: string;
  /** Título da seção; na tela de todos os medicamentos é o nome do paciente. */
  title?: string;
  onMedicationAdded?: (medication: Medication) => void;
  /** Anotador e Administrador mexem; só Administrador exclui. O servidor confere de novo. */
  podeEditar?: boolean;
  podeExcluir?: boolean;
}

export function MedicationsManager({
  patientId,
  title = "Medicamentos",
  onMedicationAdded,
  podeEditar = true,
  podeExcluir = true,
}: MedicationsManagerProps) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Medication | null>(null);
  const [formError, setFormError] = useState<string>();
  const [stockOf, setStockOf] = useState<Medication | null>(null);

  const [formData, setFormData] = useState(EMPTY_FORM);
  // Lista e doses de hoje mudam juntas.
  const reload = () => {
    queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
    queryClient.invalidateQueries({ queryKey: ["doses", patientId] });
  };

  const { data: medications = [], isLoading, error, refetch } = useMedications(patientId);

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await fetch("/api/medications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId, ...toBody(data) }),
      });

      if (response.status === 401) {
        try {
          await authClient.signOut();
        } finally {
          window.location.href = "/login";
        }
        throw new Error("Unauthorized");
      }

      if (!response.ok) throw new Error("Erro ao criar medicamento");
      return response.json();
    },
    onSuccess: (newMed) => {
      reload();
      if (onMedicationAdded) onMedicationAdded(newMed);
      toast.success("Medicamento salvo.");
      resetForm();
    },
    onError: () => setFormError("Não foi possível salvar. Confira a internet e tente de novo."),
  });

  const updateMutation = useMutation({
    // Sem `reminderTimes` o servidor não mexe no lembrete: é o que "Desativar" manda.
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> & { motivo: string } }) => {
      const response = await fetch(`/api/medications/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, motivo: data.motivo || "Atualização de medicamento" }),
      });

      if (response.status === 401) {
        try {
          await authClient.signOut();
        } finally {
          window.location.href = "/login";
        }
        throw new Error("Unauthorized");
      }

      if (!response.ok) throw new Error("Erro ao atualizar medicamento");
      return response.json();
    },
    onSuccess: () => {
      reload();
      toast.success("Medicamento atualizado.");
      // Desativar um não pode apagar o que está sendo digitado para outro.
      if (showForm) resetForm();
    },
    onError: () => {
      // Com o formulário aberto o aviso fica nele; fora dele (desativar), num toast.
      if (showForm) setFormError("Não foi possível salvar. Confira a internet e tente de novo.");
      else toast.error("Não foi possível alterar. Confira a internet e tente de novo.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/medications/${id}`, { method: "DELETE" });

      if (response.status === 401) {
        try {
          await authClient.signOut();
        } finally {
          window.location.href = "/login";
        }
        throw new Error("Unauthorized");
      }

      if (!response.ok) throw new Error("Erro ao deletar medicamento");
      return response.json();
    },
    onSuccess: () => {
      reload();
      toast.success("Medicamento movido para a lixeira.");
      setToDelete(null);
    },
    onError: () => toast.error("Não foi possível excluir. Confira a internet e tente de novo."),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(undefined);

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: toBody(formData) });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (med: Medication) => {
    setFormData({
      nome: med.nome,
      dosagem: med.dosagem,
      frequencia: med.frequencia,
      observacoes: med.observacoes || "",
      motivo: "",
      times: med.reminderTimes.map((value) => ({ id: value, value })),
    });
    setEditingId(med.id);
    setShowForm(true);
  };

  const handleToggleActive = (med: Medication) => {
    updateMutation.mutate({
      id: med.id,
      data: {
        nome: med.nome,
        dosagem: med.dosagem,
        frequencia: med.frequencia,
        observacoes: med.observacoes || "",
        motivo: !med.ativo ? "Reativado" : "Desativado",
        ativo: !med.ativo,
      },
    });
  };

  // Fechar a janela sem querer não apaga o que foi digitado para um medicamento novo.
  const openNew = () => {
    if (editingId) resetForm();
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
    setFormError(undefined);
  };

  const activeMedications = medications.filter(m => m.ativo);
  const inactiveMedications = medications.filter(m => !m.ativo);

  const saving = createMutation.isPending || updateMutation.isPending;

  const card = (med: Medication) => (
    <MedicationCard
      key={med.id}
      medication={med}
      onEdit={handleEdit}
      onToggleActive={handleToggleActive}
      onDelete={setToDelete}
      onStock={setStockOf}
      showHistory={showHistory}
      setShowHistory={setShowHistory}
      podeEditar={podeEditar}
      podeExcluir={podeExcluir}
    />
  );

  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="flex flex-wrap gap-2">
          {medications.length > 0 && <ExportMedications patientId={patientId} />}
          {podeEditar && (
            <Button variant="outline" onClick={openNew}>
              <Plus aria-hidden />
              Adicionar medicamento
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton rows={2} label="Carregando medicamentos" />
      ) : error ? (
        <ErrorState title="Não deu para carregar os medicamentos" onRetry={() => refetch()}>
          Confira a internet e toque em “Tentar de novo”.
        </ErrorState>
      ) : medications.length === 0 ? (
        <p className="rounded-xl border border-dashed border-input p-5 text-center text-muted-foreground">
          Nenhum medicamento cadastrado.{podeEditar && " Toque em “Adicionar medicamento”."}
        </p>
      ) : (
        <>
          {activeMedications.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold">Em uso ({activeMedications.length})</h3>
              <ul className="space-y-3">{activeMedications.map(card)}</ul>
            </div>
          )}
          {inactiveMedications.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold text-muted-foreground">Desativados ({inactiveMedications.length})</h3>
              <ul className="space-y-3">{inactiveMedications.map(card)}</ul>
            </div>
          )}
        </>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent title={editingId ? "Editar medicamento" : "Novo medicamento"}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Nome do medicamento" htmlFor="med-nome">
              <Input
                id="med-nome"
                required
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                placeholder="Ex: Paracetamol"
              />
            </Field>
            <Field label="Dosagem" htmlFor="med-dosagem">
              <Input
                id="med-dosagem"
                required
                value={formData.dosagem}
                onChange={(e) => setFormData({ ...formData, dosagem: e.target.value })}
                placeholder="Ex: 500mg"
              />
            </Field>
            <Field label="Frequência" htmlFor="med-frequencia">
              <Input
                id="med-frequencia"
                required
                value={formData.frequencia}
                onChange={(e) => setFormData({ ...formData, frequencia: e.target.value })}
                placeholder="Ex: 8 em 8 horas"
              />
            </Field>
            <ReminderTimes rows={formData.times} onChange={(times) => setFormData((current) => ({ ...current, times }))} />
            {editingId && (
              <Field label="Motivo da alteração (opcional)" htmlFor="med-motivo">
                <Input
                  id="med-motivo"
                  value={formData.motivo}
                  onChange={(e) => setFormData({ ...formData, motivo: e.target.value })}
                  placeholder="Ex: Ajuste de dosagem"
                />
              </Field>
            )}
            <Field label="Observações (opcional)" htmlFor="med-observacoes">
              <Textarea
                id="med-observacoes"
                value={formData.observacoes}
                onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                rows={2}
                placeholder="Observações adicionais..."
              />
            </Field>

            {formError && (
              <p role="alert" className="font-semibold text-destructive">
                {formError}
              </p>
            )}

            <div className="space-y-2">
              <Button type="submit" size="lg" block disabled={saving}>
                {saving ? "Salvando..." : editingId ? "Salvar alterações" : "Salvar medicamento"}
              </Button>
              <Button variant="outline" block onClick={resetForm}>
                Cancelar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <StockDialog medication={stockOf} onClose={() => setStockOf(null)} onSaved={reload} />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Excluir ${toDelete?.nome}?`}
        confirmLabel={deleteMutation.isPending ? "Excluindo..." : "Sim, excluir"}
        onConfirm={() => deleteMutation.mutate(toDelete!.id)}
        busy={deleteMutation.isPending}
      >
        Vai para a lixeira, com o histórico, e pode ser restaurado. Se a pessoa só parou de tomar, prefira
        “Desativar”.
      </ConfirmDialog>
    </section>
  );
}

interface MedicationCardProps {
  medication: Medication;
  onEdit: (med: Medication) => void;
  onToggleActive: (med: Medication) => void;
  onDelete: (med: Medication) => void;
  onStock: (med: Medication) => void;
  showHistory: string | null;
  setShowHistory: (id: string | null) => void;
  podeEditar: boolean;
  podeExcluir: boolean;
}

function MedicationCard({
  medication,
  onEdit,
  onToggleActive,
  onDelete,
  onStock,
  showHistory,
  setShowHistory,
  podeEditar,
  podeExcluir,
}: MedicationCardProps) {
  const open = showHistory === medication.id;
  // O servidor grava "observações: vazio para vazio" ao desativar; isso não é mudança.
  const changes = (medication.changes ?? []).filter((change) => (change.valorAnterior || "") !== change.valorNovo);
  const Toggle = medication.ativo ? Pause : Play;

  return (
    <li
      className={`space-y-3 rounded-xl border bg-card p-4 ${medication.ativo ? "border-border" : "border-dashed border-input"}`}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="min-w-0 break-words text-lg font-bold">{medication.nome}</h4>
          {medication.ativo ? <Badge tone="success">Ativo</Badge> : <Badge>Desativado</Badge>}
        </div>
        <p className="break-words">
          <strong>{medication.dosagem}</strong> · {medication.frequencia}
        </p>
        {medication.reminderTimes?.length > 0 && (
          <p className="flex items-center gap-2">
            <AlarmClock aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            Lembrete: {medication.reminderTimes.join(", ")}
          </p>
        )}
        {medication.ativo && medication.stock && (
          <p className="flex gap-2">
            <Package aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <span>
              {stockPhrase(medication.stock)}
              {medication.stock.daysLeft === null && " Sem horários no lembrete, o app não sabe quando acaba."}
            </span>
          </p>
        )}
        {medication.observacoes && <p className="break-words text-muted-foreground">{medication.observacoes}</p>}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
        {podeEditar && (
          <Button variant="outline" size="sm" onClick={() => onEdit(medication)}>
            <Pencil aria-hidden />
            Editar
          </Button>
        )}
        {podeEditar && medication.ativo && (
          <Button variant="outline" size="sm" onClick={() => onStock(medication)}>
            <Package aria-hidden />
            Quantidade
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          aria-expanded={open}
          onClick={() => setShowHistory(open ? null : medication.id)}
        >
          <History aria-hidden />
          Histórico
        </Button>
        {podeEditar && (
          <Button variant="outline" size="sm" onClick={() => onToggleActive(medication)}>
            <Toggle aria-hidden />
            {medication.ativo ? "Desativar" : "Reativar"}
          </Button>
        )}
        {podeExcluir && (
          <Button variant="destructive-outline" size="sm" onClick={() => onDelete(medication)}>
            <Trash2 aria-hidden />
            Excluir
          </Button>
        )}
      </div>

      {open && (
        <div className="space-y-2 border-t border-border pt-3">
          <h5 className="font-semibold">Histórico de alterações</h5>
          {changes.length === 0 ? (
            <p className="text-muted-foreground">Sem alterações ainda.</p>
          ) : (
            <ul className="divide-y divide-border">
              {changes.map((change) => (
                <li key={change.id} className="space-y-0.5 py-2">
                  <p className="break-words">
                    <strong>{FIELD_LABELS[change.campo] ?? change.campo}:</strong> de{" "}
                    {written(change.campo, change.valorAnterior)} para {written(change.campo, change.valorNovo)}
                  </p>
                  {change.motivo && <p className="text-muted-foreground">Motivo: {change.motivo}</p>}
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(change.createdAt), "dd/MM/yyyy 'às' HH:mm")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
