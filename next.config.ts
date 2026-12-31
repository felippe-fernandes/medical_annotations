import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

// Valem para toda resposta: página, API e arquivo estático.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

// Sem service worker de cache: o app não funciona offline e nenhuma resposta com dado
// médico deve ficar guardada no aparelho. public/sw.js só remove um que já exista.
const config: NextConfig = {
  headers: async () => [
    { source: "/:path*", headers: securityHeaders },
    // Estes headers vencem os da rota, e o endereço assinado do exame pede a regra mais estrita.
    { source: "/api/exams/:id/file", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
  ],
};

// Os source maps só são enviados com o token; sem ele o build é o de sempre.
export default process.env.SENTRY_AUTH_TOKEN
  ? withSentryConfig(config, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      silent: true,
      telemetry: false,
      sourcemaps: { deleteSourcemapsAfterUpload: true },
    })
  : config;
