import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";

const sizes = [[360,800],[390,844],[412,915],[768,1024],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080]];
const stage = process.env.UI_V2_STAGE ?? "after";

test("resumen real: capturas responsive y navegación por teclado, sin red", async ({ page }) => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React from 'react';
        import {createRoot} from 'react-dom/client';
        import DashboardExecutiveSummary from './src/features/dashboard/DashboardExecutiveSummary';
        import PageHeader from './src/shared/ui/PageHeader';
        import CommandPalette from './src/features/command-palette/CommandPalette';
        function App() {
          return <main className="p-4 sm:p-6 space-y-6">
            <PageHeader title="Panel ejecutivo" description="Establecimiento de prueba · datos sintéticos"/>
            <DashboardExecutiveSummary total={24} newThisMonth={3} closed={9} closureRate={38}
              active={15} investigatingCount={7} resolvingCount={4} annotationTotal={1251}
              negativeAnnotations={744} positiveAnnotations={332} otherAnnotations={175}
              overdueDeadlines={2} dueWithin48Hours={3} withoutDelay={10}
              onFaseSelect={()=>{document.getElementById('result').textContent='Expedientes abiertos';}}/>
            <p id="result" role="status"></p>
            <CommandPalette causas={[]} privacyMode={true} onNavigate={()=>{}} onSelectCausa={()=>{}}/>
          </main>;
        }
        createRoot(document.getElementById('root')).render(<App/>);
      `,
    },
    bundle: true, write: false, platform: "browser", format: "iife",
    define: { "process.env.NODE_ENV": '"test"' },
  });
  const css = readdirSync("dist/assets").filter(n => n.startsWith("index-") && n.endsWith(".css")).map(n => readFileSync(`dist/assets/${n}`, "utf8")).join("\n");
  await page.route("**/*", route => route.request().url() === "https://ui-v2.test/"
    ? route.fulfill({contentType:"text/html",body:`<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prueba UI</title><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text.replace(/<\/script/gi,"<\\/script")}</script></body></html>`})
    : route.abort());
  await page.goto("https://ui-v2.test/");
  mkdirSync(`artifacts/ui-v2/${stage}`, {recursive:true});
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await expect(page.getByRole("heading", {name:"Panel ejecutivo"})).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(overflow, `overflow ${width}`).toBe(false);
    await page.screenshot({path:`artifacts/ui-v2/${stage}/dashboard-${width}.png`,fullPage:true});
  }
  if (stage === "before") return;
  const results = await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa","wcag22aa"]).analyze();
  expect(results.violations).toEqual([]);
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
