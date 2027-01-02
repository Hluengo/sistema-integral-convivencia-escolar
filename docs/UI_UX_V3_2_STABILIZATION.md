# Estabilización UI/UX V3.2

## Alcance y restricciones

Este cambio estabiliza Drawer, alineación de KPI, legibilidad del perfil y
filtros de Anotaciones. La revisión temporal evita atribuir matrícula o cursos
históricos donde el esquema conserva solo relaciones actuales. No se aplicaron
migraciones remotas ni se realizaron operaciones de push, merge o deploy.

## Cambios implementados

- **Drawer:** el panel permanece dentro del viewport en tamaños estrechos,
  admite scroll interno y áreas seguras, y conserva Escape, foco, modalidad y
  movimiento reducido mediante el primitive Dialog existente.
- **KPI:** las filas de valor usan una estructura compartida para alinear
  cifras sin truncarlas.
- **Perfil/privacidad:** los rótulos se muestran completos en vez de quedar
  elididos.
- **Filtros de Anotaciones:** búsqueda, filtro disciplinario y filtros de curso
  y estado de carta se controlan desde un solo Drawer; los filtros activos se
  resumen en una sola fila de chips y se pueden restablecer, cancelar o limpiar.
  La búsqueda visible y su chip comparten el mismo estado.
- **Periodo académico:** selector global por tenant en el encabezado,
  predeterminado al ciclo marzo–diciembre en horario de Chile. El año se
  incluye en las claves de consulta del Dashboard, Anotaciones e Informes y se
  pasa a RPCs parametrizadas. Los expedientes/plazos permanecen actuales; la
  lista anuncia que curso y nómina son los vigentes. La auditoría y el límite
  histórico están en `docs/architecture/academic-year.md`.

## Verificación ejecutada

- `npm run lint` — correcto (ESLint y TypeScript).
- `npm run build:web` — correcto con el selector de año y RPC nuevas.
- `npx playwright test tests/annotation-filter-regression.spec.ts --reporter=line`
  — correcto.
- `npm test` — correcto: 1.138 pruebas, 233 suites, sin fallos.
- `npx playwright test tests/drawer-responsive.spec.ts tests/v3.2-visual-regressions.spec.ts tests/annotation-filter-regression.spec.ts --reporter=line`
  — correcto: 4 pruebas, sin fallos.
- `npx playwright test tests/academic-year-selector.spec.ts --reporter=line`
  — correcto: selección compartida dentro del tenant y aislada entre tenants,
  sin desbordamiento a 320 px.
- `npx playwright test tests/accessibility.spec.ts --workers=1 --retries=0`
  contra Supabase local — 10 pruebas pasaron; 1 flujo de generación se omitió
  porque ningún estudiante demo tenía una carta disponible para generar.
- `supabase db lint --local` — terminó con una advertencia preexistente sobre
  `v_course_id` sin lectura en `confirm_disciplinary_process_atomic`.
- `supabase/tests/pgtap/academic_year_scoped_rpcs.sql` — 24 aserciones pasaron
  contra la base local y la transacción terminó con rollback.
- Playwright ejecutó `npm run build && npm run start` para el servidor E2E; el
  build web también terminó correctamente.
- `git diff --check` — correcto para la fase de filtros.
- `http://localhost:3000` respondió HTTP 200. Un intento adicional de iniciar
  `npm run dev` encontró los puertos 3000 y 3002 ocupados; no se detuvo ni
  reemplazó el proceso existente.
- `npm run test:a11y` con el URL predeterminado falló porque intentó usar
  `localhost:3001`. Repetido contra `localhost:3000`, las vistas públicas
  evaluadas pasaron; los flujos autenticados se omitieron solo ante ausencia
  confirmada de sesión o datos. Esto no equivale a aprobar la accesibilidad de
  las vistas autenticadas.

La accesibilidad autenticada se evaluó localmente; el único flujo omitido
requiere datos de cartas generables. La base local de desarrollo `postgres`
sigue sin `public.gmail_imports`, así que no se reintentó allí la cadena
histórica ni se alteraron sus datos. Para aislar ese prerrequisito se usó la
copia local vacía `runbook_audit_20261022_v3`, que ya contiene el fixture
compartido; las migraciones `20270101140000` y `20270101150000` se aplicaron en
una transacción y quedaron registradas en el ledger de esa copia. Las 24
comprobaciones pgTAP se repitieron allí y pasaron. No se modificó ninguna base
remota.

## Historial local

- `08cdab91` — prueba de regresión para Drawer móvil.
- `6f1b9b34` — Drawer accesible y contenido dentro del viewport.
- `764f0300` — pruebas de alineación KPI y texto de privacidad.
- `a152ff80` — correcciones visuales de KPI y perfil.
- `ea23f691` — filtros de Anotaciones consolidados y probados.

Los commits son locales; no se publicaron.
