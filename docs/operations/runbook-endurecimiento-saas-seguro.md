# Runbook: endurecimiento SaaS seguro y preparación de producción

> **Fecha:** 2026-12-18
> **Estado:** BORRADOR OPERATIVO — no autoriza cambios remotos, despliegues ni rotación de secretos.
> **Alcance:** cerrar los riesgos pendientes después de la revisión de seguridad, Supabase y arquitectura del Sistema Integral de Convivencia Escolar.
> **Principio:** este runbook separa controles ya implementados de acciones realmente pendientes para no repetir correcciones.

---

## 1. Objetivo de salida

Declarar el sistema **APTO PARA OPERACIÓN SaaS CONTROLADA** solo cuando:

- las dependencias de producción no tengan vulnerabilidades conocidas bloqueantes;
- Auth tenga confirmación de email, política de contraseñas y protección de cuentas aprobadas;
- el aislamiento tenant/RBAC pase pruebas automatizadas en staging;
- las funciones y grants remotos hayan sido revisados;
- no existan secretos o proyectos antiguos activos sin justificación;
- la privacidad de datos de NNA esté configurada y verificada;
- existan backup/restore, observabilidad y respuesta a incidentes;
- E2E y los controles A01–A13 pendientes tengan evidencia reproducible.

No significa certificación legal ni reemplaza una revisión jurídica de Ley 21.809, Ley 21.430, Circular 482 u otras obligaciones aplicables.

---

## 2. Controles ya implementados

No volver a implementar estos puntos salvo que una prueba demuestre regresión:

- CORS con allowlist mediante `ALLOWED_ORIGINS`.
- Helmet/CSP, `trust proxy` y compresión.
- Body JSON general limitado a 100 KB.
- `/auth-debug` autenticado y desactivado en producción.
- `/document-templates` protegido por autenticación, membresía y tenant.
- Resolución de tenant fail-closed: si no se puede determinar, responde 403.
- Rate limiter con poda/límite de entradas.
- RLS multi-tenant y RBAC verificados remotamente el 2026-12-08.
- Buckets privados, signed URLs y rutas por tenant.
- Auditoría append-only.
- Mitigaciones Supabase SEC-A…H reportadas como aplicadas.
- JWT HS256/JWKS, refresh rotation y fail-fast de secretos en producción.

Una recomendación histórica que contradiga esta sección debe marcarse como obsoleta y no ejecutarse automáticamente.

---

## 3. Protocolo para el ejecutor

1. Leer el runbook completo antes de tocar código, Auth o Supabase.
2. Registrar responsable, fecha, SHA, entorno y ticket.
3. Preservar cambios locales preexistentes. No hacer reset, checkout destructivo ni borrar archivos ajenos.
4. No imprimir tokens, claves, JWT, nombres de estudiantes, RUN, relatos ni URLs firmadas.
5. Usar datos sintéticos en pruebas.
6. Un lote = un commit. Un cambio remoto = una ventana y evidencia independiente.
7. No editar migraciones ya aplicadas; crear una migración nueva.
8. No ejecutar escrituras remotas sin backup/verificación y aprobación explícita.
9. Si falla un gate dos veces, detener el lote y registrar el bloqueo.
10. No modificar tests para ocultar una regresión.
11. Si se detectan datos de otro tenant, detener inmediatamente y activar el runbook de incidente.
12. Antes de publicar, ejecutar el gate final completo y guardar sus salidas sin secretos.

### Condiciones de parada

Detenerse si:

- falta staging o respaldo recuperable;
- no se conoce el impacto de una migración;
- una petición no autenticada produce efectos;
- aparece acceso entre tenants;
- una función privilegiada no tiene propietario o justificación;
- fallan lint, typecheck, tests, build, security audit o E2E crítico;
- se requiere cambiar un objeto Supabase compartido con Inasistencias sin coordinación.

---

## 4. Evidencia inicial local

Ejecutar sin modificar archivos:

