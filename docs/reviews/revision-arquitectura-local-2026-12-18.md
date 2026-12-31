# Revisión local de arquitectura y estado Supabase — 2026-12-18

> **Alcance:** revisión **solo lectura** del repositorio local y del proyecto Supabase `mjhbcqwtjzgvqssfiore` (producción, `GestionConvivencia`).
> **Restricciones respetadas:** sin escrituras en Supabase, sin cambios de Auth, sin migraciones aplicadas, sin despliegues, sin rotación de secretos y sin ejecutar `test:multitenant` / `test:roles` contra producción.
> **Método:** inspección de código y configuración local, `npm run lint`, `npm run test:coverage`, `npm run build`, `npm run check:bundle`, `npm run security-audit`, consultas de catálogo con SQL de solo lectura y Supabase Advisors.

---

## 1. Resumen ejecutivo

| Área                                    | Estado                                                                           |
| --------------------------------------- | -------------------------------------------------------------------------------- |
| Gates locales                           | ✅ lint/typecheck, 1060 tests, cobertura 91.90% líneas, build, bundle y audit OK |
| Dependencias de producción              | ✅ `npm audit --omit=dev` → 0 vulnerabilidades                                   |
| Arquitectura frontend (FSD)             | ⚠️ buena separación general; 6 imports de `shared` hacia capas superiores        |
| Doble entrypoint servidor               | ⚠️ rutas canónicas compartidas, pero el bootstrap está duplicado                 |
| Backend service role                    | ⚠️ 6 sitios crean cliente admin por separado                                     |
| Supabase RLS                            | ✅ 49 tablas públicas, 0 sin RLS, 155 políticas, 1 tabla deny-all intencional    |
| Grants `anon` en tablas                 | 🔴 11 tablas con DML completo para `anon` (regresión de least privilege)         |
| RPC `SECURITY DEFINER` ejecutables anon | 🟠 5 funciones (con chequeo interno, pero sin necesidad de estar expuestas)      |
| Migraciones locales vs remotas          | 🔴 6 migraciones locales no están en el historial remoto; 3 timestamps divergen  |
| Storage                                 | ⚠️ buckets privados; `anotaciones` sin límite de tamaño/MIME                     |
| Documentación de arquitectura           | ⚠️ desactualizada y duplicada (dos juegos de documentos)                         |

**Conclusión:** el sistema está localmente sano y bien probado, pero hay **dos brechas concretas de gobernanza de base de datos**: privilegios `anon` que volvieron a aparecer en tablas nuevas y migraciones locales de endurecimiento que **existen en el repo pero no están aplicadas en producción**. No se encontró evidencia de acceso anónimo efectivo a datos (RLS activo en todas las tablas y condiciones por tenant), pero el least-privilege y la sincronía migración/BD están rotos y deben corregirse antes de cualquier despliegue.

---

## 2. Evidencia local verificada

```text
npm audit --omit=dev     → found 0 vulnerabilities
npm run lint             → OK (eslint + tsc --noEmit)
npm run test             → 1060 tests OK
npm run test:coverage    → OK, líneas 91.90% / ramas 82.35% / funciones 91.93%
npm run build            → OK (cliente + dist/server.cjs + api/index.js)
npm run check:bundle     → OK (inicial 772 KB / total 2.2 MB)
npm run format:check     → OK
```

- `.env.local` apunta solo a `mjhbcqwtjzgvqssfiore`; no hay `*_OLD` (la observación histórica A-2 ya no aplica localmente).
- `VITE_APP_MEMBERSHIPS_ENABLED=true` y `VITE_APP_MEMBERSHIPS_ENFORCED=true` en local; `E2E_USE_JWT_CLAIMS` no está definido.
- El árbol de trabajo contiene cambios previos del usuario (reportes/integral, hitos procesales, `jszip`). No se tocaron.

---

## 3. Arquitectura observada

```text
src/app        → composición, routing por estado/URL, lazy loading, role gates
src/features   → 12 dominios (causas, anotaciones, timeline, reports, admin, platform, …)
src/shared     → api/services (58), lib/domain, stores, ui, hooks
src/widgets    → header, sidebar
server/api     → routes Express (9 módulos) + services + middleware
server/middleware → auth, tenant, membership, role, superadmin, rate limit, body, errores
supabase/      → 96 migraciones locales (SQL)
```

