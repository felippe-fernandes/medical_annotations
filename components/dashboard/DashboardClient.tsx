"use client";

import { formatLocalDate, parseDateToLocal } from "@/lib/dateUtils";
import { LatestNote, PatientsWithNotes } from "@/lib/types";
import { useUnauthorizedHandler } from "@/lib/utils/api";
import { format, startOfDay, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Activity, Calendar, Clock, FileText, Filter, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import DatePicker from "react-datepicker";

interface DashboardStats {
  totalPatients: number;
  totalNotes: number;
  totalHourlyNotes: number;
  filteredNotes: number;
  todayNotes: number;
  recentNotes: number;
  avgHumor: string | null;
  latestNotes: LatestNote[];
  patientsWithNotes: PatientsWithNotes[];
  dateRange: {
    startDate: string;
    endDate: string;
  };
}

export function DashboardClient() {
  const [startDate, setStartDate] = useState<Date>(startOfDay(subDays(new Date(), 30)));
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);

  const { UnauthorizedScreen } = useUnauthorizedHandler();
  const humorEmojis = ["😢", "😟", "😐", "🙂", "😄"];

  const fetchStats = useCallback(async (retryCount = 0) => {
    if (retryCount === 0) {
      setLoading(true);
      setError(null);
    }

    try {
      const params = new URLSearchParams({
        startDate: formatLocalDate(startDate),
        endDate: formatLocalDate(endDate),
        today: formatLocalDate(new Date()),
      });

      const response = await fetch(`/api/dashboard/stats?${params}`);

      if (response.status === 401) {
        setIsUnauthorized(true);
        setLoading(false);
        return;
      }

      if (!response.ok) {
        throw new Error(`Erro ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setStats(data);
      setLoading(false);
    } catch (err) {
      console.error("Erro ao buscar estatísticas:", err);

      if (retryCount < 2) {
        setTimeout(() => fetchStats(retryCount + 1), 1000 * (retryCount + 1));
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Erro ao carregar estatísticas. Tente recarregar a página."
        );
        setLoading(false);
      }
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (isUnauthorized) {
    return <UnauthorizedScreen />;
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-card rounded-lg shadow-xl max-w-md w-full p-6">
          <div className="mb-4">
            <div className="mx-auto w-16 h-16 bg-destructive-soft rounded-full flex items-center justify-center mb-4">
              <svg
                className="w-8 h-8 text-destructive"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2 text-center">
              Erro ao Carregar Dados
            </h2>
            <p className="text-muted-foreground mb-6 text-center">{error}</p>
          </div>
          <button
            onClick={() => fetchStats()}
            className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    );
  }

  if (loading || !stats) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <div className="text-muted-foreground">Carregando estatísticas...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen ">
      <div className="max-w-6xl mx-auto p-4">
        {/* Filtro de Data */}
        <div className="bg-card rounded-lg shadow p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="text-primary" size={20} />
            <h2 className="text-lg font-semibold text-foreground">Filtrar Período</h2>
          </div>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-foreground mb-2">
                Data Inicial
              </label>
              <DatePicker
                selected={startDate}
                onChange={(date) => date && setStartDate(date)}
                selectsStart
                startDate={startDate}
                endDate={endDate}
                maxDate={endDate}
                dateFormat="dd/MM/yyyy"
                locale={ptBR}
                className="w-full px-4 py-2 bg-card border border-input rounded-lg text-foreground"
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-foreground mb-2">
                Data Final
              </label>
              <DatePicker
                selected={endDate}
                onChange={(date) => date && setEndDate(date)}
                selectsEnd
                startDate={startDate}
                endDate={endDate}
                minDate={startDate}
                maxDate={new Date()}
                dateFormat="dd/MM/yyyy"
                locale={ptBR}
                className="w-full px-4 py-2 bg-card border border-input rounded-lg text-foreground"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Mostrando dados de{" "}
            <span className="font-medium text-muted-foreground">
              {format(startDate, "dd/MM/yyyy")}
            </span>{" "}
            até{" "}
            <span className="font-medium text-muted-foreground">
              {format(endDate, "dd/MM/yyyy")}
            </span>
          </p>
        </div>

        {/* Cards de Estatísticas */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
          {/* Total Pacientes */}
          <div className="bg-card rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 bg-primary-soft rounded-lg">
                <Users size={24} className="text-primary" />
              </div>
              <span className="text-3xl font-bold text-foreground">{stats.totalPatients}</span>
            </div>
            <p className="text-sm text-muted-foreground">Pacientes</p>
            <Link href="/patients" className="text-xs text-primary hover:underline mt-2 block">
              Ver todos →
            </Link>
          </div>

          {/* Total Anotações */}
          <div className="bg-card rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 bg-success-soft rounded-lg">
                <FileText size={24} className="text-success" />
              </div>
              <span className="text-3xl font-bold text-foreground">{stats.totalNotes}</span>
            </div>
            <p className="text-sm text-muted-foreground">Anotações</p>
            <p className="text-xs text-muted-foreground mt-1">total geral</p>
          </div>

          {/* Registros Horários */}
          <div className="bg-card rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 bg-primary-soft rounded-lg">
                <Clock size={24} className="text-primary" />
              </div>
              <span className="text-3xl font-bold text-foreground">{stats.totalHourlyNotes}</span>
            </div>
            <p className="text-sm text-muted-foreground">Registros Horários</p>
            <p className="text-xs text-muted-foreground mt-1">total geral</p>
          </div>

          {/* Anotações de Hoje */}
          <div className="bg-card rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 bg-muted rounded-lg">
                <Calendar size={24} className="text-muted-foreground" />
              </div>
              <span className="text-3xl font-bold text-foreground">{stats.todayNotes}</span>
            </div>
            <p className="text-sm text-muted-foreground">Hoje</p>
          </div>

          {/* No Período Selecionado */}
          <div className="bg-card rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 bg-warning-soft rounded-lg">
                <TrendingUp size={24} className="text-warning" />
              </div>
              <span className="text-3xl font-bold text-foreground">{stats.filteredNotes}</span>
            </div>
            <p className="text-sm text-muted-foreground">No Período</p>
          </div>

          {/* Média de Humor */}
          <div className="bg-card rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 bg-muted rounded-lg">
                <Activity size={24} className="text-muted-foreground" />
              </div>
              {stats.avgHumor ? (
                <span className="text-3xl font-bold text-foreground">{stats.avgHumor}</span>
              ) : (
                <span className="text-2xl text-muted-foreground">-</span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">Humor Médio</p>
            <p className="text-xs text-muted-foreground mt-1">no período</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Últimas Anotações */}
          <div className="bg-card rounded-lg shadow">
            <div className="p-6 border-b border-border">
              <h2 className="text-lg font-semibold text-foreground">Últimas Anotações</h2>
              <p className="text-xs text-muted-foreground mt-1">no período selecionado</p>
            </div>
            <div className="p-6">
              {stats.latestNotes.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">Nenhuma anotação no período</p>
              ) : (
                <div className="space-y-4">
                  {stats.latestNotes.map((note) => {
                    return <Link
                      key={note.id}
                      href={`/patients/${note.patient.id}/notes/${note.id}`}
                      className="block p-4 bg-muted rounded-lg hover:bg-accent transition-colors"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-medium text-foreground">{note.patient.nome}</p>
                          <p className="text-sm text-muted-foreground">
                            {format(parseDateToLocal(note.data), "dd 'de' MMMM", { locale: ptBR })}
                          </p>
                        </div>
                        {note.humor && (
                          <span className="text-2xl">{humorEmojis[note.humor - 1]}</span>
                        )}
                      </div>
                      {note.tags && note.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {note.tags.map((tag, idx) => (
                            <span
                              key={idx + tag}
                              className="inline-block px-2 py-0.5 bg-muted text-muted-foreground rounded-full text-sm"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {note.detalhesExtras && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {note.detalhesExtras}
                        </p>
                      )}
                    </Link>;
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Pacientes com Mais Anotações */}
          <div className="bg-card rounded-lg shadow">
            <div className="p-6 border-b border-border">
              <h2 className="text-lg font-semibold text-foreground">Pacientes Ativos</h2>
              <p className="text-xs text-muted-foreground mt-1">no período selecionado</p>
            </div>
            <div className="p-6">
              {stats.patientsWithNotes.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">Nenhum paciente no período</p>
              ) : (
                <div className="space-y-3">
                  {stats.patientsWithNotes.map((patient) => (
                    <Link
                      key={patient.id}
                      href={`/patients/${patient.id}`}
                      className="flex items-center justify-between p-4 bg-muted rounded-lg hover:bg-accent transition-colors"
                    >
                      <div>
                        <p className="font-medium text-foreground">{patient.nome}</p>
                        {patient.dataNascimento && (
                          <p className="text-xs text-muted-foreground">
                            {format(parseDateToLocal(patient.dataNascimento), "dd/MM/yyyy")}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-primary">
                          {patient._count.dailyNotes}
                        </p>
                        <p className="text-xs text-muted-foreground">anotações</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Ação Rápida */}
        <div className="mt-6">
          <Link
            href="/patients"
            className="block w-full bg-primary text-primary-foreground text-center py-4 rounded-lg hover:bg-primary/90 transition-colors font-medium"
          >
            Ver Todos os Pacientes
          </Link>
        </div>
      </div>
    </div>
  );
}
