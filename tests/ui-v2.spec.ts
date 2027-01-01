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
         import CausasTable from './src/features/causas/CausasTable';
         import CausaContextPanel from './src/features/timeline/CausaContextPanel';
         import {EstadoCausa} from './src/shared/lib/types';
         import PageHeader from './src/shared/ui/PageHeader';
         import CommandPalette from './src/features/command-palette/CommandPalette';
         function App() {
           const causa = {
             id: 'QA-2027-001',
             estudianteNombre: 'Estudiante Sintético',
             estudianteCurso: '7° Básico A',
             nnaProtectedName: 'E. S.',
             runEstudiante: '11.111.111-1',
             fechaApertura: '2027-01-01',
             estadoActual: EstadoCausa.EN_PROCESO_INDAGACION,
             tipoInfraccion: 'Grave',
             responsable: 'Responsable Sintético',
             comprometeAulaSegura: false,
             fechaUltimaActualizacion: '2027-01-01',
             observaciones: 'Dato sintético de prueba',
             bitacora: [],
             checklistDebidoProceso: [],
           };
           return <main className="p-4 sm:p-6 space-y-6">
             <PageHeader title="Panel ejecutivo" description="Establecimiento de prueba · datos sintéticos"/>
            <DashboardExecutiveSummary total={24} newThisMonth={3} closed={9} closureRate={38}
              active={15} investigatingCount={7} resolvingCount={4} annotationTotal={1251}
              negativeAnnotations={744} positiveAnnotations={332} otherAnnotations={175}
              annotationPeriod="Últimos 6 meses observados · ciclo escolar 2027"
              overdueDeadlines={2} dueWithin48Hours={3} withoutDelay={10}
               onFaseSelect={()=>{document.getElementById('result').textContent='Expedientes abiertos';}}
               onClosedSelect={()=>{document.getElementById('result').textContent='Expedientes cerrados';}}/>
             <section aria-label="Listado sintético de expedientes">
               <CausasTable causas={[causa]} privacyMode={true} onSelectCausa={()=>{}}/>
             </section>
             <CausaContextPanel
               causa={causa}
               privacyMode={true}
               summary={{
                 currentPhase: 'Investigación',
                 nextChecklistItem: {label: 'Registrar actuación', phase: 'Investigación'},
                 completedHitos: 2,
                 totalHitos: 5,
                 documentsCount: 1,
                 historyCount: 3,
               }}
             />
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
    await expect(
      page.getByText("Responsable protegido", { exact: true }),
    ).toHaveCount(3);
    await expect(
      page.getByText("Última actualización", { exact: true }),
    ).toHaveCount(3);
    await expect(page.getByText("Responsable Sintético")).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(overflow, `overflow ${width}`).toBe(false);
    const accessibility = await new AxeBuilder({page})
      .withTags(["wcag2a","wcag2aa","wcag21aa","wcag22aa"])
      .analyze();
    expect(accessibility.violations, `axe ${width}x${height}`).toEqual([]);
    await page.screenshot({path:`artifacts/ui-v2/${stage}/dashboard-${width}.png`,fullPage:true});
  }
  if (stage === "before") return;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("heading", { name: "Panel ejecutivo" })).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("Cerrar sesión se distingue en sidebar expandido y colapsado", async ({
  page,
}) => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React, {useState} from 'react';
        import {createRoot} from 'react-dom/client';
        import {SidebarUserMenu} from './src/widgets/sidebar/SidebarUserMenu';
        function App() {
          const [collapsed, setCollapsed] = useState(false);
          const [privacy, setPrivacy] = useState(false);
          return <main className="flex min-h-screen bg-surface">
            <aside className={collapsed ? "flex w-[72px] flex-col border-r border-navy-800 bg-navy-900 text-white" : "flex w-[248px] flex-col border-r border-navy-800 bg-navy-900 text-white"}>
              <header className="border-b border-white/10 bg-navy-900 p-4 text-white">{collapsed ? "Logo" : "Logo · Gestión Integral · Establecimiento"}</header>
              <SidebarUserMenu
                user={{email:'equipo-prueba@example.test',user_metadata:{full_name:'Equipo Ejemplo'}}}
                profileName="Equipo Ejemplo"
                profileRole="Inspector"
                isCollapsed={collapsed}
                privacyMode={privacy}
                canAccessAdmin
                onTogglePrivacyMode={()=>setPrivacy(value=>!value)}
                onLogout={()=>{document.getElementById('logout-state').textContent='Sesión finalizada';}}
                onViewChange={()=>{}}
              />
              <nav className="flex-1 border-t border-white/10 bg-navy-900 px-2 py-3">
                {!collapsed && <p className="px-3 text-[13px] font-semibold text-slate-400 uppercase tracking-wider">Trabajo</p>}
              </nav>
            </aside>
            <button id="toggle-sidebar" type="button" className="m-4 min-h-11 rounded-lg border border-neutral-200 bg-white px-3" onClick={()=>setCollapsed(value=>!value)}>
              Alternar sidebar
            </button>
            <p id="logout-state" role="status" className="sr-only"></p>
          </main>;
        }
        createRoot(document.getElementById('root')).render(<App/>);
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
    route.request().url() === "https://sidebar-logout.test/"
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prueba de cierre de sesión</title><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        })
      : route.abort(),
  );
  await page.setViewportSize({ width: 768, height: 720 });
  await page.goto("https://sidebar-logout.test/");
  const account = page.getByRole("button", { name: "Cuenta de Equipo Ejemplo" });
  await expect(page.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(0);
  const accountBox = await account.boundingBox();
  const workLabelBox = await page.getByText("Trabajo", { exact: true }).boundingBox();
  expect(accountBox).not.toBeNull();
  expect(workLabelBox).not.toBeNull();
  expect(accountBox!.y).toBeLessThan(workLabelBox!.y);
  await account.click();
  const logout = page.getByRole("button", { name: "Cerrar sesión" });
  await expect(logout).toBeVisible();
  await expect(page.getByRole("button", { name: "Configuración" })).toBeVisible();
  await logout.click();
  await expect(page.getByRole("status")).toHaveText("Sesión finalizada");
  await account.click();
  await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze()
    .then((result) => expect(result.violations).toEqual([]));
  await page.screenshot({
    path: "artifacts/ui-v2/after/sidebar-logout-expanded.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.screenshot({
    path: "artifacts/ui-v2/after/sidebar-profile-1366x768.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.screenshot({
    path: "artifacts/ui-v2/after/sidebar-profile-1920x1080.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 768, height: 720 });

  await page.getByRole("button", { name: "Alternar sidebar" }).click();
  const collapsedAccount = page.getByRole("button", {
    name: "Cuenta de Equipo Ejemplo",
  });
  await expect(collapsedAccount).toBeVisible();
  await collapsedAccount.click();
  await expect(logout).toBeVisible();
  const popupBox = await page.getByText("Modo privacidad").boundingBox();
  const sidebarBox = await page.locator("aside").boundingBox();
  expect(popupBox).not.toBeNull();
  expect(sidebarBox).not.toBeNull();
  expect(popupBox!.x).toBeGreaterThanOrEqual(
    sidebarBox!.x + sidebarBox!.width - 4,
  );
  await page.screenshot({
    path: "artifacts/ui-v2/after/sidebar-logout-collapsed.png",
    fullPage: true,
  });
});

test("perfil compacto en móvil abre su menú sin filtrar identidad privada", async ({
  page,
}) => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React, {useState} from 'react';
        import {createRoot} from 'react-dom/client';
        import {SidebarUserMenu} from './src/widgets/sidebar/SidebarUserMenu';
        function App() {
          const [privacy, setPrivacy] = useState(false);
          return <main className="min-h-screen bg-neutral-100">
            <header className="flex h-[60px] items-center justify-end border-b border-neutral-200 bg-white px-4">
              <SidebarUserMenu
                user={{email:'persona.con.correo.muy.extenso@example.test',user_metadata:{full_name:'Nombre Extenso De Prueba'}}}
                profileName="Nombre Extenso De Prueba"
                profileRole="Inspector General"
                isCollapsed={false}
                mobileHeader
                privacyMode={privacy}
                canAccessAdmin
                onTogglePrivacyMode={()=>setPrivacy(value=>!value)}
              />
            </header>
          </main>;
        }
        createRoot(document.getElementById('root')).render(<App/>);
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
    route.request().url() === "https://mobile-account.test/"
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Perfil móvil</title><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        })
      : route.abort(),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("https://mobile-account.test/");
  const trigger = page.getByRole("button", {
    name: "Cuenta de Nombre Extenso De Prueba",
  });
  await expect(trigger).toBeVisible();
  await trigger.click();
  await expect(page.getByText("persona.con.correo.muy.extenso@example.test")).toBeVisible();
  await page.screenshot({
    path: "artifacts/ui-v2/after/mobile-account-menu.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: /Modo privacidad/ }).click();
  const protectedTrigger = page.getByRole("button", {
    name: "Identidad protegida",
  });
  await expect(protectedTrigger).toBeVisible();
  await protectedTrigger.click();
  await expect(page.getByText("Nombre Extenso De Prueba")).toHaveCount(0);
  await expect(
    page.getByText("persona.con.correo.muy.extenso@example.test"),
  ).toHaveCount(0);
  await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze()
    .then((result) => expect(result.violations).toEqual([]));
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(0);
});

