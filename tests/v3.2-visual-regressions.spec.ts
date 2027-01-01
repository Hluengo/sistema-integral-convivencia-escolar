import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";

async function mountFixture(page: Page) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React from "react";
        import {createRoot} from "react-dom/client";
        import DashboardExecutiveSummary from "./src/features/dashboard/DashboardExecutiveSummary";
        import {SidebarUserMenu} from "./src/widgets/sidebar/SidebarUserMenu";
        import {useState} from "react";
        function App() {
          const [privacy, setPrivacy] = useState(true);
          return <main className="min-h-screen bg-surface p-6">
            <aside className="w-[248px] bg-navy-900">
              <SidebarUserMenu
                user={{id:"synthetic-user",email:"equipo@example.test",user_metadata:{full_name:"Nombre Sintético Extenso"}}}
                profileName="Nombre Sintético Extenso"
                profileRole="Inspector General"
                isCollapsed={false}
                privacyMode={privacy}
                canAccessAdmin={false}
                onTogglePrivacyMode={()=>setPrivacy(value=>!value)}
              />
            </aside>
            <DashboardExecutiveSummary
              total={24} newThisMonth={3} closed={9} closureRate={38}
              active={15} investigatingCount={7} resolvingCount={4}
              annotationTotal={1251} negativeAnnotations={744}
              positiveAnnotations={332} otherAnnotations={175}
              annotationPeriod="Periodo de observación suficientemente largo para envolver en varias líneas"
              overdueDeadlines={2} dueWithin48Hours={3} withoutDelay={10}
              onFaseSelect={()=>{}} onClosedSelect={()=>{}}
            />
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
    route.request().url() === "https://v32-visual.test/"
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        })
      : route.abort(),
  );
  await page.goto("https://v32-visual.test/");
}

test("KPI values align across the executive summary at desktop width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await mountFixture(page);
  const valuePositions = await page
    .getByRole("region", { name: "Resumen ejecutivo" })
    .locator(":scope > *")
    .evaluateAll((cards) =>
      cards.map(
        (card) =>
          card.children[1]?.firstElementChild?.getBoundingClientRect().top,
      ),
    );

  expect(valuePositions).toHaveLength(5);
  expect(
    Math.max(...(valuePositions as number[])) -
      Math.min(...(valuePositions as number[])),
  ).toBeLessThanOrEqual(2);
});

test("privacy identity is readable without text ellipsis in the Sidebar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mountFixture(page);
  const identity = page.getByText("Identidad protegida", { exact: true });

  await expect(identity).toBeVisible();
  const textStyle = await identity.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      whiteSpace: style.whiteSpace,
      textOverflow: style.textOverflow,
      overflow: style.overflow,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    };
  });
  expect(textStyle.whiteSpace).not.toBe("nowrap");
  expect(textStyle.textOverflow).not.toBe("ellipsis");
  expect(textStyle.scrollWidth).toBeLessThanOrEqual(textStyle.clientWidth);
});
