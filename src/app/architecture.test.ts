/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

describe("arquitectura FSD: sin capa legacy src/components", () => {
  it("src/components no existe (capa legacy eliminada)", async () => {
    const entries = await readdir(srcDir);
    assert.ok(
      !entries.includes("components"),
      "src/components no debería existir",
    );
  });

  it("los consumidores apuntan a FSD (features/widgets/shared)", async () => {
    const { readFile } = await import("node:fs/promises");
    const lazyComponents = await readFile(
      join(srcDir, "app", "lazyAppComponents.ts"),
      "utf8",
    );
    assert.ok(
      lazyComponents.includes('import("../features/causas/MainContent")') ||
        lazyComponents.includes("import('../features/causas/MainContent')"),
    );
    assert.ok(
      lazyComponents.includes(
        'import("../features/command-palette/CommandPalette")',
      ) ||
        lazyComponents.includes(
          "import('../features/command-palette/CommandPalette')",
        ),
    );
    assert.ok(
      lazyComponents.includes('import("../pages/login/LoginPage")') ||
        lazyComponents.includes("import('../pages/login/LoginPage')"),
    );
  });

  it("ambos entrypoints usan la app compartida con las rutas canónicas", async () => {
    const { readFile } = await import("node:fs/promises");
    const [developmentEntry, serverlessEntry, sharedApp] = await Promise.all([
      readFile(join(srcDir, "..", "server", "index.ts"), "utf8"),
      readFile(join(srcDir, "..", "server", "api", "index.ts"), "utf8"),
      readFile(join(srcDir, "..", "server", "app.ts"), "utf8"),
    ]);
    for (const entry of [developmentEntry, serverlessEntry]) {
      assert.match(entry, /createApp\(/);
      assert.doesNotMatch(entry, /app\.use\(['"]\/api['"],/);
    }
    for (const route of [
      "advisorRoutes",
      "templatesRoutes",
      "processDisciplinaryPdfRoutes",
      "debugRoutes",
      "usageRoutes",
      "notificacionesRoutes",
      "adminRoutes",
      "platformRoutes",
      "institutionRoutes",
    ]) {
      assert.match(
        sharedApp,
        new RegExp(`app\\.use\\(['"]\\/api['"], ${route}\\)`),
      );
    }
  });
});

describe("arquitectura FSD: shared no depende de capas superiores", () => {
  const upperLayers = ["features", "widgets", "pages", "app"];
  const importRe = /(?:from\s+|import\s*\()\s*["']([^"']+)["']/g;

  async function walk(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) files.push(...(await walk(full)));
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
    }
    return files;
  }

  it("ningún archivo de src/shared importa features/widgets/pages/app", async () => {
    const { readFile } = await import("node:fs/promises");
    const files = await walk(join(srcDir, "shared"));
    const violations: string[] = [];

    for (const file of files) {
      const source = await readFile(file, "utf8");
      for (const match of source.matchAll(importRe)) {
        const specifier = match[1];
        const targetsUpperLayer = upperLayers.some(
          (layer) =>
            specifier.includes(`/${layer}/`) ||
            specifier.startsWith(`@/${layer}/`) ||
            specifier.startsWith(`../${layer}/`) ||
            specifier.startsWith(`../../${layer}/`),
        );
        if (targetsUpperLayer) {
          violations.push(
            `${file.replace(srcDir, "src").replace(/\\/g, "/")} -> ${specifier}`,
          );
        }
      }
    }

    assert.deepEqual(violations, []);
  });
});

describe("servidor: un único punto de creación del cliente Supabase", () => {
  async function walk(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) files.push(...(await walk(full)));
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
    }
    return files;
  }

  it("solo server/lib/supabaseAdmin.ts llama a createClient", async () => {
    const { readFile } = await import("node:fs/promises");
    const { basename, normalize } = await import("node:path");
    const serverDir = join(srcDir, "..", "server");
    const files = await walk(serverDir);
    const violations: string[] = [];

    for (const file of files) {
      if (/\.test\.tsx?$/.test(file)) continue;
      if (
        normalize(file) ===
        normalize(join(serverDir, "lib", "supabaseAdmin.ts"))
      ) {
        continue;
      }
      const source = await readFile(file, "utf8");
      if (/\bcreateClient\s*\(/.test(source)) {
        violations.push(
          `${basename(file)}: usa createClient directamente en vez de getSupabaseAdminClient`,
        );
      }
    }

    assert.deepEqual(violations, []);
  });
});