test("componentes compartidos mantienen jerarquía, accesibilidad y reflow", async ({
  page,
}) => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React, {useState} from 'react';
        import {createRoot} from 'react-dom/client';
        import PageHeader from './src/shared/ui/PageHeader';
        import Button from './src/shared/ui/Button';
        import Input from './src/shared/ui/Input';
        import Select from './src/shared/ui/Select';
        import FilterBar from './src/shared/ui/FilterBar';
        function App() {
          const [search, setSearch] = useState('');
          const [course, setCourse] = useState('all');
          return <main className="min-h-dvh space-y-5 bg-surface p-4 sm:p-6">
            <PageHeader eyebrow="Matrícula" title="Estudiantes"
              description="Revisión de actividad y antecedentes por curso."
              action={<Button>Exportar resumen</Button>} />
            <section className="card space-y-4 p-4 sm:p-5">
              <FilterBar searchValue={search} onSearchChange={setSearch}
                placeholder="Buscar por nombre o curso" labelBusqueda="Buscar estudiantes"
                activeFilters={course !== 'all' ? [{key:'curso',label:'7° Básico',onRemove:()=>setCourse('all')}] : []}
                onClearAll={()=>{setSearch('');setCourse('all')}} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm font-medium text-neutral-700">
                  Curso
                  <Select value={course} onChange={event=>setCourse(event.target.value)} aria-label="Curso">
                    <option value="all">Todos los cursos</option>
                    <option value="7b">7° Básico</option>
                  </Select>
                </label>
                <label className="space-y-1 text-sm font-medium text-neutral-700">
                  Nota de revisión
                  <Input aria-label="Nota de revisión" placeholder="Agregar una nota" />
                </label>
              </div>
            </section>
            <section className="card overflow-hidden">
              <div className="border-b border-border-default bg-surface-secondary px-4 py-3">
                <h2 className="font-semibold text-neutral-900">Actividad reciente</h2>
              </div>
              <div className="p-4 text-sm text-neutral-700">Sin datos personales en esta vista sintética.</div>
            </section>
          </main>;
        }
        createRoot(document.getElementById('root')).render(<App/>);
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
    route.request().url() === "https://ui-components.test/"
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Componentes V3</title><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        })
      : route.abort(),
  );
  await page.goto("https://ui-components.test/");
  mkdirSync(`artifacts/ui-v2/${stage}`, { recursive: true });
  for (const size of [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await expect(
      page.getByRole("heading", { name: "Estudiantes", level: 1 }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      `overflow ${size.width}`,
    ).toBe(false);
    const accessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(accessibility.violations, `axe ${size.width}`).toEqual([]);
    if (size.width === 390 || size.width === 1440) {
      await page.screenshot({
        path: `artifacts/ui-v2/${stage}/shared-components-${size.width}.png`,
        fullPage: true,
      });
    }
  }
});