```powershell
git status --short --branch
git rev-parse HEAD
node --version
npm --version
npm audit --omit=dev
npm run lint
npm run test
npm run build
npm run check:bundle
```

Registrar:

- estado del árbol;
- versión Node (debe cumplir `>=22 <27`);
- resultado y severidad de `npm audit --omit=dev`;
- cantidad real de tests;
- hash del build y presupuesto del bundle.

**Gate L0:** si falla lint, typecheck, tests o build antes del lote, no comenzar correcciones de seguridad mezcladas.

---

## 5. Lote S1 — Dependencias de producción

**Prioridad:** P0. **Responsable:** desarrollo. **Entorno:** local → CI.

### Estado conocido

La auditoría local del 2026-12-18 encontró:

- `dompurify` high, transitivo de `posthog-js`;
- `semver` moderate, transitivo de `@composio/core`.

Las vulnerabilidades de `cross-spawn` y `minimatch` son de desarrollo, pero deben actualizarse sin relajar el gate.

### Pasos

1. Inspeccionar dependencias:

```powershell
npm ls dompurify semver cross-spawn minimatch --all
npm audit --omit=dev
```

2. Actualizar primero los paquetes padres compatibles:

```powershell
npm outdated posthog-js @composio/core
npm update posthog-js @composio/core
```

3. Si la vulnerabilidad persiste, agregar un `overrides` mínimo y documentado solo si la versión es compatible con los consumidores.
4. Ejecutar:

```powershell
npm install
npm run lint
npm run test
npm run build
npm run security-audit
npm audit --json
```

5. Revisar manualmente los cambios de `package-lock.json`.

**Gate S1:** `npm run security-audit` en 0 vulnerabilidades de producción, o excepción aprobada con paquete afectado, alcance, mitigación y fecha de vencimiento.

**Evidencia 2026-12-18 (local):** `npm audit fix --package-lock-only` + `npm install --ignore-scripts` resolvieron `dompurify@3.5.1`, `semver@7.8.6` (raíz `6.3.2`), `cross-spawn@7.1.2` y `minimatch@11.0.18`. `npm audit --omit=dev` → `found 0 vulnerabilities`. Gates locales: `lint` OK, `test` 1060/1060 OK, `build` OK, `check:bundle` OK, `format:check` OK. No se hizo commit.

**Rollback:** restaurar solo el cambio de dependencias del lote; no tocar migraciones ni configuración remota.

---

## 6. Lote S2 — Auth y cuentas

**Prioridad:** P0. **Responsable:** propietario Supabase/seguridad. **Entorno:** staging → producción.**

### Decisiones requeridas antes de cambiar

- Confirmación de email obligatoria para cuentas nuevas.
- Contraseña mínima del proyecto: preferentemente 12; mínimo aceptable 10.
- MFA obligatorio para `admin`, `direccion` y `superadmin`, si el plan y flujo lo soportan.
- Protección de contraseñas filtradas: activar si el plan lo permite; si no, registrar la limitación y mantener política compensatoria.

### Pasos

1. Crear o identificar usuarios sintéticos de prueba por rol.
2. Aplicar la configuración en staging.
3. Verificar:
   - signup sin confirmación no permite acceso;
   - enlace de confirmación funciona una sola vez y expira;
   - contraseña corta es rechazada;
   - login/recovery tienen rate limit;
   - refresh rotation y revocación de sesión funcionan;
   - MFA bloquea el acceso administrativo sin segundo factor;
   - un usuario sin membresía no obtiene tenant.
4. Repetir pruebas de roles:

```powershell
npm run test:roles
```

5. Documentar fecha, operador y resultado; no guardar credenciales.

**Gate S2:** Auth y roles pasan en staging; no se cambia producción si falla una prueba de rechazo.

**Rollback:** revertir solo la configuración de Auth aprobada; conservar auditoría de cuentas sintéticas y eliminarlas al finalizar.

