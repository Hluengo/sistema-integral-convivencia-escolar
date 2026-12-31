/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

import { errorHandler } from "./middleware/errorHandler";
import { ensureRuntimeConfig } from "./config/runtime";
import { createApp } from "./app";

dotenv.config();
// Environment variables supplied by the caller (CI/E2E/deploy) take precedence over local files.
dotenv.config({ path: ".env.local" });

const app = createApp({ isDevelopment: process.env.NODE_ENV !== "production" });
const PORT = Number.parseInt(process.env.PORT || "3000", 10);

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.use(errorHandler);

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

ensureRuntimeConfig();
startServer();
