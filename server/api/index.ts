/** @license SPDX-License-Identifier: Apache-2.0 */

import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureRuntimeConfig } from "../config/runtime";
import { createApp } from "../app";
import { errorHandler } from "../middleware/errorHandler";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

ensureRuntimeConfig();

const app = createApp({ isDevelopment: false });
const distPath = path.join(__dirname, "..", "dist");

app.use(express.static(distPath));
app.get("*", (_req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

// Global error handler — must be registered after routes and static fallback.
app.use(errorHandler);

export default app;
