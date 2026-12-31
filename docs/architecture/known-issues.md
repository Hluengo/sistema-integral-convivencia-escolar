# Known Issues & Technical Debt

## Active Issues

| Issue                                          | Severidad | Estado      | Detalle                                                                                                                   |
| ---------------------------------------------- | --------- | ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| Vercel 500 en PDF upload                       | Alta      | ✅ Fixed    | Worker pdfjs-dist no incluido. Solución: includeFiles en vercel.json                                                      |
| JWT ES256 verification                         | Media     | ⚡ Mitigado | HMAC + API fallback implementado                                                                                          |
| CSP bloquea fonts                              | Baja      | ⚡ Mitigado | Google Fonts añadido a CSP                                                                                                |
| `components/` legacy duplicado                 | Media     | ✅ Resuelto | `src/components` eliminado; `src/app/architecture.test.ts` impide recrearlo y verifica las fronteras FSD                  |
| Dual server routes                             | Alta      | ✅ Resuelto | Bootstrap único `server/app.ts` (`createApp`) compartido por desarrollo y Vercel; rutas canónicas en `server/api/routes/` |
| `inspectorate_records.student_id` TEXT vs UUID | Media     | ✅ Resuelto | Verificado como UUID con FK a `students(id)`; los casts `::text` restantes son legacy                                     |

## Technical Debt

### Arquitectura

- **Routing declarativo pendiente**: El bridge `History API` ya permite URL y deep linking básico; `MainContent` mantiene renderizado condicional mientras no exista router compatible con el gate de seguridad.
- **Dual entry points**: Se mantienen por entorno (Vite vs serverless), pero ambos usan `createApp()` y comparten rutas, CSP y CORS
- **Legacy `components/`**: eliminado; `src/app/architecture.test.ts` bloquea su regreso y prohíbe imports de `shared` hacia `features`/`widgets`/`pages`/`app`
- **Cliente Supabase admin**: centralizado en `server/lib/supabaseAdmin.ts`; una prueba de arquitectura impide volver a llamar `createClient` fuera de ese módulo
- **Circular chunks**: Warnings en build por manualChunks

### Testing

- **Cobertura global**: medición activa con `npm run test:coverage`; umbral bloqueante 80% de líneas y estado verificado 1.082/1.082 pruebas, 91,99% líneas / 82,63% ramas al 2026-12-31.

### Database

- **Seed local**: cerrado; `supabase/seed.sql` carga datos demo idempotentes para desarrollo local.
- **Índices compuestos**: cerrado para los patrones actuales; `20260803004959_add_query_pattern_indexes.sql` cubre lecturas tenant-scoped frecuentes y queda pendiente medir uso real cuando Supabase Inspect vuelva a estar disponible.
- **Bucket legacy**: `documentos_convivencia` creado externamente (no en migraciones)
- **SEC-E (columnas `carta_events.*_text_old`)**: cerrado; verificado en remoto (solo lectura) que las columnas ya no existen. El pendiente histórico de la auditoría 2026-12-08 queda obsoleto.
- **Migraciones locales pendientes en remoto**: reconciliadas localmente al 2026-12-22 y **aplicadas en producción** el 2026-12-22 con autorización explícita (ver `docs/reviews/revision-arquitectura-local-2026-12-18.md` y runbook S3):
  - duplicadas renombradas al timestamp remoto: `20261023140350`, `20261023151204`, `20261120140755`;
  - aplicadas con versiones remotas: `20261222112029` (least privilege `anon` y default ACL), `20261222112047` (perfil/membresía), `20261222112134` (año Chile en `generate_process_number`), `20261222112143` (RPC anónimas y `search_path` de triggers);
  - verificación remota posterior: 0 tablas/secuencias con privilegios `anon`, 0 `SECURITY DEFINER` ejecutable por `anon`, 0 `SECURITY DEFINER` sin `search_path` fijo, default ACL de `postgres` limpio.