Fortalezas:

- **Aislamiento de confianza:** el frontend usa el SDK de Supabase con publishable key (RLS/RBAC aplican); la service role vive solo en `server/` y se exige en arranque de producción (`ensureRuntimeConfig`).
- **Cadena de autorización del backend:** `requireAuth` (HMAC + ES256/JWKS + fallback API, `exp` obligatorio, fail-closed a 403 si no resuelve tenant) → `requireTenant` → `requireRole` / `requireMembership` (`convivencia`) / `requireSuperAdmin`, con rate limits en operaciones sensibles.
- **Pruebas y presupuesto:** suite amplia (frontend, handlers, middleware, integración de análisis PDF, entrypoints) y presupuesto de bundle bloqueante en CI.
- **Base de datos:** RLS en las 49 tablas públicas, todas las `SECURITY DEFINER` (46) tienen `search_path` fijado, buckets privados, auditoría append-only y pruebas de migración en la suite.

---

## 4. Hallazgos locales

### A-01 — Imports de `shared` hacia capas superiores (Medio)

```text
src/shared/api/services/causaDocuments.service.ts → ../../../features/causas/notificacionDocgen/{types,builders}
src/shared/lib/stores/uiStore.ts                  → ../../../widgets/sidebar/Sidebar
src/shared/lib/useAppContext.ts                   → ../../widgets/sidebar/Sidebar
src/shared/ui/viewLoaderPhrases.ts                → ../../widgets/sidebar/Sidebar
(+ el mismo import en causaDocuments.service.test.ts)
```

- Viola la dirección FSD (`shared` no debe depender de `features`/`widgets`).
- `src/app/architecture.test.ts` solo valida la ausencia de `src/components` y la presencia de rutas en entrypoints; no detecta esta violación.
- **Acción:** mover contratos/builders de notificaciónDocgen a `shared` (o invertir la dependencia) y extraer las frases/constantes del sidebar a `shared`; añadir test de fronteras que escanee imports.

### A-02 — Bootstrap de servidor duplicado (Medio)

`server/index.ts` (desarrollo/estático) y `server/api/index.ts` (serverless) configuran por separado Helmet/CSP, CORS, body parser y montaje de rutas. Ya divergen en:

- `xFrameOptions`, `frameAncestors` (extra para Google en dev);
- CSP de producción sin `frame-src https://*.supabase.co` (sí existe en `vercel.json`);
- orden de montaje de rutas.

El test actual solo comprueba `notificacionesRoutes` en ambos. Es fácil olvidar una ruta o directiva nueva en uno de los dos.
**Acción:** extraer `server/app.ts` con `createApp()` y construir ambos entrypoints sobre él; test que compare la tabla de rutas montadas.

### A-03 — Clientes admin de Supabase dispersos (Medio-bajo)

Hay 6 creaciones independientes de `createClient` con service role (`admin`, `institution`, `notificaciones`, `platform`, `usage`, `disciplinaryPdfAnalysis`). Cada handler debe acordarse de filtrar `tenant_id` (las rutas platform/superadmin son cross-tenant por diseño). No se halló una fuga concreta, pero la duplicación aumenta el riesgo de filtros inconsistentes.
**Acción:** encapsular un único `server/lib/supabaseAdmin.ts` y, en lo posible, helpers de consulta tenant-scoped.

### A-04 — Interruptores de entorno sensibles (Medio-bajo)

- `E2E_USE_JWT_CLAIMS=true` hace que `requireAuth` confíe en `app_metadata.tenant_id/role` del JWT en lugar de consultar `profiles`; `ensureRuntimeConfig` no lo bloquea en producción. Si la variable se filtra a producción, se salta la verificación de perfil activo.
- Modos de membresía `legacy`/`transition` permiten fallback por rol de perfil; en producción se requiere `VITE_APP_MEMBERSHIPS_ENABLED=true` + `_ENFORCED=true` (hoy solo documentado, no forzado por runtime).
- Upstash es opcional: sin él el rate limit es por instancia en serverless. Verificar que producción lo tenga configurado.

### A-05 — Artefacto generado versionado y documentación duplicada (Bajo)

