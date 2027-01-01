import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";

async function mountAnnotationsFixture(page: Page) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React, {useState} from "react";
        import {createRoot} from "react-dom/client";
        import FilterBar from "./src/shared/ui/FilterBar";
        import AnotacionesStudentTable from "./src/features/anotaciones/AnotacionesStudentTable";
        const students = [{
          id:"synthetic-student", full_name:"Estudiante Sintético", course_id:"course-7a",
          teacher_id:"", status:"Activo", disciplinary_status:"Verde",
          annotations_count:1, positive_annotations_count:0,
          informative_annotations_count:0, rut:"", course_name:"7° Básico A"
        }];
        function App() {
          const [search, setSearch] = useState("");
          const [activeFilter, setActiveFilter] = useState("todos");
          return <main className="space-y-4 p-4">
            <FilterBar onSearchChange={setSearch} searchValue={search}
              labelBusqueda="Buscar estudiantes" placeholder="Buscar por nombre, RUN o curso…" />
            <AnotacionesStudentTable
              students={students} privacyMode={false} onSelectStudent={()=>{}}
              activeFilter={activeFilter} setActiveFilter={setActiveFilter}
              searchQuery={search} setSearchQuery={setSearch} isLoading={false}
              cartaStatuses={{}} periodLabel="Periodo sintético"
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
    route.request().url() === "https://annotation-filters.test/"
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        })
      : route.abort(),
  );
  await page.goto("https://annotation-filters.test/");
}

test("annotation filters have one source, one chip row, and one clear action", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mountAnnotationsFixture(page);

  const search = page.getByRole("searchbox", { name: "Buscar estudiantes" });
  await search.fill("Estudiante");
  await page.getByRole("button", { name: /Filtros/ }).click();
  const drawer = page.getByRole("dialog", { name: "Filtros de anotaciones" });
  await drawer
    .getByRole("radio", { name: "Con registro disciplinario" })
    .check();
  await drawer.getByLabel("Curso").selectOption("course-7a");
  await drawer.getByRole("button", { name: "Aplicar" }).click();

  const chips = page.getByLabel("Filtros aplicados");
  await expect(
    chips.getByText("Búsqueda: Estudiante", { exact: true }),
  ).toHaveCount(1);
  await expect(
    chips.getByText("Con registro disciplinario", { exact: true }),
  ).toHaveCount(1);
  await expect(chips.getByText("7° Básico A", { exact: true })).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Limpiar filtros" }),
  ).toHaveCount(1);
  await expect(
    page.getByText("Mostrando 1 de 1 estudiante", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: /Filtros/ }).click();
  await drawer.getByRole("radio", { name: "Todos" }).check();
  await drawer.getByLabel("Curso").selectOption("");
  await drawer
    .getByRole("radio", { name: "Con registro disciplinario" })
    .check();
  await drawer.getByLabel("Curso").selectOption("course-7a");
  await drawer.getByRole("button", { name: "Restablecer" }).click();
  await expect(drawer.getByRole("radio", { name: "Todos" })).toBeChecked();
  await expect(drawer.getByLabel("Curso")).toHaveValue("");
  await drawer
    .getByRole("radio", { name: "Con registro disciplinario" })
    .check();
  await drawer.getByLabel("Curso").selectOption("");
  await drawer.getByRole("button", { name: "Cancelar" }).click();
  await expect(
    chips.getByText("Con registro disciplinario", { exact: true }),
  ).toHaveCount(1);
  await expect(chips.getByText("7° Básico A", { exact: true })).toHaveCount(1);

  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.getByLabel("Filtros aplicados")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Limpiar filtros" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Filtros/ })).toHaveCount(1);
});