- **Grants `anon` en tablas nuevas**: causa raíz en `pg_default_acl` de `postgres`/`supabase_admin`. La migración `20261222112029_revoke_anon_least_privilege.sql` revoca tablas/secuencias/funciones y el default ACL de `postgres`. El default ACL de `supabase_admin` persiste y no puede editarse vía MCP: `postgres` no es superusuario ni miembro de `supabase_admin` (`42501 permission denied to change default privileges`, confirmado el 2026-12-30). Como control compensatorio, la migración `20261230113557_enforce_anon_least_privilege_event_trigger.sql` instala el event trigger `enforce_anon_least_privilege`, que revoca `anon` en cada tabla/secuencia/función nueva de `public` (y `PUBLIC` en funciones propiedad de `supabase_admin`) sin afectar `GRANT` explícitos posteriores. La entrada de default ACL residual aún requiere soporte/superusuario para eliminarse de raíz: `ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin` (`42501 permission denied to change default privileges`), `DELETE FROM pg_catalog.pg_default_acl` (`42501 permission denied for table pg_default_acl`) y `GRANT supabase_admin TO postgres` (`role memberships are reserved, only superusers can grant them`) están bloqueados para `postgres`; pero el event trigger ya la neutraliza para objetos nuevos. Prueba de catálogo: `supabase/tests/anon_least_privilege.sql` (integrada a `npm run test:db:runbook`).
- **Cierre de least privilege y FKs (2026-12-30)**: migraciones `20261230112356_revoke_public_on_remaining_anon_security_definer.sql` y `20261230112407_index_remaining_public_foreign_keys.sql` aplicadas en producción vía MCP para cerrar `EXECUTE` vía `PUBLIC` en tres `SECURITY DEFINER` y cubrir condicionalmente las 18 FKs públicas heredadas sin índice de soporte. Ambas fueron no-op idempotentes en remoto (el estado real ya cumplía), pero alinean el ledger reproducible. Se sumó `20261230113557_enforce_anon_least_privilege_event_trigger.sql` como control compensatorio del default ACL residual de `supabase_admin`; ledger local y remoto en 102 versiones (última `20261231151641`). `npm run test:db:runbook` completo aprobado el 2026-12-30 (5 suites SQL, carreras reales y limpieza acotada). La copia aislada requirió precondiciones no registradas en el ledger (columnas legacy de apoderado y tabla `makeup_exams` del proyecto hermano), documentadas en el runbook de auditoría.
- **Advisors de performance/RLS (correcciones aplicadas en producción el 2026-12-22)**: migración `20261222123429_fix_advisor_rls_and_fk_indexes.sql` (versión remota) para los 28 FKs públicas sin índice de soporte, las 2 políticas con `auth_rls_initplan` en `incidente_creation_requests` (envueltas a `(select auth.uid())`) y la política `teachers_write` (`ALL`) que duplicaba permisos `SELECT` en `teachers` (dividida en `teachers_insert`/`teachers_update`/`teachers_delete` sin cambiar reglas de acceso). Verificación remota posterior: 0 FKs públicas sin índice, 2 políticas con `(select auth.uid())` en `incidente_creation_requests`, 4 políticas separadas en `teachers` y advisors de performance sin hallazgos de FKs sin índice, `auth_rls_initplan` ni políticas permisivas solapadas (solo queda `unused_index` INFO). Prueba de catálogo: `supabase/tests/advisory_rls_performance.sql` (integrada a `npm run test:db:runbook`). `bulk_pdf_import_claims` con RLS sin políticas se mantiene como denegación por defecto para roles no `service_role` (INFO aceptado); las RPC `SECURITY DEFINER` legítimas y `auth_leaked_password_protection` (plan Free) no se tocan.
- **Buckets Storage (cerrado en producción el 2026-12-31)**: migración `20261231151641_restrict_storage_bucket_limits.sql` aplicada por MCP. `anotaciones`: privado, 10 MB, `application/pdf`, `text/markdown`, `text/plain`. `documents` (compartido con Inasistencias): privado, 5 MB, PDF, Word (`.doc`, `.docx`) e imágenes JPEG/PNG. Los objetos históricos no se ven afectados. Prueba de catálogo `supabase/tests/storage_bucket_limits.sql` integrada a `npm run test:db:runbook`.
- **Auth `auth_leaked_password_protection`**: bloqueado por el plan Free de la organización (verificado 2026-12-31). La protección contra contraseñas filtradas requiere plan Pro o superior y activación en el Dashboard de Auth; no puede habilitarse por SQL ni por MCP. Riesgo residual aceptado mientras el proyecto permanezca en Free; al subir de plan activar en Authentication > Providers > Email > Prevent use of leaked passwords y verificar recuperación/acceso con un buzón de prueba.
- **Dependencias (2026-12-30)**: `npm audit` y `npm audit --omit=dev` en **0 vulnerabilidades** tras actualizar el `minimatch` transitivo de `typescript-eslint` a `11.0.31` (lockfile actualizado; `npm ci` reproducible).
- **Membresías y rate limit en runtime (endurecido el 2026-12-31)**: en producción `ensureRuntimeConfig()` falla el arranque si no están ambos `VITE_APP_MEMBERSHIPS_ENABLED=true` y `VITE_APP_MEMBERSHIPS_ENFORCED=true` (sin fallback por rol de perfil); `E2E_USE_JWT_CLAIMS=true` también falla en producción. Se verificó el proyecto Vercel `sistema-integral-convivencia-escolar` (`prj_6UGNBtaE14z8GDD7vKz8Te7hMq5H`): ambas variables existen en Production (tipo `sensitive`) y se actualizaron explícitamente a `true` el 2026-12-31 vía CLI; `E2E_USE_JWT_CLAIMS` no existe en Production y las variables de Supabase están presentes. El MCP de Vercel quedó instalado y autenticado en `~/.config/opencode/opencode.json` (`https://mcp.vercel.com`). Upstash for Redis fue provisionado en el Marketplace de Vercel (plan Free, recurso `convivencia-rate-limit`, store `store_n6YV6qkzPLY6SRsD`) y conectado a Production, Preview y Development; inyecta `KV_REST_API_URL`/`KV_REST_API_TOKEN`. El servidor acepta tanto ese par como `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` y se validó conectividad real (`incr` + `pexpire`) contra el Redis provisionado. Sin credenciales se mantiene el fallback en memoria con advertencia. El código y las variables requieren el próximo deploy para aplicarse en producción; no se desplegó en esta sesión.

