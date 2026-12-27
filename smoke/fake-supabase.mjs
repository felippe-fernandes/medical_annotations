/**
 * Auth do Supabase de mentira, só para o teste local de fumaça. Implementa o mínimo que
 * o @supabase/ssr usa. Qualquer e-mail entra com a senha "senha-sintetica".
 */
import { createHash } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.FAKE_SUPABASE_PORT ?? 54321);
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

const userFor = (email) => {
  const h = createHash("sha256").update(email).digest("hex");
  return {
    id: `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`,
    aud: "authenticated",
    role: "authenticated",
    email,
    app_metadata: {},
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
};

const session = (email) => {
  const user = userFor(email);
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const access_token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, email, exp: expires_at })}.fake`;
  return { access_token, refresh_token: `refresh:${email}`, token_type: "bearer", expires_in: 3600, expires_at, user };
};

createServer(async (req, res) => {
  const headers = {
    "access-control-allow-origin": req.headers.origin ?? "*",
    "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
    "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
    "content-type": "application/json",
  };
  const send = (status, body) => {
    res.writeHead(status, headers);
    res.end(body ? JSON.stringify(body) : undefined);
  };
  if (req.method === "OPTIONS") return send(204);

  let raw = "";
  for await (const chunk of req) raw += chunk;
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/health") return send(200, { ok: true });
  if (url.pathname === "/auth/v1/token") {
    const body = JSON.parse(raw || "{}");
    if (url.searchParams.get("grant_type") === "password" && body.password === "senha-sintetica") {
      return send(200, session(body.email));
    }
    if (url.searchParams.get("grant_type") === "refresh_token" && body.refresh_token?.startsWith("refresh:")) {
      return send(200, session(body.refresh_token.slice("refresh:".length)));
    }
    return send(400, { error: "invalid_grant", error_description: "Invalid login credentials" });
  }
  if (url.pathname === "/auth/v1/user") {
    const [, payload] = (req.headers.authorization ?? "").replace("Bearer ", "").split(".");
    if (!payload) return send(401, { message: "no session" });
    return send(200, userFor(JSON.parse(Buffer.from(payload, "base64url").toString()).email));
  }
  if (url.pathname === "/auth/v1/logout") return send(204);
  return send(404, { message: "not found" });
}).listen(PORT, () => console.log(`fake supabase auth on :${PORT}`));