---

## 7. Lote S3 — Supabase, RLS y migración SEC-E

**Prioridad:** P0. **Responsable:** DBA/Supabase. **Entorno:** local → staging → producción.**

### Pasos

1. Confirmar estado remoto, migraciones y backup.
2. Revalidar:

```powershell
npm run test:multitenant
npm run test:roles
npm run security:secrets
```

3. Ejecutar Security Advisors y revisar:
   - grants de `anon`;
   - funciones `SECURITY DEFINER`;
   - `search_path`;
   - parámetros cross-tenant;
   - políticas de todas las tablas nuevas.
4. SEC-E (`carta_events.*_text_old`) **cerrada**: la verificación remota de solo lectura del 2026-12-18 confirmó que las columnas ya no existen. No hay migración pendiente por ese motivo.
5. **Estado real al 2026-12-22 (aplicado en producción `mjhbcqwtjzgvqssfiore` con autorización explícita):**
   - duplicadas locales renombradas al timestamp remoto: `20261023140350_add_carta_apoderado_update_rpc.sql`, `20261023151204_include_apoderado_in_annotation_summary.sql`, `20261120140755_add_appeal_deadline.sql`;
   - 4 migraciones aplicadas en remoto el 2026-12-22 (versiones de `schema_migrations`): `20261222112029_revoke_anon_least_privilege.sql`, `20261222112047_reject_unverified_profile_privileges.sql`, `20261222112134_fix_process_number_year_chile.sql`, `20261222112143_restrict_anon_rpcs_and_search_path.sql`;
   - verificación posterior: 0 tablas/secuencias públicas con privilegios para `anon`, 0 funciones `SECURITY DEFINER` ejecutables por `anon`, 0 funciones `SECURITY DEFINER` sin `search_path` fijo, default ACL de `postgres` sin grants a `anon`; las RPC legítimas mantienen sus grants;
   - la prueba de catálogo `supabase/tests/anon_least_privilege.sql` corre en `npm run test:db:runbook` (requiere base local aislada; no ejecutada por falta de Docker);
   - el default ACL de `supabase_admin` para `anon` persiste y requiere superusuario/soporte de Supabase: el MCP ejecuta como `postgres`, que no es superusuario ni miembro de `supabase_admin`, y `ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin` devuelve `42501 permission denied to change default privileges`;
   - rollback: respaldo de definiciones y grants previos preparado antes de aplicar; las migraciones no son trivialmente reversibles sin ese respaldo.
6. Observar staging/desarrollo 24–72 horas cuando exista un proyecto separado; no se creó staging en esta ventana.
7. Producción: ejecutado el 2026-12-22 sin staging intermedio por ausencia de proyecto separado.
8. Repetir aislamiento y roles cuando exista autorización para pruebas de escritura controlada.

**Gate S3:** cero cruces de tenant, cero grants inesperados, migraciones sincronizadas y smoke tests verdes.

**Rollback:** restaurar backup o ejecutar migración inversa previamente probada; nunca reconstruir manualmente datos en producción sin evidencia.

---

## 8. Lote S4 — Secretos, proyectos y configuración

**Prioridad:** P0. **Responsable:** plataforma.**

1. Identificar el proyecto Supabase anterior marcado `*_OLD` en `.env.local`.
2. Confirmar si está activo y qué consumidores tiene.
3. Si no tiene uso aprobado:
   - suspenderlo;
   - revocar claves;
   - retirar referencias de documentación/configuración;
   - registrar evidencia.
4. Auditar que:
   - `SUPABASE_SERVICE_ROLE_KEY` solo exista en backend/MCP local autorizado;
   - ninguna variable `VITE_*` contenga secretos;
   - `ALLOWED_ORIGINS` esté definido en cada entorno;
   - Sentry/PostHog usen DSN separados para frontend/backend.
5. Rotar secretos solo con inventario de consumidores y plan de rollback.

