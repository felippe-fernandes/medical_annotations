"use client";

import { authClient } from "@/lib/auth/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Edit2, History, Pill, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";

interface Medication {
  id: string;
  nome: string;
  dosagem: string;
  frequencia: string;
  observacoes: string | null;
  ativo: boolean;
  createdAt: string;
  changes?: MedicationChange[];
}

interface MedicationChange {
  id: string;
  campo: string;
  valorAnterior: string | null;
  valorNovo: string;
  motivo: string | null;
  createdAt: string;
}

interface MedicationsManagerProps {
  patientId: string;
  onMedicationAdded?: (medication: Medication) => void;
}

export function MedicationsManager({ patientId, onMedicationAdded }: MedicationsManagerProps) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    nome: "",
    dosagem: "",
    frequencia: "",
    observacoes: "",
    motivo: "",
  });

  const { data: medications = [], isLoading, error, refetch } = useQuery<Medication[]>({
    queryKey: ["medications", patientId],
    queryFn: async () => {
      const response = await fetch(`/api/medications?patientId=${patientId}`);

      if (response.status === 401) {
        try {
          await authClient.signOut();
        } catch (error) {
          console.error("Erro ao fazer logout:", error);
        } finally {
          window.location.href = "/login";
        }
        throw new Error("Unauthorized");
      }

      if (!response.ok) {
        throw new Error(`Erro ${response.status}: ${response.statusText}`);
      }

      return response.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await fetch("/api/medications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId, ...data }),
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
      queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
      if (onMedicationAdded) onMedicationAdded(newMed);
      resetForm();
    },
    onError: (error) => {
      console.error("Erro ao criar medicamento:", error);
      alert("Erro ao salvar medicamento");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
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
      queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
      resetForm();
    },
    onError: (error) => {
      console.error("Erro ao atualizar medicamento:", error);
      alert("Erro ao atualizar medicamento");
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
      queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
    },
    onError: (error) => {
      console.error("Erro ao deletar medicamento:", error);
      alert("Erro ao deletar medicamento");
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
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
      } as any,
    });
  };

  const handleDelete = (id: string) => {
    if (!confirm("Excluir este medicamento? Ele vai para a lixeira e pode ser restaurado.")) return;
    deleteMutation.mutate(id);
  };

  const resetForm = () => {
    setFormData({
      nome: "",
      dosagem: "",
      frequencia: "",
      observacoes: "",
      motivo: "",
    });
    setEditingId(null);
    setShowForm(false);
  };

  const activeMedications = medications.filter(m => m.ativo);
  const inactiveMedications = medications.filter(m => !m.ativo);

  if (isLoading) {
    return (
      <div className="bg-card rounded-lg p-6">
        <div className="flex items-center gap-3">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary"></div>
          <p className="text-muted-foreground">Carregando medicamentos...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-card rounded-lg shadow-lg">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-2">
            <Pill size={24} className="text-success" />
            <h2 className="text-xl font-bold text-foreground">Medicamentos</h2>
          </div>
        </div>
        <div className="p-6">
          <div className="bg-destructive-soft border border-destructive rounded-lg p-4">
            <p className="text-destructive mb-3">
              {error instanceof Error ? error.message : "Erro ao carregar medicamentos"}
            </p>
            <button
              onClick={() => refetch()}
              className="px-4 py-2 bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 transition-colors text-sm"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-lg shadow-lg">
      <div className="p-6 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Pill size={24} className="text-success" />
            <h2 className="text-xl font-bold text-foreground">Medicamentos</h2>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
          >
            {showForm ? <X size={18} /> : <Plus size={18} />}
            {showForm ? "Cancelar" : "Adicionar"}
          </button>
        </div>
      </div>

      {/* Formulário */}
      {showForm && (
        <form onSubmit={handleSubmit} className="p-6 border-b border-border bg-muted">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Nome do Medicamento *
              </label>
              <input
                type="text"
                required
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                className="w-full px-3 py-2 bg-card border border-input rounded-lg text-foreground "
                placeholder="Ex: Paracetamol"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Dosagem *
              </label>
              <input
                type="text"
                required
                value={formData.dosagem}
                onChange={(e) => setFormData({ ...formData, dosagem: e.target.value })}
                className="w-full px-3 py-2 bg-card border border-input rounded-lg text-foreground "
                placeholder="Ex: 500mg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Frequência *
              </label>
              <input
                type="text"
                required
                value={formData.frequencia}
                onChange={(e) => setFormData({ ...formData, frequencia: e.target.value })}
                className="w-full px-3 py-2 bg-card border border-input rounded-lg text-foreground "
                placeholder="Ex: 8 em 8 horas"
              />
            </div>

            {editingId && (
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Motivo da Alteração
                </label>
                <input
                  type="text"
                  value={formData.motivo}
                  onChange={(e) => setFormData({ ...formData, motivo: e.target.value })}
                  className="w-full px-3 py-2 bg-card border border-input rounded-lg text-foreground "
                  placeholder="Ex: Ajuste de dosagem"
                />
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-foreground mb-2">
                Observações
              </label>
              <textarea
                value={formData.observacoes}
                onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 bg-card border border-input rounded-lg text-foreground "
                placeholder="Observações adicionais..."
              />
            </div>
          </div>

          <div className="flex gap-3 mt-4">
            <button
              type="submit"
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              {editingId ? "Atualizar" : "Adicionar"}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 bg-secondary text-foreground rounded-lg hover:bg-accent transition-colors"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Lista de Medicamentos Ativos */}
      <div className="p-6">
        {activeMedications.length === 0 && inactiveMedications.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Nenhum medicamento cadastrado
          </p>
        ) : (
          <>
            {activeMedications.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-foreground mb-3">
                  Ativos ({activeMedications.length})
                </h3>
                <div className="space-y-3">
                  {activeMedications.map((med) => (
                    <MedicationCard
                      key={med.id}
                      medication={med}
                      onEdit={handleEdit}
                      onToggleActive={handleToggleActive}
                      onDelete={handleDelete}
                      showHistory={showHistory}
                      setShowHistory={setShowHistory}
                    />
                  ))}
                </div>
              </div>
            )}

            {inactiveMedications.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-3">
                  Inativos ({inactiveMedications.length})
                </h3>
                <div className="space-y-3">
                  {inactiveMedications.map((med) => (
                    <MedicationCard
                      key={med.id}
                      medication={med}
                      onEdit={handleEdit}
                      onToggleActive={handleToggleActive}
                      onDelete={handleDelete}
                      showHistory={showHistory}
                      setShowHistory={setShowHistory}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface MedicationCardProps {
  medication: Medication;
  onEdit: (med: Medication) => void;
  onToggleActive: (med: Medication) => void;
  onDelete: (id: string) => void;
  showHistory: string | null;
  setShowHistory: (id: string | null) => void;
}

function MedicationCard({
  medication,
  onEdit,
  onToggleActive,
  onDelete,
  showHistory,
  setShowHistory,
}: MedicationCardProps) {
  return (
    <div
      className={`p-4 rounded-lg border ${medication.ativo
          ? "bg-muted border-success"
          : "bg-muted border-border opacity-60"
        }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h4 className="text-lg font-semibold text-foreground">
              {medication.nome}
            </h4>
            {medication.ativo ? (
              <span className="px-2 py-0.5 text-xs bg-success-soft text-success rounded-full border border-success">
                Ativo
              </span>
            ) : (
              <span className="px-2 py-0.5 text-xs bg-secondary text-muted-foreground rounded-full">
                Inativo
              </span>
            )}
          </div>
          <div className="space-y-1 text-sm">
            <p className="text-foreground">
              <span className="font-medium">Dosagem:</span> {medication.dosagem}
            </p>
            <p className="text-foreground">
              <span className="font-medium">Frequência:</span> {medication.frequencia}
            </p>
            {medication.observacoes && (
              <p className="text-muted-foreground text-xs mt-2">
                {medication.observacoes}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {medication.changes && medication.changes.length > 0 && (
            <button
              onClick={() =>
                setShowHistory(showHistory === medication.id ? null : medication.id)
              }
              className="p-2 text-primary hover:bg-card rounded transition-colors"
              title="Ver histórico"
            >
              <History size={18} />
            </button>
          )}
          <button
            onClick={() => onEdit(medication)}
            className="p-2 text-muted-foreground hover:text-primary hover:bg-card rounded transition-colors"
            title="Editar"
          >
            <Edit2 size={18} />
          </button>
          <button
            onClick={() => onToggleActive(medication)}
            className={`p-2 rounded transition-colors ${medication.ativo
                ? "text-muted-foreground hover:text-foreground hover:bg-card"
                : "text-muted-foreground hover:text-success hover:bg-card"
              }`}
            title={medication.ativo ? "Desativar" : "Reativar"}
          >
            {medication.ativo ? <X size={18} /> : <Check size={18} />}
          </button>
          <button
            onClick={() => onDelete(medication.id)}
            className="p-2 text-muted-foreground hover:text-destructive hover:bg-card rounded transition-colors"
            title="Deletar"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>

      {/* Histórico de Mudanças */}
      {showHistory === medication.id && medication.changes && (
        <div className="mt-4 pt-4 border-t border-border">
          <h5 className="text-sm font-semibold text-foreground mb-2">
            Histórico de Alterações
          </h5>
          <div className="space-y-2">
            {medication.changes.map((change) => (
              <div key={change.id} className="text-xs bg-card p-2 rounded">
                <p className="text-foreground">
                  <span className="font-medium capitalize">{change.campo}:</span>{" "}
                  {change.valorAnterior && (
                    <span className="text-muted-foreground line-through">
                      {change.valorAnterior}
                    </span>
                  )}{" "}
                  <span className="text-success">{change.valorNovo}</span>
                </p>
                {change.motivo && (
                  <p className="text-muted-foreground italic mt-1">{change.motivo}</p>
                )}
                <p className="text-muted-foreground mt-1">
                  {new Date(change.createdAt).toLocaleString("pt-BR")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
