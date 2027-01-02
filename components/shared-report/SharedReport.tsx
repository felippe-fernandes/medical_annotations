"use client";

import { AllergyAlert } from "@/components/patients/AllergyAlert";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/ui/page";
import { appointmentTitle } from "@/lib/appointments";
import { formatLocalDate, parseDateToLocal, parseLocalDate } from "@/lib/dateUtils";
import { healthRows } from "@/lib/health";
import { HUMORES } from "@/lib/humor";
import { resultLine, shortDate, type ReportExam } from "@/lib/exams";
import { generatePatientPDF } from "@/lib/pdf-export";
import { recordLine, reportRecords } from "@/lib/records";
import { periodLabel } from "@/lib/report-links";
import type { PatientData } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { FileDown, FileText } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

interface Shared {
  periodStart: string | null;
  periodEnd: string;
  tags: string[];
  expiresAt: string;
  focus: string | null;
  report: PatientData;
}

class Gone extends Error {}

const brDay = (day: string) => day.split("-").reverse().join("/");

async function open(token: string): Promise<Shared> {
  const response = await fetch("/api/shared-report", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (response.status === 404) throw new Gone();
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

/** A página que o médico abre: só leitura, sem conta e sem o resto do app. */
export function SharedReport() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setToken(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  // Uma busca por token: cada uma fica registrada como abertura.
  const { data, error, refetch } = useQuery({
    queryKey: ["shared-report", token],
    queryFn: () => open(token!),
    enabled: !!token,
    staleTime: Infinity,
    retry: false,
  });

  if (token === "" || error instanceof Gone) {
    return (
      <Page>
        <PageHeader title="Este link não vale mais" />
        <p>Ele venceu, foi revogado ou está incompleto. Peça um link novo a quem enviou.</p>
      </Page>
    );
  }
  if (error) {
    return (
      <Page>
        <PageHeader title="Não foi possível abrir" />
        <p>Confira a internet e tente de novo.</p>
        <Button onClick={() => refetch()}>Tentar de novo</Button>
      </Page>
    );
  }
  if (!data) {
    return (
      <Page>
        <p role="status">Abrindo o relatório...</p>
      </Page>
    );
  }
  return <Report {...data} token={token!} />;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

const card = "space-y-1 rounded-xl border border-border bg-card p-4";
const text = "whitespace-pre-wrap break-words";

/** O endereço do arquivo é pedido na hora, porque vence em minutos. */
async function openExam(token: string, examId: string) {
  try {
    const response = await fetch("/api/shared-report/exam", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, examId }),
    });
    if (!response.ok) throw new Error();
    window.location.assign((await response.json()).url);
  } catch {
    toast.error("Não foi possível abrir o arquivo. Tente de novo.");
  }
}

function Exams({ token, exams }: { token: string; exams: ReportExam[] }) {
  return (
    <Section title="Exames">
      {exams.map((exam) => (
        <div key={exam.id} className={card}>
          <h3 className="font-semibold">
            {shortDate(exam.day)}: {exam.kind}
          </h3>
          {exam.results.length === 0 && <p>Sem valores conferidos.</p>}
          <ul>
            {exam.results.map((result, index) => (
              <li key={index} className={text}>
                {resultLine(result)}
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" onClick={() => openExam(token, exam.id)}>
            <FileText aria-hidden />
            Abrir arquivo
          </Button>
        </div>
      ))}
    </Section>
  );
}

function Report({ periodStart, periodEnd, tags, expiresAt, focus, report, token }: Shared & { token: string }) {
  const { nome, dataNascimento, health, appointments = [], records = [], dailyNotes } = report;
  const info = health ? healthRows(health).filter(([label]) => label !== "Alergias") : [];
  const days = reportRecords(records, {});

  const download = () => {
    try {
      generatePatientPDF(report, {
        ...(periodStart && { startDate: parseLocalDate(periodStart), endDate: parseLocalDate(periodEnd) }),
        ...(tags.length && { tags }),
        ...(focus && { focus }),
      });
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente de novo.");
    }
  };

  return (
    <Page>
      <PageHeader
        title={nome}
        subtitle={dataNascimento && `Nasceu em ${format(parseDateToLocal(dataNascimento), "dd/MM/yyyy")}`}
      />
      <p className="text-muted-foreground">
        Relatório de {periodLabel({ periodStart, periodEnd })}
        {tags.length > 0 && `, só dias marcados com ${tags.join(", ")}`}. O link vale até{" "}
        {format(new Date(expiresAt), "dd/MM 'às' HH:mm")}.
      </p>
      <Button size="lg" block onClick={download}>
        <FileDown aria-hidden />
        Baixar PDF
      </Button>

      <AllergyAlert allergies={health?.alergias ?? null} />

      {focus && (
        <p className="rounded-xl border border-primary bg-card p-4 break-words">
          <span className="font-semibold">Destaque pedido: </span>
          {focus}
        </p>
      )}

      {info.length > 0 && (
        <Section title="Saúde e contatos">
          <dl className={card}>
            {info.map(([label, value]) => (
              <div key={label}>
                <dt className="font-semibold">{label}</dt>
                <dd className={text}>{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {appointments.length > 0 && (
        <Section title="Consultas">
          <ul className="space-y-2">
            {appointments.map((a) => (
              <li key={`${a.date} ${a.time} ${appointmentTitle(a)}`} className={card}>
                <p className="font-semibold">
                  {brDay(a.date)} às {a.time}: {appointmentTitle(a)}
                  {a.status === "agendada" && " (marcada)"}
                </p>
                {a.place && <p className={text}>Local: {a.place}</p>}
                {a.notes && <p className={text}>{a.notes}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {days.length > 0 && (
        <Section title="Registros do dia">
          {days.map(([day, list]) => (
            <div key={day} className={card}>
              <h3 className="font-semibold">{brDay(day)}</h3>
              <ul>
                {list.map((record, index) => (
                  <li key={index} className={text}>
                    {record.time} {recordLine(record)}
                    {record.author && ` (${record.author})`}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {report.exams && report.exams.length > 0 && <Exams token={token} exams={report.exams} />}

      <Section title="Anotações">
        {dailyNotes.length === 0 && <p>Não houve anotações no período.</p>}
        {dailyNotes.map((note) => {
          const humor = HUMORES.find((h) => h.value === note.humor);
          return (
            <article key={note.id} className={card}>
              <h3 className="font-semibold">{format(parseDateToLocal(note.data), "dd/MM/yyyy")}</h3>
              {note.tags.length > 0 && <p className="text-muted-foreground">{note.tags.join(", ")}</p>}
              {note.horaAcordou && <p>Acordou: {note.horaAcordou}</p>}
              {note.horaDormiu && <p>Dormiu: {note.horaDormiu}</p>}
              {humor && <p>Humor: {humor.label}</p>}
              {note.detalhesExtras && <p className={text}>{note.detalhesExtras}</p>}
              <ul>
                {note.hourlyNotes.map((hourly, index) => (
                  <li key={index} className={text}>
                    {hourly.hora} {hourly.descricao}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </Section>
    </Page>
  );
}
