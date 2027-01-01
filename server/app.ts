/** @license SPDX-License-Identifier: Apache-2.0 */

import compression from "compression";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { configureJsonBody } from "./middleware/jsonBody";

import advisorRoutes from "./api/routes/advisor";
import templatesRoutes from "./api/routes/templates";
import processDisciplinaryPdfRoutes from "./api/routes/processDisciplinaryPdf";
import debugRoutes from "./api/routes/debug";
import usageRoutes from "./api/routes/usage";
import notificacionesRoutes from "./api/routes/notificaciones";
import adminRoutes from "./api/routes/admin";
import platformRoutes from "./api/routes/platform";
import institutionRoutes from "./api/routes/institution";

export interface CreateAppOptions {
  /** Habilita CSP de desarrollo (HMR, iframes de AI Studio, websockets locales). */
  isDevelopment?: boolean;
}

/**
 * Construye la app Express compartida por el entrypoint de desarrollo
 * (`server/index.ts`) y el serverless (`server/api/index.ts`).
 *
 * No monta archivos estáticos, Vite ni el manejador de errores: cada
 * entrypoint los agrega al final para respetar el orden de middleware.
 */
export function createApp(options: CreateAppOptions = {}): Express {
  const isDevelopment = options.isDevelopment ?? false;
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const localSupabaseConnectSources = (() => {
    try {
      const url = new URL(process.env.VITE_SUPABASE_URL ?? "");
      if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
        return [];
      }
      return [url.origin, `ws://${url.host}`, `wss://${url.host}`];
    } catch {
      return [];
    }
  })();

  const app = express();
  app.set("trust proxy", 1);
  app.use(compression());
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      ...(isDevelopment ? { xFrameOptions: false as const } : {}),
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", ...(isDevelopment ? ["'unsafe-inline'"] : [])],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            "https://fonts.googleapis.com",
          ],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          imgSrc: ["'self'", "data:", "blob:", "https://*.supabase.co"],
          connectSrc: [
            "'self'",
            ...(isDevelopment ? localSupabaseConnectSources : []),
            ...(isDevelopment
              ? ["ws://localhost:3002", "ws://localhost:3000"]
              : []),
            "https://*.supabase.co",
            "wss://*.supabase.co",
            "https://*.posthog.com",
            "https://*.ingest.us.sentry.io",
          ],
          workerSrc: ["'self'", "blob:"],
          ...(isDevelopment
            ? {
                frameAncestors: [
                  "'self'",
                  "https://aistudio.google.com",
                  "https://*.google.com",
                  "https://*.googleusercontent.com",
                  "https://*.usercontent.goog",
                ],
              }
            : {}),
        },
      },
    }),
  );
  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : false,
      credentials: allowedOrigins.length > 0,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  configureJsonBody(app);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // API routes — cada módulo aplica su propio rate limit después de autenticar.
  app.use("/api", advisorRoutes);
  app.use("/api", processDisciplinaryPdfRoutes);

  // API routes — sin rate limit (lectura, utilidades)
  app.use("/api", debugRoutes);
  app.use("/api", templatesRoutes);
  app.use("/api", usageRoutes);
  app.use("/api", notificacionesRoutes);

  app.use("/api", adminRoutes);
  app.use("/api", platformRoutes);
  app.use("/api", institutionRoutes);

  return app;
}
