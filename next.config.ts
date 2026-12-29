import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

// Sem service worker de cache: o app não funciona offline e nenhuma resposta com dado
// médico deve ficar guardada no aparelho. public/sw.js só remove um que já exista.
const config: NextConfig = {};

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
