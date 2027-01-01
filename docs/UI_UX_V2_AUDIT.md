# Renovación SaaS UI/UX V2

## Alcance y diagnóstico inicial

Rama local `feat/saas-ui-ux-v2`, base `a5462052` (master integrado de PR #31).
Sin publicación automática ni push.
Los cambios preexistentes en API compilada, Vite, seed, documentación, memoria
y referencias permanecen fuera de esta entrega.

Stack: React, TypeScript, Vite, Tailwind, Zustand, TanStack Query, Radix Dialog,
Lucide, Express y Supabase. npm con package-lock; Node test runner y Playwright
(incluye configuración offline y axe). No se encontraron archivos AGENTS.md.
Gortex no está indexado para este directorio; inspección directa del código.

### Arquitectura y pantallas

- `src/app/App.tsx`: composición, aislamiento de sesión/tenant, lazy loading,
  permisos y navegación mediante hooks. No se reemplaza el shell.
- `src/widgets/sidebar`, `src/widgets/header`: navegación agrupada existente,
  logo institucional consultado por tenant, notificaciones y privacidad.
- `src/shared/ui`, `src/shared/Skeleton.tsx`: componentes base (Button, Input,
  Select, Textarea, Dialog, MetricCard, SummaryCard, PageHeader, ViewLoader,
  Toast, FormField, HistoryEntryForm, DetailModal, etc.) y esqueletos.
- `src/features/dashboard`: resumen ejecutivo, fase/distribución, tendencias,
  gravedad, medidas, cola de acciones, métricas de anotaciones.
- `src/features/causas/MainContent/CausasView.tsx`, `ClosedCases.tsx`,
  `CausasTable.tsx`: búsqueda, filtros, archivos históricos y tarjetas móviles.
- `src/app/hooks/useCausaWorkspace.ts`: consultas paginadas y detalle por ID,
  caché por tenant y persistencia con protección de cambios pendientes.
- `src/features/timeline/{ResumenTab,RutaYoloView,RutaYoloPhaseRail}.tsx`:
  ruta, respaldo, registro y preview existentes. `useBreaches.ts` contiene
  alertas jurídicas que no se recalculan por el diseño.
- `src/shared/lib/{actuacionEvidence,domain/milestoneEvidence}.ts`: compatibilidad
  de resultados y semántica documental existentes; se preserva su autoridad.
- `ExpedienteHistoryPanel.tsx`: cronología con metadatos, rectificaciones y
  documentos.
- Anotaciones y estudiantes: tablas, búsquedas, exportaciones y formularios
  existentes.
- Paleta de comandos (Ctrl/Cmd+K) ya existe con teclado y casos cargados.

### Problemas identificados (diagnóstico inicial)

1. Sidebar: preferencia de colapso no persistida; perfil no separado al fondo;
   ancho no acorde al encargo (232 px / 68 px).
2. Header: altura sobredimensionada (68 px); sin buscador global visible;
   modo privacidad con altura no optimizada.
3. Tokens: paleta con colores dispersos y tamaños 8-11 px; radios/sombras
   inconsistentes.
4. Indicadores: la tarjeta de anotaciones usaba el total de registros como
   "estudiantes en seguimiento" y omitía la categoría "otras" (ej. 1.251 −
   744 − 332 = 175).
5. Tabla de expedientes: faltaban columnas Responsable y Última actuación.

### Decisiones de diseño

- Paleta unificada: navy institucional (#172554 primary-900), slate neutro,
  semántica success/warning/danger/info. Tokens antiguos conservados para no
  romper componentes existentes.
- Componentes nuevos: StatCard, StatusBadge, EvidenceBadge, DeadlineBadge,
  SearchInput, FilterBar, Drawer. Se reutilizan DetailModalTabs, Dialog, Toast,
  ConfirmDialog, MetricCard→StatCard, PageHeader, Skeleton, EmptyState.
- Sin nuevas dependencias; sin migrar la base de datos; sin alterar cálculos
  de plazos ni reglas jurídicas.
- Modo privacidad preservado como protección visual complementaria.

## Ejecución completada (commits locales por fase)

FASE 1 – Auditoría y diagnóstico: `docs/UI_UX_V2_AUDIT.md`, `PRODUCT.md`.
FASE 2 – Design system: `src/index.css` (tokens, sombras, radios, card),
  `src/shared/ui/{StatCard,StatusBadge,EvidenceBadge,DeadlineBadge,SearchInput,FilterBar,Drawer}.tsx`.
FASE 3 – Shell/navegación/búsqueda:
  `src/widgets/sidebar/Sidebar.tsx` (232/68 px, localStorage, perfil fondo),
  `src/widgets/header/Header.tsx` (60 px, búsqueda global, privacidad compacta),
  `src/shared/lib/stores/uiStore.ts` (persistencia de colapso).
FASE 4 – Dashboard e indicadores:
  `src/features/dashboard/DashboardExecutiveSummary.tsx` (tarjetas compactas,
  desglose neg/pos/otras, tasa de cierre),
  `src/features/dashboard/DashboardStats.tsx` (pasa otherAnnotations),
  `src/features/dashboard/dashboardTrends.ts` (splitAnnotationTotals),
  `src/features/dashboard/dashboardIndicators.test.ts` (coherencia de indicadores).
FASE 5 – Listados expedientes:
  `src/features/causas/CausasTable.tsx` (columnas Responsable, Última actuación).
FASE 6 – Expediente individual:
  `src/features/timeline/CausaContextPanel.tsx` (nuevo: etapa, clasificación,
  responsable, próximo vencimiento, próxima acción, documentos con respaldo,
  acciones principales). Escritorio: panel fijo a la derecha (320px).
  Móvil: drawer desplegable con botón flotante.
  `src/features/timeline/InteractiveTimeline.tsx` (integra el panel lateral,
  resumen operativo, estado de plazo en encabezado).
FASE 7 – Anotaciones y estudiantes:
  `src/features/students/StudentsPanel.tsx` (FilterBar: buscador visible,
  filtros activos removibles, contador de resultados, curso como filtro).
  `src/features/anotaciones/AnotacionesView.tsx` (FilterBar: buscador
  principal, filtro activo removible, contador de estudiantes cargados).
FASE 8 – Verificación responsive y accesibilidad:
  `tests/ui-v2.spec.ts`, `tests/ui-v2.config.ts` (9 viewports, axe WCAG,
  navegación por teclado, capturas before/after en artifacts/ui-v2/).

## Resultado de pruebas

- `npm run lint` (eslint + tsc): pasa.
- `npm run build:web`: pasa.
- `npm test`: 1117 pruebas, 0 fallos.
- `tests/ui-v2.spec.ts` (antes y después): pasa, sin overflow, sin
  violaciones axe WCAG 2.2 AA, teclado Ctrl+K/Escape funcionando.

## Limitaciones encontradas

- "Actuaciones pendientes de respaldo" como tarjeta de dashboard requiere una
  consulta de evidencia sin respaldo que no está en el alcance actual; se dejó
  para una fase posterior.
- "Estado documental" como columna de la tabla de expedientes requiere el
  estado de respaldo por actuación; no se añadió para evitar consultas nuevas.
- Ordenamiento visible de la tabla activa y preferencias de densidad no se
  implementaron en esta entrega.
- Las pestañas del expediente individual se mantienen en la arquitectura real
  (Resumen, Ruta/Due proceso, Bitácora/Actuaciones) con el panel lateral
  contextual cubriendo próximas acciones, plazos y documentos; no se crearon
  módulos nuevos que no existan.
- FASE 9 (revisión crítica final de accesibilidad y privacidad en vistas
  nuevas) ejecutada parcialmente mediante pruebas axe; se recomienda revisión
  manual de pantallas completas con datos sintéticos.

## Trabajo pendiente

- Capturas comparativas protegidas finales revisadas manualmente.
- Cierre del `docs/UI_UX_V2_AUDIT.md` con evidencia visual anotada.

Estado: fases 1-7 y 8 ejecutadas; sin push, merge ni despliegue.
