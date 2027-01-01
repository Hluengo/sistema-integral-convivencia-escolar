import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";

const viewports = [
  [320, 568],
  [360, 800],
  [390, 844],
  [412, 915],
  [768, 1024],
  [1366, 768],
] as const;

test("Drawer stays inside the viewport and keeps its controls usable", async ({
  page,
}) => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React, {useState} from "react";
        import {createRoot} from "react-dom/client";
        import Drawer from "./src/shared/ui/Drawer";
        function App() {
          const [open, setOpen] = useState(false);
          const [applied, setApplied] = useState("sin aplicar");
          const [draft, setDraft] = useState("todos");
          const [placement, setPlacement] = useState("right");
          return <main className="min-h-screen p-4">
            <button type="button" onClick={() => {setPlacement("right"); setOpen(true);}}>Abrir filtros</button>
            <button type="button" onClick={() => {setPlacement("left"); setOpen(true);}}>Abrir filtros a la izquierda</button>
            <p role="status">{applied}</p>
            <Drawer open={open} onOpenChange={setOpen} title="Filtros de anotaciones" placement={placement} size="sm">
              <div className="space-y-5">
                <label className="block">Tipo de seguimiento
                  <select aria-label="Tipo de seguimiento" value={draft} onChange={e => setDraft(e.target.value)}>
                    <option value="todos">Todos</option><option value="registro">Con registro disciplinario</option>
                  </select>
                </label>
                {Array.from({length: 40}, (_, index) => <p className="min-h-8" key={index}>Contenido de filtro {index + 1}</p>)}
                <div className="flex gap-2 border-t pt-4">
                  <button type="button" onClick={() => setDraft("todos")}>Restablecer</button>
                  <button type="button" onClick={() => setOpen(false)}>Cancelar</button>
                  <button type="button" onClick={() => {setApplied(draft); setOpen(false);}}>Aplicar filtros</button>
                </div>
              </div>
            </Drawer>
          </main>;
        }
        createRoot(document.getElementById("root")!).render(<App />);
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
    route.request().url() === "https://drawer-regression.test/"
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        })
      : route.abort(),
  );

  await page.goto("https://drawer-regression.test/");
  const openRight = page.getByRole("button", {
    name: "Abrir filtros",
    exact: true,
  });
  const openLeft = page.getByRole("button", {
    name: "Abrir filtros a la izquierda",
  });
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await openRight.click();
    const drawer = page.getByRole("dialog", { name: "Filtros de anotaciones" });
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(350);

    const bounds = await drawer.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
    });
    expect(bounds.left, `left at ${width}x${height}`).toBeGreaterThanOrEqual(0);
    expect(bounds.right, `right at ${width}x${height}`).toBeLessThanOrEqual(
      width,
    );
    expect(bounds.top, `top at ${width}x${height}`).toBeGreaterThanOrEqual(0);
    expect(bounds.bottom, `bottom at ${width}x${height}`).toBeLessThanOrEqual(
      height,
    );
    await expect(
      drawer.getByRole("button", { name: "Cerrar panel" }),
    ).toBeVisible();
    await expect(drawer.getByLabel("Tipo de seguimiento")).toBeVisible();

    const content = drawer.locator(".overflow-y-auto");
    const canScroll = await content.evaluate(
      (element) => element.scrollHeight > element.clientHeight,
    );
    expect(canScroll, `internal scroll at ${width}x${height}`).toBe(true);
    await content.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(
      drawer.getByRole("button", { name: "Aplicar filtros" }),
    ).toBeVisible();
    await expect(
      drawer.getByRole("button", { name: "Cancelar" }),
    ).toBeVisible();
    await drawer.getByRole("button", { name: "Cancelar" }).click();
    await expect(drawer).toHaveCount(0);

    await openRight.click();
    await drawer.getByLabel("Tipo de seguimiento").selectOption("registro");
    await drawer.getByRole("button", { name: "Aplicar filtros" }).click();
    await expect(page.getByRole("status")).toHaveText("registro");

    await openRight.click();
    await drawer.getByLabel("Tipo de seguimiento").selectOption("todos");
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(openRight).toBeFocused();

    await openLeft.click();
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(350);
    const leftBounds = await drawer.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right };
    });
    expect(
      leftBounds.left,
      `left placement at ${width}x${height}`,
    ).toBeGreaterThanOrEqual(0);
    expect(
      leftBounds.right,
      `left placement at ${width}x${height}`,
    ).toBeLessThanOrEqual(width);
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await openRight.click();
  const reducedMotionDrawer = page.getByRole("dialog", {
    name: "Filtros de anotaciones",
  });
  await expect(reducedMotionDrawer).toBeVisible();
  const reducedDuration = await reducedMotionDrawer.evaluate((element) =>
    getComputedStyle(element)
      .transitionDuration.split(",")
      .map((duration) => Number.parseFloat(duration)),
  );
  expect(reducedDuration.every((duration) => duration <= 0.001)).toBe(true);
});
