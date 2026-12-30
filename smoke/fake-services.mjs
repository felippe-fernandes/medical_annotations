/**
 * Faz o papel do PostHog, do Sentry, do Groq, do Resend e do R2 no teste local e guarda tudo o
 * que o app tentou enviar, para o teste conferir que nada médico saiu.
 */
import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";

const PORT = Number(process.env.FAKE_SERVICES_PORT ?? 54999);
const recorded = [];
const mails = [];
/** O bucket: caminho do objeto para o conteúdo e o tipo. */
const files = new Map();

/** O que a IA falsa "lê" num exame. A glicose é inventada de propósito: não está no PDF do teste. */
const EXAM_VALUES = {
  valores: [
    { nome: "Hemoglobina", valor: "13,5", unidade: "g/dL", referencia: "12,0 a 16,0" },
    { nome: "Glicose", valor: "99", unidade: "mg/dL", referencia: null },
    { nome: "Ferritina", valor: "80", unidade: null, referencia: null },
  ],
};

const decode = (buffer) => {
  if (buffer[0] === 0x1f && buffer[1] === 0x8b) buffer = gunzipSync(buffer);
  const text = buffer.toString("utf8");
  if (!text.startsWith("data=")) return text;
  return Buffer.from(decodeURIComponent(text.slice(5)), "base64").toString("utf8");
};

createServer(async (req, res) => {
  const headers = {
    "access-control-allow-origin": req.headers.origin ?? "*",
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "content-type": "application/json",
  };
  const send = (body) => {
    res.writeHead(200, headers);
    res.end(JSON.stringify(body));
  };
  if (req.method === "OPTIONS") return send({});

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const url = new URL(req.url, "http://localhost");

  if (url.pathname.startsWith("/r2/")) {
    // Sem assinatura, nem no cabeçalho nem no endereço, o R2 recusa.
    if (!req.headers.authorization && !url.searchParams.has("X-Amz-Signature")) return res.writeHead(403).end();
    if (req.method === "PUT") {
      files.set(url.pathname, { body: Buffer.concat(chunks), type: req.headers["content-type"] });
      return res.writeHead(200).end();
    }
    if (req.method === "DELETE") {
      files.delete(url.pathname);
      return res.writeHead(204).end();
    }
    const file = files.get(url.pathname);
    if (!file) return res.writeHead(404).end();
    return res.writeHead(200, { "content-type": file.type }).end(file.body);
  }
  if (url.pathname === "/files") return send([...files.keys()]);
  if (url.pathname === "/recorded") return send(recorded);
  if (url.pathname === "/mails") return send(mails);
  if (url.pathname === "/emails") {
    mails.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    return send({ id: "synthetic" });
  }
  if (url.pathname === "/health") return send({ ok: true });
  if (url.pathname.endsWith("/chat/completions")) {
    // Só a leitura de exame pede JSON.
    const exam = Buffer.concat(chunks).toString("utf8").includes('"json_object"');
    const content = exam ? JSON.stringify(EXAM_VALUES) : "## Texto sintético da IA";
    return send({ choices: [{ message: { role: "assistant", content } }] });
  }

  const service = url.pathname.includes("/envelope") ? "sentry" : "posthog";
  recorded.push({ service, url: req.url, body: decode(Buffer.concat(chunks)) });
  return send({ status: 1 });
}).listen(PORT, () => console.log(`fake posthog/sentry/groq/resend/r2 on :${PORT}`));