**Gate S4:** no quedan proyectos antiguos activos sin propietario ni secreto privilegiado expuesto al cliente.

---

## 9. Lote S5 — Privacidad de NNA y datos sensibles

**Prioridad:** P0/P1. **Responsable:** seguridad + producto + legal.**

### Decisiones

- Política de retención por tipo de dato.
- Quién puede exportar informes y expedientes.
- Duración de signed URLs.
- Si privacy mode será obligatorio en roles/vistas sensibles.
- Qué eventos pueden enviarse a PostHog/Sentry.

### Implementación/verificación

- Desactivar autocapture/session replay en expedientes, estudiantes, anotaciones y PDFs.
- Scrub de nombres, emails, RUN, relatos y payloads de IA en logs/telemetría.
- Verificar que informes DOCX/HTML/PDF no se guarden automáticamente en servicios externos.
- Registrar auditoría para exportación y descarga.
- Probar permisos con usuario de solo lectura y usuario administrativo.
- Documentar solicitud de acceso, corrección, exportación y eliminación cuando corresponda.

**Gate S5:** revisión manual de una sesión realista sin PII en telemetría y con exportación auditada.

---

## 10. Lote S6 — Uploads, PDF y límites operativos

**Prioridad:** P1.**

1. Mantener validación actual de MIME, tamaño, firma PDF, hash, `analysisId` y tenant.
2. Agregar o validar:
   - antivirus/escaneo de archivos;
   - cuota por tenant;
   - rate limit por usuario y tenant;
   - rechazo de archivos comprimidos o estructuras abusivas;
   - limpieza de temporales.
3. Medir PDF pequeño, mediano y grande.
4. Si el procesamiento supera el timeout serverless, moverlo a cola/worker.
5. No enviar datos de estudiantes a proveedores externos sin política y redacción aprobadas.

**Gate S6:** archivo malicioso, archivo sobredimensionado, tenant incorrecto y timeout se rechazan sin persistencia parcial.

---

## 11. Lote S7 — Pruebas, observabilidad y continuidad

**Prioridad:** P1.**

### Automatizar en CI/staging

```powershell
npm run ci
npm run test:multitenant
npm run test:roles
npm run test:e2e
npm run test:a11y
```

Añadir al pipeline, cuando existan credenciales de staging seguras:

- prueba de RLS entre dos tenants;
- prueba de roles;
- endpoints sensibles sin sesión;
- exportación y documentos;
- renovación de sesión;
- upload/PDF;
- no exposición de PII en logs.

### Observabilidad

Configurar alertas para:

- 5xx;
- fallos de JWT/Auth;
- picos de 401/403/429;
- errores RLS;
- fallos de jobs PDF;
- crecimiento de almacenamiento;
- fallos de backup.

### Continuidad

- Confirmar backup automático.
- Ejecutar restore en entorno aislado.
- Medir RPO/RTO.
- Documentar quién puede iniciar restauración.
- Probar rotación de secretos y revocación de sesiones.

**Gate S7:** restore probado y E2E críticos verdes en staging.

---

## 12. Lote S8 — Arquitectura y deuda no bloqueante

Ejecutar después de S1–S7. Progreso local al 2026-12-22 (sin despliegue):

1. ~~Eliminar imports de capas superiores desde `src/shared`.~~ Aplicado: 6 imports removidos (`navigation`, `causaDocumentTypes`, `causaDocumentPayloads`) y test de fronteras FSD en `src/app/architecture.test.ts`.
2. ~~Desacoplar features de `widgets/sidebar`.~~ Aplicado mediante `src/shared/lib/navigation.ts`.
3. Decidir destino de `src/pages`, `src/types` y `src/lib` — pendiente.
4. ~~Centralizar configuración Supabase.~~ Aplicado: `server/lib/supabaseAdmin.ts` es el único punto que llama `createClient`; test de arquitectura lo verifica.
5. ~~Compartir bootstrap entre `server/index.ts` y `server/api/index.ts`.~~ Aplicado: `server/app.ts` (`createApp`) y test de paridad de rutas.
6. ~~Excluir artefactos generados/documentación pesada del análisis.~~ `docs/references/**` excluido de ESLint/Prettier.
7. Completar E2E y el runbook A01–A13, que sigue **NOT READY**.

