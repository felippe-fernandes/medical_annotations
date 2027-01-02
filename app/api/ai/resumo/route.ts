import { AI_MESSAGES, describeAiError, retryWait } from "@/lib/ai/errors";
import { textModel } from "@/lib/ai/model";
import { SUMMARY_SYSTEM, summaryHeader, summaryPrompt } from "@/lib/ai/summaryPrompt";
import { brazilDay, noteDateRange } from "@/lib/dateUtils";
import { recordSelect } from "@/lib/db/records";
import { activePatient } from "@/lib/db/scope";
import { cleanFocus } from "@/lib/focus";
import { captureError, track } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { recordLine, reportRecords, type RecordKey } from "@/lib/records";
import { getUser } from "@/lib/auth/session";
import Groq from "groq-sdk";
import { NextResponse } from "next/server";

// O plano gratuito soma pergunta e resposta no limite por minuto, então a resposta tem teto.
const MAX_COMPLETION_TOKENS = 3000;

export const maxDuration = 60;

// POST - Generate AI summary of a patient's notes
export async function POST(request: Request) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { patientId, startDate, endDate, tags } = body;

    if (!patientId) {
      return NextResponse.json(
        { error: "ID do paciente é obrigatório" },
        { status: 400 }
      );
    }

    const period = noteDateRange(startDate, endDate);
    if (!period) {
      return NextResponse.json(
        { error: "Datas do período inválidas. Escolha as datas de novo." },
        { status: 400 }
      );
    }
    const dateFilter = period.gte || period.lte ? { data: period } : {};

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, ...activePatient(user.id, "cuidadora") },
      include: {
        dailyNotes: {
          where: { ...dateFilter, deletedAt: null },
          orderBy: { data: 'desc' },
          include: {
            hourlyNotes: {
              where: { deletedAt: null },
              orderBy: { hora: 'asc' }
            }
          }
        },
      },
    });

    if (!patient) {
      return NextResponse.json(
        { error: "Paciente não encontrado" },
        { status: 404 }
      );
    }

    let filteredNotes = patient.dailyNotes;
    if (tags && Array.isArray(tags) && tags.length > 0) {
      filteredNotes = filteredNotes.filter((note: any) => {
        return note.tags.some((tag: string) => tags.includes(tag));
      });
    }

    if (filteredNotes.length === 0) {
      return NextResponse.json(
        { error: "Nenhuma anotação encontrada para os filtros selecionados" },
        { status: 400 }
      );
    }

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: AI_MESSAGES.unavailable }, { status: 503 });
    }

    const notesData = filteredNotes.map((note: any) => ({
      data: note.data.toISOString().split('T')[0],
      horaDormiu: note.horaDormiu,
      horaAcordou: note.horaAcordou,
      humor: note.humor ? ["Muito Ruim", "Ruim", "Neutro", "Bom", "Muito Bom"][note.humor - 1] : null,
      tags: note.tags,
      detalhesExtras: note.detalhesExtras || null,
      hourlyNotes: note.hourlyNotes.map((h: any) => ({
        hora: h.hora,
        descricao: h.descricao
      }))
    }));
    const inPeriod = (day: string) => !(startDate && day < startDate) && !(endDate && day > endDate);

    // Só o que ajuda o médico e foi digitado: sem profissional nem local.
    const appointments = await prisma.appointment.findMany({
      // As datas já passaram por noteDateRange: ou estão vazias ou são AAAA-MM-DD.
      where: {
        patientId: patient.id,
        status: "realizada",
        date: { ...(startDate && { gte: startDate }), ...(endDate && { lte: endDate }) },
      },
      orderBy: [{ date: "asc" }, { time: "asc" }],
      select: { date: true, specialty: true, notes: true },
    });

    const rows = await prisma.quickRecord.findMany({
      where: {
        patientId: patient.id,
        deletedAt: null,
        day: { ...(startDate && { gte: startDate }), ...(endDate && { lte: endDate }) },
      },
      select: recordSelect,
    });
    // Com marcações escolhidas, só os dias que entraram no resumo.
    const tagDays = tags?.length
      ? new Set<string>(filteredNotes.map((note: any) => note.data.toISOString().slice(0, 10)))
      : undefined;
    const records = reportRecords(rows, {}, tagDays).map(([date, list]) => ({
      data: date,
      registros: list.map((r) => `${r.time} ${recordLine({ ...r, type: r.type as RecordKey })}`),
    }));

    const medications = await prisma.medication.findMany({
      where: { patientId: patient.id, deletedAt: null },
      orderBy: { nome: "asc" },
      select: {
        nome: true,
        dosagem: true,
        frequencia: true,
        observacoes: true,
        ativo: true,
        changes: { orderBy: { createdAt: "asc" }, select: { campo: true, valorAnterior: true, valorNovo: true, motivo: true, createdAt: true } },
      },
    });
    const medicationChanges = medications.flatMap((medication) =>
      medication.changes
        .map(({ createdAt, ...change }) => ({ data: brazilDay(createdAt), remedio: medication.nome, ...change }))
        .filter((change) => inPeriod(change.data))
    );

    const patientName = patient.nome.replace(/\s+/g, " ").trim();
    const focus = cleanFocus(body.focus);
    const prompt = summaryPrompt({
      patientName,
      focus,
      notes: notesData,
      appointments,
      records,
      medications: medications
        .filter((medication) => medication.ativo)
        .map(({ nome, dosagem, frequencia, observacoes }) => ({ nome, dosagem, frequencia, observacoes })),
      medicationChanges,
    });

    const groq = new Groq({
      apiKey: process.env.GROQ_API_KEY,
      timeout: 50_000,
      maxRetries: 0,
    });

    const startedAt = Date.now();
    // No log, só contagens: nem o texto do destaque nem o das anotações.
    const reportGeneration = (sucesso: boolean) => {
      console.info(
        `[resumo] foco=${focus ? "sim" : "nao"} anotacoes=${notesData.length} consultas=${appointments.length} ` +
          `registros=${rows.length} mudancas=${medicationChanges.length} resultado=${sucesso ? "ok" : "falha"}`
      );
      track(user.id, "resumo_ia_gerado", { sucesso, com_foco: !!focus, duracao_ms: Date.now() - startedAt });
    };

    const model = textModel();
    const ask = {
      messages: [
        {
          role: "system" as const,
          content: SUMMARY_SYSTEM
        },
        {
          role: "user" as const,
          content: prompt
        }
      ],
      model,
      temperature: 0.3,
      max_completion_tokens: MAX_COMPLETION_TOKENS,
      reasoning_effort: "low" as const,
      include_reasoning: false,
    };
    const chatCompletion = await groq.chat.completions.create(ask).catch(async (error: unknown) => {
      const wait = retryWait(error);
      if (wait === null) throw error;
      console.warn(`[ia] limite de uso, nova tentativa em ${wait} ms`);
      await new Promise((resolve) => setTimeout(resolve, wait));
      // Prazo menor: a espera mais a segunda chamada têm de caber em maxDuration.
      return groq.chat.completions.create(ask, { timeout: 40_000 });
    }).catch(async (error: unknown) => {
      reportGeneration(false);
      await captureError(error, "/api/ai/resumo", { modelo_ia: model });
      const { message, status } = describeAiError(error);
      return NextResponse.json({ error: message }, { status });
    });
    if (chatCompletion instanceof NextResponse) return chatCompletion;

    // Um relatório cortado no meio pareceria completo para o médico: melhor não entregar.
    const choice = chatCompletion.choices[0];
    const resumo = choice?.message?.content?.trim();
    if (!resumo || choice.finish_reason === "length") {
      reportGeneration(false);
      const message = choice?.finish_reason === "length" ? AI_MESSAGES.tooLarge : AI_MESSAGES.unknown;
      return NextResponse.json({ error: message }, { status: 502 });
    }
    reportGeneration(true);

    // A sugestão da próxima vez. Se não der para guardar, o resumo é entregue do mesmo jeito.
    if (focus !== (patient.summaryFocus ?? "")) {
      await prisma.patient
        .update({ where: { id: patient.id }, data: { summaryFocus: focus || null } })
        .catch((error) => captureError(error, "/api/ai/resumo"));
    }

    const days = notesData.map((note) => note.data).sort();
    return NextResponse.json({
      resumo: `${summaryHeader({ patientName, focus, first: startDate || days[0], last: endDate || days[days.length - 1] })}\n\n${resumo}`,
      patientName: patient.nome,
      notesCount: filteredNotes.length,
      period: startDate && endDate ? {
        start: startDate,
        end: endDate
      } : null,
      filters: {
        tags: tags && tags.length > 0 ? tags : null
      }
    });

  } catch (error) {
    await captureError(error, "/api/ai/resumo");
    return NextResponse.json(
      { error: AI_MESSAGES.unknown },
      { status: 500 }
    );
  }
}