- `api/index.js` está trackeado y se regenera en cada build; puede quedar desincronizado si se edita sin compilar. El check de paridad debería estar en CI o dejar de versionarlo.
- `docs/architecture/` tiene dos juegos de documentos (`00-overview`…`14-roadmap` y `project-overview`, `backend`, `security`, …) con datos obsoletos: hablan de "21 migraciones" (hay 96 locales), umbral de cobertura 60% (el script exige 80) y capa `components/` (eliminada).
- Archivos grandes que concentran riesgo de cambio: `server/lib/disciplinaryPdfAnalysis.ts` (1561 líneas), `server/api/routes/admin.ts` (1252), `institution.ts` (911), `NewDisciplinaryProcessModal.tsx` (1008), `BulkAnnotationsImportModal.tsx` (917), `cartas.service.ts` (930).

### A-06 — CI ejecuta sondas RLS contra el proyecto productivo (Riesgo de proceso)

`.github/workflows/ci.yml` corre `test:multitenant` y `test:roles` si existen los secrets, que apuntan al proyecto de producción; esos scripts crean/eliminan usuarios y datos de sonda. Es el comportamiento documentado, pero conviene migrarlo a un proyecto de staging y no exponer service role de producción al CI.

---

## 5. Hallazgos en Supabase (solo lectura)

### D-01 — Grants `anon` reaparecieron en 11 tablas nuevas (Alto)

Tablas con `SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER` para `anon` (y lo mismo para `authenticated`):

```text
bulk_pdf_import_claims, expediente_documents, expediente_events, hecho_evidencias,
hechos, incidente_creation_requests, incidentes, plan_gestion, reconsideraciones,
seguimiento_planes, teachers
```

- Son 44 privilegios `anon` sobre tablas frente al "0 grants para anon" que reportaba la auditoría 2026-12-08.
- **Mitigación actual:** las 49 tablas tienen RLS y todas tienen políticas por `current_tenant_id()`; sin sesión autenticada `current_tenant_id()` es null, por lo que no deberían devolver filas ni aceptar escrituras. `bulk_pdf_import_claims` está en deny-all (RLS sin políticas).
- **Causa raíz:** `pg_default_acl` sigue otorgando `anon/authenticated/service_role` sobre nuevos objetos creados por `postgres` y `supabase_admin`; las migraciones nuevas no ejecutan `REVOKE` por tabla.
- **Riesgo:** cualquier política futura mal escrita (o una función `SECURITY INVOKER` mal otorgada) pasaría a ser explotable por `anon`; además incumple el least-privilege del proyecto y el gate esperado.
- **Acción sugerida (staging primero):** migración nueva con `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon`, `ALTER DEFAULT PRIVILEGES ... REVOKE` para el rol que aplica migraciones, y añadir esta verificación a `validate-multitenant` / advisor gate. No ejecutar aún contra producción.

### D-02 — 5 funciones `SECURITY DEFINER` ejecutables por `anon` (Medio)

```text
approve_gmail_import(uuid, uuid, date, date)
ignore_gmail_import(uuid)
retry_gmail_import(uuid)
get_student_annotation_summary()
protect_profile_privileges()
```

- Se revisaron sus definiciones remotas: las tres de Gmail exigen `is_staff()` (falla sin sesión); `get_student_annotation_summary` filtra por `current_tenant_id()` (null sin sesión → 0 filas); `protect_profile_privileges` es trigger (no invocable por RPC).
- No hay fuga directa, pero están expuestas innecesariamente vía `/rest/v1/rpc/...`. El proyecto ya tiene una migración local que revoca estos EXECUTE y que **no está aplicada**.

### D-03 — 4 funciones con `search_path` mutable (Bajo)

`touch_reconsideracion_updated_at`, `touch_hechos_updated_at`, `touch_seguimiento_updated_at`, `touch_plan_gestion_updated_at`. Son triggers; el riesgo es bajo, pero el advisor está en WARN y la migración `20261222112143_restrict_anon_rpcs_and_search_path.sql` (antes `20261118190000_restringe_rpc_anonimas.sql`) ya los fija a `pg_catalog` (aplicada en producción el 2026-12-22).

