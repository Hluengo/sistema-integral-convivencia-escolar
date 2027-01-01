# V3 Premium Institutional SaaS — entrega visual

## Alcance de esta entrega

La entrega cubre el sistema visual compartido, el shell de navegación, el inicio
de sesión, el panel ejecutivo, Expedientes activos y cerrados, Estudiantes,
Anotaciones, Asistente Legal, Informes, Administración, Plataforma y el detalle
del Expediente (resumen, ruta, historial y actuaciones). Se conservaron los contratos,
permisos y flujos funcionales.

No se modificaron autenticación, permisos, Supabase, RLS, base de datos,
expedientes ni reglas de debido proceso. No hubo despliegue.

## Diagnóstico visual inicial

- Sidebar y perfil usaban superficies blancas y colores neutros; no había una
  identidad marino consistente.
- El acceso era un diálogo de hasta 800 px sobre un overlay gris oscuro. En
  móvil el contenido era usable, aunque la fila de recordar correo/recuperar
  contraseña se estrechaba.
- El resumen KPI utilizaba subcajas y etiquetas pequeñas, y la cola de atención
  precedía a los indicadores.
- Se observó texto `#64748B` a 12 px sobre el nuevo fondo perla con contraste
  4.43:1. Se cambió el texto contextual afectado a `neutral-600`; el barrido
  Axe de los fixtures cubiertos queda sin violaciones.

## Decisiones de diseño

- Dirección: **Premium Institutional SaaS**. El shell marino diferencia
  navegación de trabajo; el área perla y las superficies blancas preservan
  legibilidad documental.
- La barra lateral pasa a `navy-900` (248 px expandida, 72 px colapsada a partir
  de 1280 px; en anchuras menores usa el drawer existente), con
  perfil bajo la identidad, estado activo marino, texto claro y acceso móvil.
- El Header queda en 64 px, blanco y con borde fino. El buscador existente
  mantiene su alcance de expedientes; `Ctrl K` / `⌘K` enfoca el campo.
- En tablets y ventanas intermedias, el sidebar persistente se reemplaza por el
  drawer accesible hasta 1279 px, reservando ancho para el trabajo. La identidad
  del establecimiento usa contraste claro sobre navy y admite nombres largos.
- El login conserva el flujo actual y el logo real. En escritorio usa dos
  columnas; en móvil, una. El fondo exterior ahora es perla y los controles
  del formulario conservan foco visible.
- El panel muestra saludo y fecha dinámica en `America/Santiago`. Usa nombre y
  rol reales del perfil y vuelve a “Panel ejecutivo” cuando faltan o la
  privacidad está activa. No se agregan cifras o acciones simuladas.
- Los KPI pierden cajas interiores redundantes; la cola de atención queda
  después del resumen y no filtra el nombre del responsable en modo privacidad.

## Paleta y tipografía

Se centralizaron tokens en `src/index.css`:

| Uso | Tokens / valores |
| --- | --- |
| Sidebar | `navy-950 #0B1327`, `navy-900 #101D38`, `navy-800 #142447`, `navy-700 #1E335C`, `navy-600 #294374` |
| Acción primaria | `brand-700 #2445B7`, `brand-600 #3157D5`, `brand-500 #4268E8` |
| Selección | `brand-100 #E0E7FF`, `brand-50 #EEF2FF` |
| Superficies | `surface #F5F7FA`, `surface-secondary #F8FAFC`, `surface-hover #F1F5F9` |
| Bordes | `border-default #E5E9F0`, `border-strong #CBD5E1` |
| Acento decorativo | `gold-500 #B69A58`, `gold-100 #F5EEDC` |

Se conserva Inter; no se añadieron dependencias tipográficas. Las superficies
actualizadas elevan labels operativos a 13 px, mantienen cuerpo en 14–15 px y
usan números tabulares en KPI.

## Componentes tocados

- `src/index.css`: tokens V3 y animaciones visibles por defecto.
- `src/widgets/sidebar/Sidebar.tsx` y `SidebarUserMenu.tsx`: shell marino,
  identidad, estados y menú de cuenta.
- `src/widgets/header/Header.tsx`: altura, búsqueda, atajo y banner de
  privacidad.
- `src/pages/login/LoginPage.tsx` y `src/shared/ui/Dialog.tsx`: composición
  adaptable, foco y overlay configurable sin alterar los demás diálogos.
- `src/features/dashboard/DashboardStats.tsx`,
  `DashboardExecutiveSummary.tsx`, `DashboardActionQueue.tsx` y
  `src/shared/ui/StatCard.tsx`: bienvenida, jerarquía y KPI.
- `src/features/causas/CausasTable.tsx` y
  `src/features/timeline/CausaContextPanel.tsx`: refinamiento inicial de tabla
  y panel contextual.