### Frontend

- **Routing declarativo pendiente**: Falta migrar los condicionales de `MainContent` a rutas declarativas y agregar E2E autenticado para `/expedientes/:causaId`.
- **WCAG 2.1 AA certificado pendiente**: existe gate automatizado básico con `npm run test:a11y` para dashboard público y login, pero falta auditoría manual completa y ampliar cobertura a tablas densas/modales secundarios.
- **Borradores locales (A10)**: respaldo en `sessionStorage` por usuario/colegio/registro, por pestaña y sin objetos `File`, credenciales ni aceptaciones legales; los formularios del inventario incluyen `Descartar borrador` explícito salvo los excluidos por política. Archivos seleccionados deben reseleccionarse tras cerrar/recargar. E2E offline de recuperación/descarte cubre los flujos administrativos (`AdminView`, `PlatformView`, `TemplateEditor`, `ForceCloseCausaDialog`), constancia física, nuevo expediente y `TextInputDialog`; falta validación autenticada en staging.
- **Sin SSR/SSG**: Toda la app es CSR
- **Sin PWA**: No hay service worker ni offline support

## Observaciones

- El chunk circular warning es conocido y no afecta runtime
- La capa `components/` fue eliminada; `src/app/architecture.test.ts` impide recrearla y verifica que `src/shared` no importe capas superiores.
- Los dos entry points siguen siendo necesarios; comparten `createApp()` y las pruebas de arquitectura verifican el registro de rutas en `server/app.ts`.
- La migración de TEXT a UUID en student_ids está cerrada para `inspectorate_records.student_id`; queda monitorear casts legacy en RPCs.
