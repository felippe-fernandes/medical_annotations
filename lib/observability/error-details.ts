/**
 * O que um erro pode contar sem contar nada de ninguém: código, nomes do schema, operação e a
 * frase da biblioteca com os valores mascarados. Funções puras, usadas no servidor e no navegador.
 */

/** Modelo do Prisma e a sua tabela. error-details.test.ts confere com o schema. */
export const TABLES: Record<string, string> = {
  Patient: "patients", DailyNote: "daily_notes", HourlyNote: "hourly_notes", Medication: "medications",
  MedicationChange: "medication_changes", DailyNoteVersion: "daily_note_versions", PatientMember: "patient_members",
  AuditLog: "audit_logs", User: "user", Session: "session", Account: "account", Verification: "verification",
  RateLimit: "rate_limit", TourProgress: "tour_progress", UserPreference: "user_preferences",
  Appointment: "appointments", AppointmentEvent: "appointment_events", MedicationDose: "medication_doses",
  QuickRecord: "quick_records", MedicationStock: "medication_stocks", ReportLink: "report_links", Exam: "exams",
};

export const COLUMNS = new Set(
  ("acceptedAt accessToken accessTokenExpiresAt accountId action active alergias alertDays appointmentId at ativo " +
    "authorId campo changedById condicoes contatoNome contatoRelacao contatoTelefone count createdAt createdById " +
    "dailyNoteId data dataNascimento date day deletedAt deletedById descricao detalhesExtras dosagem email " +
    "emailVerified entity entityId expiresAt frequencia givenAt givenById hora horaAcordou horaDormiu humor id " +
    "idToken identifier image informed invitedById ipAddress key lastRequest medicationId medicoReferencia motivo " +
    "name nivel nome notes observacoes password patientId perDose periodEnd periodStart place professional " +
    "providerId quantity quickTypes refreshToken refreshTokenExpiresAt reminderTimes removedAt replacedAt " +
    "replacedById revokedAt scope seenAt specialty status tags text theme time token tokenHash type tzOffset " +
    "summaryFocus focus undoneAt undoneById updatedAt updatedById userAgent userId valorAnterior valorNovo value value2 version writtenAt " +
    "contentType examIds fileKey kind results resultsAt resultsById size uploadedById"
  ).split(" ")
);

/**
 * As palavras que sobrevivem numa mensagem. É o contrário de uma lista de proibidos: nome,
 * anotação e o que mais alguém digitou não estão aqui, então não saem.
 */
const WORDS = new Set(
  ("save that but if when than then without from into by have will would should may might also either both each other same timed timeout a t s can doesn isn don couldn wasn won connector querying reached server’s after all already an and any are argument arguments as at available be because been before bytes call " +
    "cancel canceling cannot check closed code column command complete connect connection constraint context " +
    "could create current database deadlock delete denied depends detected dns does due duplicate econnrefused " +
    "econnreset element enotfound error esgotado etimedout exceeded exist expected failed fetch fetching field " +
    "fields find for foreign found from function had has have in index info input instance invalid invalidating " +
    "invocation is it its json key length limit load made marked max maximum message method missing model more " +
    "must network new no not null of on one only operation or out parse pool position premature prisma " +
    "properties provided query raw reach read reading received record records relation request required " +
    "resend respondeu response result returned run server set size stack statement status syntax table terminated " +
    "terminating the to token too transaction type undefined unexpected unique unknown update upsert url valid " +
    "value violated violates was were while with write"
  ).split(" ")
);

const OPERATION = /`prisma\.(\$?\w+)(?:\.(\w+))?\(\)`/;
const CODE = /^([A-Z][A-Z0-9_]{2,59}|\d{2}[0-9A-Z]{3})$/;
const MASK = "…";

/** Rótulos fixos de um serviço, como "model_not_found": nada que uma pessoa digite tem esta forma. */
const LABEL = /^[a-z]{2,20}(_[a-z]{1,20}){0,6}$/;
const label = (value: unknown) => (typeof value === "string" && LABEL.test(value) ? value : undefined);

/**
 * Falha de um serviço por HTTP (a Groq): o status, os rótulos do erro e, quando é limite, a
 * janela e as contagens. A frase fica de fora daqui: ela segue a máscara.
 */
function httpDetails(status: unknown, answer: any) {
  if (typeof status !== "number" || status < 400 || status > 599) return {};
  const text = typeof answer?.message === "string" ? answer.message : "";
  return {
    status: String(status),
    codigo: label(answer?.code),
    tipo: label(answer?.type),
    janela: text.match(/\((TPM|TPD|RPM|RPD)\)/)?.[1],
    limite: text.match(/\bLimit (\d{1,7})\b/)?.[1],
    pedido: text.match(/\bRequested (\d{1,7})\b/)?.[1],
  };
}

