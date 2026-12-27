import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import withPWA from "next-pwa";

const nextConfig: NextConfig = {};

const config = withPWA({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
})(nextConfig);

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