### D-04 — Migraciones locales no aplicadas y drift de historial (Alto, proceso)

Local tiene 96 versiones; el historial remoto tiene 93. Diferencias:

**En local, ausentes en remoto:**

| Versión local    | Contenido                                                    | Consecuencia actual en remoto                                                                                                                                             |
| ---------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261022120000` | Endurece `protect_profile_privileges` y trigger de membresía | Remoto conserva versión antigua: no exige membresía activa al validar cambios de perfil                                                                                   |
| `20261118120000` | `generate_process_number` con año civil Chile                | Remoto calcula el año con `now()` UTC: PDFs confirmados el 31/12 después de las 21:00 Chile pueden recibir correlativo del año siguiente. El lock asesor sí está presente |
| `20261118190000` | Revoca anon en RPCs y fija `search_path` de triggers         | Explica D-02 y D-03                                                                                                                                                       |
| `20261023150000` | `update_carta_apoderado_nombre`                              | Remoto lo tiene registrado como `20261023140350` (mismo objetivo, timestamp distinto)                                                                                     |
| `20261023170000` | `include_apoderado_in_annotation_summary`                    | Remoto lo tiene como `20261023151204`                                                                                                                                     |
| `20261120120000` | `add_appeal_deadline`                                        | Remoto lo tiene como `20261120140755`                                                                                                                                     |

- Las tres primeras parecen mejoras locales **pendientes de aplicación** (una incluso se rotula "propuesta local ... coordinar con Inasistencias").
- Las tres últimas indican **migraciones renombradas/duplicadas** entre local y remoto; un `supabase db push` ingenuo intentaría re-aplicarlas y fallaría o duplicaría objetos.
- **Acción:** reconciliar historial primero (formalizar las 3 pendientes como migraciones nuevas con su timestamp real, corregir nombres de las 3 renombradas), probar en staging/branch y recién después planear ventana. No tocar producción.

### D-05 — SEC-E ya está resuelto (Informativo)

La tabla `carta_events` ya no tiene columnas `*_text_old`; el pendiente de la auditoría 2026-12-08 quedó obsoleto y debe marcarse como cerrado en la documentación.

### D-06 — Storage con controles desiguales (Medio-bajo)

- 5 buckets, todos privados: `anotaciones`, `disciplinary-processes`, `documentos_convivencia`, `documents`, `institution-assets`.
- `disciplinary-processes` (10 MB, solo PDF) y `documentos_convivencia` (10 MB, MIME acotado) están bien.
- **`anotaciones` no tiene `file_size_limit` ni `allowed_mime_types`** y `documents` (5 MB) no restringe MIME; `institution-assets` admite hasta 20 MB. La validación de la app ayuda, pero el bucket debería ser la última barrera (lote S6).

### D-07 — Auth y advisors de performance (conocidos / informativos)

- `auth_leaked_password_protection` sigue deshabilitado (plan Free, ya documentado como SEC-D).
- Performance: 28 FK sin índice (INFO), 121 índices sin uso (INFO), 2 políticas `incidente_creation_requests` que reevalúan `auth.*` por fila (WARN, candidatas a `(select auth.<fn>())`). No conviene tocarlas a ciegas sin tráfico real.
- Health advisors: sin avisos.

---

## 6. Orden recomendado (todo local/staging)

1. **Reconciliación de migraciones (local):** regenerar/corregir las 3 migraciones renombradas y preparar 3 migraciones nuevas para los cambios locales no aplicados (perfil/membresía, año Chile, anon/search_path). Revisar con Inasistencias porque los objetos son compartidos.
2. **Migración de grants:** revocar `anon` en todas las tablas y default privileges; incluir una prueba de catálogo (0 grants anon, 0 RPC anon, search_path) que falle si reaparecen.
3. **Bootstrap único del servidor** (`createApp`), test de paridad de rutas y alineación CSP dev/prod/`vercel.json`.
4. **Fronteras FSD:** romper los 6 imports `shared → upper` y añadir test automático de límites.
5. **Cliente admin centralizado** + test de que cada handler no-platform filtra por `tenant_id`.
6. **Runtime guards:** impedir `E2E_USE_JWT_CLAIMS=true` en producción, exigir membresía `enforced` cuando corresponda y advertir/fallar si falta Upstash en producción.
7. **Storage:** límites de tamaño/MIME en `anotaciones` y `documents` (staging).
8. **Documentación:** unificar `docs/architecture` y actualizar estado de SEC-D/SEC-E; retirar artefacto `api/index.js` del control de versiones o verificarlo en CI.

---

## 7. Lo que NO se ejecutó

- `npm run test:multitenant`, `npm run test:roles` (escriben en el proyecto real).
- Migraciones, `supabase db push`, cambios de Auth, buckets o advisors en remoto.
- Cambios de código de aplicación; solo revisión y este informe.

_Revisión generada el 2026-12-18 sin modificar el estado remoto._

---

## 8. Addendum: remediación local y aplicación en producción al 2026-12-22

- **A-01 FSD:** eliminados los 6 imports `shared → features/widgets` (tipos y payloads movidos a `src/shared/lib/`, `SidebarView` a `src/shared/lib/navigation.ts`). Test de fronteras FSD en `src/app/architecture.test.ts`.
- **Entrypoints:** bootstrap único `server/app.ts` (`createApp`) usado por `server/index.ts` y `server/api/index.ts`; test de paridad de rutas.
- **Cliente Supabase admin:** centralizado en `server/lib/supabaseAdmin.ts`; solo ese módulo llama `createClient` (test de arquitectura). Aliases históricos de key unificados (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_KEY`).
- **Runtime guards:** `E2E_USE_JWT_CLAIMS=true` bloquea arranque en producción (`ensureRuntimeConfig`), advertencia si membresías habilitadas sin `enforced`; `server/config/runtime.test.ts`.
- **Aplicación en producción (2026-12-22, autorizada explícitamente sin staging disponible):** versiones remotas `20261222112029`, `20261222112047`, `20261222112134`, `20261222112143`; respaldo previo de definiciones/grants; verificación remota: 0 tablas/secuencias con privilegios para `anon`, 0 `SECURITY DEFINER` ejecutables por `anon`, 0 `SECURITY DEFINER` sin `search_path` fijo, default ACL de `postgres` limpio. El default ACL de `supabase_admin` para `anon` persiste (requiere superusuario/dashboard).
- **D-01/D-02/D-03:** `20261222112029_revoke_anon_least_privilege.sql` (revoca tablas/secuencias/funciones y default ACL de `postgres`; `supabase_admin` persiste) y prueba de catálogo `supabase/tests/anon_least_privilege.sql` integrada a `npm run test:db:runbook`.
- **D-04 migraciones:** duplicadas renombradas a versión remota (`20261023140350`, `20261023151204`, `20261120140755`); las 4 pendientes se aplicaron en producción el 2026-12-22 como versiones `20261222112029`, `20261222112047`, `20261222112134`, `20261222112143`.
- **D-05 SEC-E:** confirmado cerrado en documentación.
- **Advisors de performance/RLS (2026-12-22, aplicado en producción con versión remota `20261222123429`):** migración `20261222123429_fix_advisor_rls_and_fk_indexes.sql` con 28 índices para FKs públicas sin soporte, initplan `(select auth.uid())` en `incidente_requests_select`/`incidente_requests_insert` y división de `teachers_write` (`ALL`) en `teachers_insert`/`teachers_update`/`teachers_delete` conservando tenant/rol; prueba de catálogo `supabase/tests/advisory_rls_performance.sql` integrada a `test:db:runbook` y test estático `src/shared/lib/advisoryRlsPerformance.test.ts`. Verificación remota: 0 FKs sin índice, 0 políticas con `auth.uid()` directo en `incidente_creation_requests`, `teachers` con 1 política SELECT y 3 de escritura, advisors de performance solo con `unused_index` INFO. No aplica a `bulk_pdf_import_claims` (RLS sin políticas = denegación para no-service), RPC legítimas `SECURITY DEFINER` ni password protection (plan Free).
- **Pendiente:** S2–S7 en staging (Auth, buckets `anotaciones`/`documents`, advisors, Backup/restore). El default ACL de `supabase_admin` para `anon` no puede modificarse vía MCP: `postgres` no es superusuario ni miembro de `supabase_admin` (`42501 permission denied to change default privileges`); requiere superusuario/soporte de Supabase.