const modelName = (value: unknown) =>
  typeof value === "string" ? Object.keys(TABLES).find((name) => name.toLowerCase() === value.toLowerCase()) : undefined;

const tableName = (value: unknown) => {
  if (typeof value !== "string") return undefined;
  const name = value.replace(/^public\./, "");
  return Object.values(TABLES).includes(name) ? name : undefined;
};

/** Um nome de coluna, uma lista deles ou o nome de um índice ("rate_limit_key_key"). */
const columnNames = (value: unknown) => {
  const list = (Array.isArray(value) ? value : [value]).filter(
    (item): item is string => typeof item === "string" && COLUMNS.has(item.split(".").pop()!)
  );
  return list.length ? list.join(",") : undefined;
};

/** As etiquetas pesquisáveis de um erro: do banco (`codigo`, `modelo`, `tabela`…) ou de um serviço (`status`, `tipo`…). */
export function errorDetails(error: unknown): Record<string, string> {
  const source = (error ?? {}) as { code?: unknown; errorCode?: unknown; message?: unknown; meta?: any; cause?: any; status?: unknown; error?: any };
  const http = httpDetails(source.status, source.error?.error);
  const code = [source.code, source.errorCode, source.cause?.code].find(
    (value): value is string => typeof value === "string" && CODE.test(value)
  );
  const invocation = typeof source.message === "string" ? source.message.match(OPERATION) : null;
  const model = modelName(source.meta?.modelName) ?? modelName(invocation?.[1]);
  const details = {
    ...http,
    codigo: code ?? http.codigo,
    sqlstate: typeof source.meta?.code === "string" && CODE.test(source.meta.code) ? source.meta.code : undefined,
    modelo: model,
    tabela: tableName(source.meta?.table) ?? (model ? TABLES[model] : undefined),
    coluna: columnNames(source.meta?.column) ?? columnNames(source.meta?.target),
    operacao: invocation ? (invocation[2] ?? invocation[1]) : undefined,
  };
  return Object.fromEntries(Object.entries(details).filter(([, value]) => value)) as Record<string, string>;
}

/** Entre aspas ou crases só passa nome do schema; o resto é o valor de alguém. */
const quoted = (content: string) => {
  const name = content.replace(/^public\./, "");
  return COLUMNS.has(name) || tableName(name) || modelName(name) || OPERATION.test(`\`${content}\``);
};

/**
 * A frase fica, o dado sai. Do erro do Prisma vai só o último parágrafo, a explicação: o meio
 * repete os argumentos da chamada.
 */
export function maskMessage(message: unknown): string {
  if (typeof message !== "string" || !message.trim()) return "[sem mensagem]";
  const invocation = message.match(OPERATION);
  const text = invocation ? (message.trim().split(/\n\s*\n/).pop() as string) : message;

  const masked = text
    .slice(0, 600)
    // O apóstrofo de "can't" e "doesn't" não abre aspas.
    .replace(/([A-Za-z])'(t|s|re|ve|ll|d)\b/g, "$1’$2")
    // Um par de aspas, ou uma aspa sem par: daí até o fim da linha não dá para saber o que é.
    .replace(/(["'`])(?:((?:(?!\1)[^\n])*)\1|[^\n]*)/g, (match, mark, content) => {
      if (content === undefined) return `${mark}${MASK}`;
      return quoted(content) ? match : `${mark}${MASK}${mark}`;
    })
    .replace(/[\p{L}\p{N}_@$\\/.:+-]+/gu, (token, offset: number, all: string) => {
      const [, word, tail] = token.match(/^(.*?)([.:]*)$/)!;
      if (!word) return token;
      if (WORDS.has(word.toLowerCase()) || /^P\d{4}$/.test(word)) return token;
      // Contagens e limites: "connection limit: 5", "Resend respondeu 422".
      if (/^\d{1,5}$/.test(word) && /(timeout|limit|status|respondeu|code):? $/i.test(all.slice(0, offset))) return token;
      const before = all[offset - 1];
      if ((before === "`" || before === '"' || before === "'") && quoted(word)) return token;
      return MASK + tail;
    });

  const clean = masked.replace(/…(?:[\s,;.:()+-]*…)+/g, MASK).replace(/\s+/g, " ").trim();
  return invocation ? `prisma.${invocation[1]}${invocation[2] ? `.${invocation[2]}` : ""}: ${clean}` : clean;
}