test("sidebar usa drawer en tablet y conserva contraste en escritorio", async ({
  page,
}) => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React from 'react';
        import {createRoot} from 'react-dom/client';
        import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
        import Sidebar from './src/widgets/sidebar/Sidebar';
        import PageTitle from './src/widgets/header/PageTitle';
        const client = new QueryClient();
        client.setQueryData(['institution-settings', null, 'sidebar'], {
          official_name: 'Colegio de Prueba con un Nombre Institucional Extenso',
          logo_url: null,
        });
        function App() {
          return <QueryClientProvider client={client}>
            <div className="flex min-h-dvh bg-surface">
              <Sidebar currentView="dashboard" onViewChange={()=>{}} isCollapsed={false}
                onToggleCollapse={()=>{}} activeCount={0} aulaSeguraCount={0} user={null}
                privacyMode={false} onTogglePrivacyMode={()=>{}} canAccessAdmin={false}
                canAccessReports={false} canAccessPlatform={false} />
              <div className="min-w-0 flex-1">
                <header className="flex h-16 items-center border-b border-border-default bg-white px-4">
                  <PageTitle currentView="dashboard" />
                </header>
                <main className="p-6"><h1>Contenido de trabajo</h1></main>
              </div>
            </div>
          </QueryClientProvider>;
        }
        createRoot(document.getElementById('root')).render(<App/>);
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
    route.request().url() === "https://sidebar-responsive.test/"
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sidebar adaptable</title><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        })
      : route.abort(),
  );
  await page.goto("https://sidebar-responsive.test/");
  const sidebar = page.locator(
    'aside[aria-label="Barra de navegación principal"]',
  );
  const menuTrigger = page.getByRole("button", { name: "Abrir menú" });
  for (const width of [390, 1024, 1279, 1280, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    const desktopSidebar = width >= 1280;
    await expect(sidebar).toHaveCSS("display", desktopSidebar ? "flex" : "none");
    if (desktopSidebar) {
      await expect(menuTrigger).toBeHidden();
      await expect(sidebar.getByRole("heading", { name: "Gestión Integral" }))
        .toHaveCSS("color", "rgb(255, 255, 255)");
      await expect(sidebar.getByText(
        "Colegio de Prueba con un Nombre Institucional Extenso",
        { exact: true },
      )).toBeVisible();
      if (width === 1280) {
        await page.screenshot({
          path: `artifacts/ui-v2/${stage}/sidebar-responsive-1280.png`,
          fullPage: true,
        });
      }
    } else {
      await expect(menuTrigger).toBeVisible();
      if (width === 1024) {
        await menuTrigger.click();
        await expect(
          page.getByRole("dialog", { name: "Menú móvil" }),
        ).toBeVisible();
        await page.screenshot({
          path: `artifacts/ui-v2/${stage}/sidebar-tablet-drawer-1024.png`,
          fullPage: true,
        });
        await page.keyboard.press("Escape");
      }
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      `overflow ${width}`,
    ).toBe(false);
  }
  await page.setViewportSize({ width: 1024, height: 850 });
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});
