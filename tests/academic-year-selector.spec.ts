import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";

async function mountSelectorFixture(page: Page) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React from "react";
        import {createRoot} from "react-dom/client";
        import AcademicYearSelector from "./src/widgets/header/AcademicYearSelector";
        createRoot(document.getElementById("root")!).render(
          <main className="flex min-h-16 items-center gap-3 p-2">
            <AcademicYearSelector tenantId="tenant-a" />
            <AcademicYearSelector tenantId="tenant-a" />
            <AcademicYearSelector tenantId="tenant-b" />
          </main>
        );
      `,
    },
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    define: { "process.env.NODE_ENV": '"test"' },
  });
  const css = readdirSync("dist/assets")
    .filter((name) => name.startsWith("index-") && name.endsWith(".css"))
    .map((name) => readFileSync(`dist/assets/${name}`, "utf8"))
    .join("\n");
  await page.route("**/*", (route) =>
    route.request().url() === "https://academic-year.test/"
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="es"><head><title>Selector de año académico</title><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        })
      : route.abort(),
  );
  await page.goto("https://academic-year.test/");
}

test("academic-year selection synchronizes within a tenant, not across tenants", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mountSelectorFixture(page);

  const selectors = page.getByRole("combobox", { name: "Año académico" });
  await expect(selectors).toHaveCount(3);
  const defaultYear = await selectors.nth(2).inputValue();
  const selectedYear = String(Number(defaultYear) - 1);
  await selectors.nth(0).selectOption(selectedYear);

  await expect(selectors.nth(0)).toHaveValue(selectedYear);
  await expect(selectors.nth(1)).toHaveValue(selectedYear);
  await expect(selectors.nth(2)).toHaveValue(defaultYear);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});