Reconciliación de migraciones y least privilege de `anon` se prepararon en local dentro de S3 (ver evidencia del registro); requieren staging. No mezclar con cambios de Auth.

---

## 13. Gate final de liberación

No liberar si alguna condición está roja:

- [ ] `npm run security-audit` aprobado o excepción vigente.
- [ ] `npm run lint` aprobado.
- [ ] `npm run test` aprobado.
- [ ] `npm run build` aprobado.
- [ ] `npm run check:bundle` aprobado.
- [ ] `npm run test:multitenant` aprobado.
- [ ] `npm run test:roles` aprobado.
- [ ] E2E críticos autenticados aprobados.
- [ ] Auth staging verificado.
- [ ] Advisors Supabase revisados.
- [ ] SEC-E aplicada y verificada, o decisión formal registrada.
- [ ] No existen secretos en frontend ni proyecto antiguo sin dueño.
- [ ] PII ausente de PostHog/Sentry/logs.
- [ ] Backup/restore probado.
- [ ] Runbook de incidentes disponible.
- [ ] Cambios comprometidos en lotes separados.
- [ ] Evidencia guardada sin datos personales.

## 14. Registro de ejecución

| Fecha      | Lote                                 | Responsable | Entorno                             | Resultado                                                                                                                                                                                                                                                                 | Evidencia                                                                                                                                                                                                                                                                                                                                                             | Rollback                                                                                                                                                                                |
| ---------- | ------------------------------------ | ----------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-18 | S1 Dependencias                      | agente      | local                               | APROBADO                                                                                                                                                                                                                                                                  | `npm audit --omit=dev` 0; lint/typecheck OK; 1060 tests OK; build y bundle OK                                                                                                                                                                                                                                                                                         | Solo revertir diff de `package.json`/lock                                                                                                                                               |
| 2026-12-18 | Staging                              | —           | —                                   | BLOQUEADO: no existe proyecto staging (solo `mjhbcqwtjzgvqssfiore`, producción con datos reales)                                                                                                                                                                          | Verificación read-only 2026-12-18; no se ejecutaron S2–S7 contra producción                                                                                                                                                                                                                                                                                           | N/A                                                                                                                                                                                     |
| 2026-12-22 | S3 Migraciones (local)               | agente      | local                               | APROBADO LOCAL: reconciliación de versiones + migración least privilege anon preparada                                                                                                                                                                                    | 3 migraciones renombradas a versión remota; 4 migraciones preparadas; `supabase/tests/anon_least_privilege.sql`; lint/tests/typecheck OK                                                                                                                                                                                                                              | Revertir solo los archivos de `supabase/migrations` y el test; ningún efecto remoto                                                                                                     |
| 2026-12-22 | S3 Migraciones (producción)          | agente      | producción (`mjhbcqwtjzgvqssfiore`) | APLICADO CON AUTORIZACIÓN EXPLÍCITA Y RESPALDO PREVIO                                                                                                                                                                                                                     | Versiones remotas `20261222112029`, `20261222112047`, `20261222112134`, `20261222112143` (least privilege `anon`, perfil/membresía, año Chile, RPC/search_path); verificación: 0 tablas/secuencias con privilegios anon, 0 SECURITY DEFINER ejecutable por anon, 0 sin search_path fijo, default ACL de `postgres` limpio                                             | Restaurar definiciones/grants desde respaldo y limpiar versiones nuevas en `schema_migrations`; default ACL de `supabase_admin` no modificado                                           |
| 2026-12-22 | S3 Advisors performance (producción) | agente      | producción (`mjhbcqwtjzgvqssfiore`) | APLICADO CON AUTORIZACIÓN EXPLÍCITA: migración remota `20261222123429` (`fix_advisor_rls_and_fk_indexes`); verificado 0 FKs sin índice, políticas con `(select auth.uid())`, `teachers` dividida y advisors de performance sin hallazgos de índices/initplan/solapamiento | `20261222123429_fix_advisor_rls_and_fk_indexes.sql`: 28 índices de FKs, initplan `(select auth.uid())` en 2 políticas de `incidente_creation_requests`, división de `teachers_write` en insert/update/delete; `supabase/tests/advisory_rls_performance.sql` integrada a `test:db:runbook`; test estático `advisoryRlsPerformance.test.ts`                             | Revertir requiere nueva migración (no se ejecutó reversión); los índices nuevos pueden eliminarse con `DROP INDEX` si sobran, y las políticas pueden restaurarse a su definición previa |
| 2026-12-22 | S3 Advisors (solo lectura)           | agente      | producción (`mjhbcqwtjzgvqssfiore`) | INFORMATIVO: security/performance/health ejecutados                                                                                                                                                                                                                       | Security: 25 WARN por `SECURITY DEFINER` ejecutable por `authenticated` (RPC de negocio), 1 WARN `auth_leaked_password_protection` (limitación de plan Free), 1 INFO `bulk_pdf_import_claims` con RLS sin políticas; Performance: 28 INFO FKs sin índice, 2 WARN `auth_rls_initplan`, 1 WARN políticas permisivas múltiples en `teachers`, índices sin uso; Health: 0 | Ninguno; solo lectura                                                                                                                                                                   |
| 2026-12-22 | S8 Arquitectura (local)              | agente      | local                               | APROBADO LOCAL                                                                                                                                                                                                                                                            | `createApp` en `server/app.ts`; `server/lib/supabaseAdmin.ts` centralizado; 6 imports `shared → upper` eliminados; tests de fronteras FSD, paridad de rutas y `createClient` único                                                                                                                                                                                    | Revertir solo los archivos del lote                                                                                                                                                     |
| 2026-12-22 | Runtime guards                       | agente      | local                               | APROBADO LOCAL                                                                                                                                                                                                                                                            | `E2E_USE_JWT_CLAIMS=true` falla en producción; advertencia `membership` sin `enforced`; `server/config/runtime.test.ts`                                                                                                                                                                                                                                               | Revertir `server/config/runtime.ts` y su test                                                                                                                                           |
|            | S2 Auth                              |             |                                     | PENDIENTE                                                                                                                                                                                                                                                                 |                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                         |
|            | S3 Supabase/RLS                      |             |                                     | PENDIENTE                                                                                                                                                                                                                                                                 |                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                         |
|            | S4 Secretos                          |             |                                     | PENDIENTE                                                                                                                                                                                                                                                                 |                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                         |
|            | S5 Privacidad                        |             |                                     | PENDIENTE                                                                                                                                                                                                                                                                 |                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                         |
|            | S6 Upload/PDF                        |             |                                     | PENDIENTE                                                                                                                                                                                                                                                                 |                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                         |
|            | S7 CI/continuidad                    |             |                                     | PENDIENTE                                                                                                                                                                                                                                                                 |                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                         |
|            | S8 Arquitectura                      |             |                                     | PENDIENTE                                                                                                                                                                                                                                                                 |                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                         |

> **Nota de alcance (2026-12-18):** la organización tenía un único proyecto Supabase, `mjhbcqwtjzgvqssfiore` (`GestionConvivencia`, plan free), que es el proyecto de producción y contiene datos escolares reales. La conexión fue solo de lectura (verificación de estado y conteos estimados); no se creó staging ni se ejecutaron `test:multitenant`, `test:roles`, migraciones ni cambios de Auth contra él. Para ejecutar S2–S7 se requiere crear un proyecto Supabase separado de staging y autorizarlo explícitamente.