- `src/shared/ui/PageHeader.tsx`, `Button.tsx`, `Input.tsx`, `Select.tsx` y
  `FilterBar.tsx`: jerarquía y densidad consistentes para todas las vistas.
- `src/features/students/StudentsPanel.tsx`: KPI de matrícula, filtros,
  agrupadores y encabezados de tabla.
- `src/features/causas/ClosedCases.tsx` y `MainContent/CausasView.tsx`: filtros,
  orden, estados y tarjetas de expedientes cerrados.
- `src/features/anotaciones/AnotacionesStudentTable.tsx`: superficie de filtros
  y señal de resultados.
- `src/features/reports/ReportsCenter.tsx`: control adaptable de alcance de
  informes.
- `src/features/timeline/ResumenTab.tsx` y `RegistrationForm.tsx`: jerarquía
  contextual y controles de actuación.
- `src/app/App.tsx` y `src/features/causas/MainContent.tsx`: fondo y ritmo del
  área de trabajo.
- `tests/ui-v2.spec.ts`: fixture del Sidebar coherente con la paleta V3.

## Capturas protegidas

Las capturas de login contienen únicamente placeholders y el logo institucional;
las vistas de expediente se ejecutaron con fixtures sintéticos y privacidad.

| Estado | Resolución | Captura |
| --- | --- | --- |
| Antes | 1366 × 768 | [login](assets/ui-v3/before-login-1366x768.png) |
| Antes | 390 × 844 | [login](assets/ui-v3/before-login-390x844.png) |
| Después | 360 × 800 | [login](assets/ui-v3/after-login-360x800.png) |
| Después | 390 × 844 | [login](assets/ui-v3/after-login-390x844.png) |
| Después | 412 × 915 | [login](assets/ui-v3/after-login-412x915.png) |
| Después | 768 × 1024 | [login/tablet](assets/ui-v3/after-login-768x1024.png) |
| Después | 1024 × 768 | [login](assets/ui-v3/after-login-1024x768.png) |
| Después | 1280 × 720 | [login](assets/ui-v3/after-login-1280x720.png) |
| Después | 1366 × 768 | [login](assets/ui-v3/after-login-1366x768.png) |
| Después | 1440 × 900 | [login](assets/ui-v3/after-login-1440x900.png) |
| Después | 1920 × 1080 | [login](assets/ui-v3/after-login-1920x1080.png) |

Las pruebas Playwright generan capturas sintéticas del dashboard y del perfil
móvil/Sidebar en `artifacts/ui-v2/after/`. No representan una sesión real ni
una validación visual de todos los módulos.

- [Dashboard/KPI/tabla/panel con datos protegidos sintéticos](assets/ui-v3/dashboard-components-synthetic-1366x768.png)
- [Perfil del Sidebar en contenedor sintético (menú abierto)](assets/ui-v3/sidebar-profile-synthetic-1366x768.png)
- [Menú de cuenta móvil sintético](assets/ui-v3/mobile-account-menu-synthetic-390x844.png)
- [Componentes compartidos y formulario sintético, móvil](assets/ui-v3/shared-components-synthetic-390x844.png)
- [Componentes compartidos y formulario sintético, escritorio](assets/ui-v3/shared-components-synthetic-1440x900.png)
- [Sidebar con tipografía de contraste y tenant sintético](assets/ui-v3/sidebar-responsive-synthetic-1280.png)

## Validación realizada

- `npm test`: **1122 pruebas**, sin fallos.
- `npm run lint`: ESLint y TypeScript sin errores.
- `npm run build:web`: build de Vite satisfactorio.
- `npx playwright test --config tests/ui-v2.config.ts`: **4 pruebas pasadas**.
  Incluye Axe en nueve tamaños entre 360 × 800 y 1920 × 1080, desbordamiento
  horizontal, menú expandido/colapsado, privacidad, movimiento reducido y
  componentes compartidos en 360, 390, 768 y 1440 px.
- Capturas de login revisadas en las nueve resoluciones de la tabla; las
  fixtures de componentes se revisaron aparte.

## Límites de validación

- El buscador sigue buscando expedientes; no se amplió a búsqueda global
  entre módulos porque eso cambiaría funcionalidad.
- Axe cubre fixtures seleccionados; no certifica WCAG 2.2 AA de toda la
  aplicación. La prueba sintética no sustituye validación manual asistida.
- El perfil del Sidebar, los componentes compartidos y el resumen del
  Expediente se revisaron con fixtures sintéticos. No se capturaron ni
  inspeccionaron sesiones autenticadas con datos reales.
- Los documentos A4 conservan deliberadamente su composición de impresión.
- No se midió rendimiento comparativo ni se ejecutó el E2E completo del
  producto.

La interfaz está disponible para revisión local en `http://localhost:3000`.
