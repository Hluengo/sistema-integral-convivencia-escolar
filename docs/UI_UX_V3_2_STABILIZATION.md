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
- **Periodo académico:** la auditoría está documentada en
  `docs/architecture/academic-year.md`. No se presenta aún un selector global:
  la lista de Anotaciones y varios RPC fijan el año calendario actual en SQL,
  mientras que el gráfico anual ya usa el ciclo marzo–diciembre. Cambiar solo
  un gráfico produciría una vista con periodos mezclados.

## Verificación ejecutada

- `npm run lint` — correcto (ESLint y TypeScript).
- `npm run build:web` — correcto tras la fase de filtros.
- `npx playwright test tests/annotation-filter-regression.spec.ts --reporter=line`
  — correcto.
- `npm test` — correcto: 1.130 pruebas, 230 suites, sin fallos.
- `npx playwright test tests/drawer-responsive.spec.ts tests/v3.2-visual-regressions.spec.ts tests/annotation-filter-regression.spec.ts --reporter=line`
  — correcto: 4 pruebas, sin fallos.
- Playwright ejecutó `npm run build && npm run start` para el servidor E2E; el
  build web también terminó correctamente.
- `git diff --check` — correcto para la fase de filtros.
- `http://localhost:3000` respondió HTTP 200. Un intento adicional de iniciar
  `npm run dev` encontró los puertos 3000 y 3002 ocupados; no se detuvo ni
  reemplazó el proceso existente.
- `npm run test:a11y` con el URL predeterminado falló porque intentó usar
  `localhost:3001`. Repetido contra `localhost:3000`, pasaron 5 pruebas; 4
  fallaron antes de evaluar accesibilidad porque los flujos autenticados no
  encontraron controles/cuentas de prueba esperados y 2 se omitieron. Esto
  queda como bloqueo de fixture/entorno, no como aprobación de toda la suite.

La suite integral de accesibilidad no queda aprobada; requiere resolver los
fixtures/flujo de autenticación E2E antes de interpretar esos cuatro casos.

## Historial local

- `08cdab91` — prueba de regresión para Drawer móvil.
- `6f1b9b34` — Drawer accesible y contenido dentro del viewport.
- `764f0300` — pruebas de alineación KPI y texto de privacidad.
- `a152ff80` — correcciones visuales de KPI y perfil.
- `ea23f691` — filtros de Anotaciones consolidados y probados.

Los commits son locales; no se publicaron.
