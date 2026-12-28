/**
 * Faz o papel do PostHog, do Sentry, do Groq e do Resend no teste local e guarda tudo o que
 * o app tentou enviar, para o teste conferir que nada médico saiu.
 */
import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";

const PORT = Number(process.env.FAKE_SERVICES_PORT ?? 54999);
const recorded = [];
const mails = [];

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

  if (url.pathname === "/recorded") return send(recorded);
  if (url.pathname === "/mails") return send(mails);
  if (url.pathname === "/emails") {
    mails.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    return send({ id: "synthetic" });
  }
  if (url.pathname === "/health") return send({ ok: true });
  if (url.pathname.endsWith("/chat/completions")) {
    return send({ choices: [{ message: { role: "assistant", content: "## Texto sintético da IA" } }] });
  }

  const service = url.pathname.includes("/envelope") ? "sentry" : "posthog";
  recorded.push({ service, url: req.url, body: decode(Buffer.concat(chunks)) });
  return send({ status: 1 });
}).listen(PORT, () => console.log(`fake posthog/sentry/groq/resend on :${PORT}`));
