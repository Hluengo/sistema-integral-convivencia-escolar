# Diagnóstico de salud del repositorio — Sistema Integral de Convivencia Escolar

> **Fecha:** 2026-11-28
> **Rama:** `master` (`396db67f feat(reportes): separar informes y orientar decisiones`), con 1 archivo modificado sin commitear
> **Entorno local:** Windows, Node **v26.5.0**, npm 11.17.0 (sin nvm/fnm/volta)
> **CI de referencia:** `.github/workflows/ci.yml`, Node **22**
> **Alcance:** typecheck, lint, tests+cobertura, build, presupuesto de bundle, auditoría de dependencias, formato, y prueba de humo de la app (dev y producción)
> **Método:** ejecución real de los comandos del proyecto. Sin escrituras en Supabase ni deploy. Las correcciones derivadas de este diagnóstico se registran en la sección 6.

---

## 1. Resumen ejecutivo

| Frente         | Comando                                    | Resultado                                                                  | Veredicto |
| -------------- | ------------------------------------------ | -------------------------------------------------------------------------- | --------- |
| Tipos          | `npm run typecheck`                        | 0 errores (`strict: true`)                                                 | ✅        |
| Lint           | `npm run lint:code`                        | 0 errores, **1 warning**                                                   | ✅        |
| Tests          | `npm run test:coverage`                    | **1.033/1.033**, 219 suites, 44,5 s                                        | ✅        |
| Cobertura      | (mismo comando)                            | líneas **91,37 %** · ramas 82,92 % · funciones 91,76 % (umbral 80 %)       | ✅        |
| Build          | `npm run build`                            | 2.291 módulos, 1,76 s; `server.cjs` 227,3 kB; `api/index.js` 222,3 kB      | ✅        |
| Presupuesto JS | `npm run check:bundle`                     | inicial 771,6 kB/972,8 kB (79 %) · total 2,17 MB/3,15 MB (69 %)            | ✅        |
| Dependencias   | `npm audit --omit=dev`                     | 0 vulnerabilidades                                                         | ✅        |
| Formato        | `npm run format:check`                     | **30 archivos**: 21 solo por fin de línea, 9 con deriva real               | ⚠️        |
| Humo dev       | `PORT=3999 npm run dev`                    | 200, cliente Vite inyectado, `#root` presente                              | ✅        |
| Humo prod      | `NODE_ENV=production node dist/server.cjs` | 200, `/api/health` 200, `/api/admin/institution` 401, CSP + HSTS + nosniff | ✅        |

**Veredicto:** el proyecto está **verde y es desplegable** tal como está. No hay fallos de tipos, ni errores de lint, ni tests rojos, ni vulnerabilidades en dependencias de producción. Los problemas encontrados son de **entorno, higiene de repo y un warning con impacto funcional menor**, no de arquitectura.

---

## 2. Evidencia por frente

### 2.1 Build reproducible

`npm run build` regeneró `dist/` y `api/index.js` sin producir diff en archivos versionados: `git status` quedó igual antes y después (solo el cambio preexistente en `EditCausaModalForm.tsx` y `.memory/` sin trackear). El bundle del servidor está estable.

### 2.2 Prueba de humo de la app

Se levantó la app en el puerto 3999 (para no chocar con una instancia del usuario):

- **Dev** (`tsx server/index.ts` + Vite en middleware): `200`, HTML con `/@vite/client`, `<div id="root">` y título `Gestión Integral de Convivencia Escolar`.
- **Producción** (`dist/server.cjs` sirviendo `dist/`): `200`, `/api/health` `200`, ruta protegida `/api/admin/institution` sin token `401`, y cabeceras `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- Ambos procesos se detuvieron al terminar; no quedaron procesos `node` ni el puerto 3999 ocupado.

### 2.3 Límite del sandbox del agente (no es un fallo del proyecto)

Bajo el sandbox de Windows del agente, `npm run test:coverage` y `npm run dev` fallan con `spawn EPERM`: el runner de Node lanza un subproceso por archivo de test y esbuild lanza su servicio, ambos con pipes de stdio, que el sandbox bloquea. Con permiso ampliado, ambas cosas funcionan. **No requiere cambios en el repo**; solo conviene saberlo si se automatiza en un entorno confinado.

---

## 3. Hallazgos priorizados

### P1 — Node local (26) no coincide con CI (22)

`README.md` pide Node 22 y `ci.yml` fija `node-version: "22"`, pero el equipo local corre **26.5.0** y no hay `engines` ni `.nvmrc` que lo haga explícito. Todo pasó hoy, pero `node:test` cambia entre versiones mayores (flags experimentales, `mock.module`) y una diferencia 22→26 puede producir un verde local con rojo en CI, o al revés.

**Acción:** agregar `"engines": { "node": ">=22 <27" }` a `package.json` (y opcionalmente `.nvmrc` con `22`), o mover CI a la versión que realmente se usa.

### P2 — `format:check` falla por fin de línea y por deriva real de Prettier (30 archivos)

`npm run format:check` reporta 30 archivos (incluido `.memory/sesion-actual.md`, sin trackear). Al analizarlos se separan dos causas:

- **21 archivos solo difieren por CRLF.** No existe `.gitattributes` y `core.autocrlf=true` deja CRLF en el checkout, aunque **git ya guarda LF en el índice** (verificado: el blob de `HEAD` no tiene CR). Por eso `git add --renormalize .` no produce ningún cambio: no hay nada que renormalizar. El fallo es del checkout, no del repositorio.
- **9 archivos tienen deriva real de Prettier:** `DESIGN.md`, `README.md`, `docs/README.md`, `docs/reviews/diagnostico-salud-2026-11-28.md`, `AdminView.tsx`, `AnotacionesStudentTable.tsx`, `EditCausaModalForm.tsx`, `PlatformView.tsx` y `StudentsPanel.tsx`. Son cambios mecánicos (alineación de tablas markdown y ajuste de atributos JSX), propios de archivos editados sin pasar por Prettier.

El riesgo es el mismo en ambos casos: `lint-staged` ejecuta `prettier --write` en el pre-commit, así que el próximo commit que toque esos archivos mezclará el cambio funcional con líneas no relacionadas, justo en un proyecto donde los diffs se revisan con criterio legal.

**Acción:** `.gitattributes` con `* text=auto eol=lf` para que el checkout entregue LF, más un commit de formato aparte. `--renormalize` no es necesario y conviene no usarlo: no tiene efecto aquí y puede arrastrar cambios sin commitear de otros archivos.

### P3 — Warning `exhaustive-deps` con impacto documental

`src/shared/lib/hooks/useChecklistRegistration.ts:170` omite `causa.id` de las dependencias de `handleStartRegister`, pero la línea 151 lo usa:

```ts
defaultObservations.replaceAll("[N.° de expediente]", causa.id);
```

Si el expediente cambia sin que cambien `causa.bitacora` ni `causa.incidenteId`, el callback conserva el `id` anterior y la observación del hito puede quedar con el **número de otro expediente**. Es de bajo riesgo por la forma en que se monta el modal, pero el dato termina en una constancia.

**Acción:** agregar `causa.id` al array de dependencias y un test que lo cubra.

### P4 — README desactualizado en el puerto

El README indica `http://localhost:3001`; el código usa **3000** (`server/index.ts:32`, `vite.config.ts:83`).

**Acción:** corregir el README (una línea).

### P5 — Cambio sin commitear en `EditCausaModalForm.tsx` (revisado)

12 líneas agregadas / 6 quitadas: seis flags (`comprometeAulaSegura`, `esDenunciaConfidencial`, `identidadReservada`, `monitoreoPedagogico`, `requiereNotificacionSuperintendencia`, `estudianteTieneNEE`) pasan de `values.X` a `values.X ?? causa.X`. La lógica es correcta: preserva el valor persistido cuando el formulario no trae el campo (caso de campos condicionados por rol) y respeta `false` cuando el usuario lo desmarca. **No tiene test de regresión.**

**Acción:** test que verifique que un campo ausente no sobrescribe el valor previo, y commit del lote.

### P6 — Pendientes heredados (no re-verificados en esta pasada)

De `.memory/sesion-actual.md`, siguen abiertos y **no** fueron tocados aquí:

- Advisors de Supabase: 4 funciones con `search_path` mutable, 5/24 `SECURITY DEFINER` ejecutables por `anon`/`authenticated`, protección de contraseñas filtradas desactivada.
- Runbook de auditoría integral 2026-10-22 en estado **NOT READY** (A01–A13).

Además, la memoria registra **1.050 tests / 221 suites** y hoy se midieron **1.033 / 219**: hay una deriva de 17 tests en 2 suites desde la última medición. Conviene confirmar si fue una remoción intencional o tests que dejaron de coincidir con el glob.

---

## 4. Qué no se ejecutó (y por qué)

| Frente                                          | Motivo                                                                                 |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| Playwright E2E (`test:e2e`, `test:e2e:offline`) | Requiere navegadores instalados y app levantada; CI ya los corre.                      |
| Accesibilidad (`test:a11y`)                     | Igual que el anterior (Chromium + servidor).                                           |
| Lighthouse CI                                   | Configurado para runner de CI; en local Windows hay límite EPERM conocido.             |
| `test:db:runbook` (pgTAP)                       | Requiere Docker + Supabase local.                                                      |
| `test:multitenant`, `test:roles`                | Tocan el Supabase **real** en solo-lectura; no se ejecutan sin autorización explícita. |
| `security:secrets` (gitleaks)                   | Herramienta externa no instalada.                                                      |

---

## 5. Próximos pasos sugeridos (en orden)

1. Cerrar el fix de `EditCausaModalForm.tsx` con su test de regresión y commitearlo.
2. Revisar la deriva de tests (1.050 → 1.033) antes de la próxima medición de cobertura.
3. Retomar los pendientes de Supabase (advisors) y el runbook A01–A13.
4. Decidir si CI se queda en Node 22 o sube a la versión que usa el equipo.

---

## 6. Correcciones aplicadas (2026-11-28)

Cada corrección se hizo en un commit propio, con los hooks del repositorio activos y **sin tocar** el cambio pendiente de `EditCausaModalForm.tsx`.

| Commit     | Corrección                                                     | Verificación                                                                         |
| ---------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `0cdfb805` | `causa.id` en las dependencias de `handleStartRegister` + test | El test falla sin el arreglo (`DC-2026-001` en lugar de `DC-2026-002`) y pasa con él |
| `990b7b50` | README: puerto de desarrollo 3001 → 3000                       | —                                                                                    |
| `f34d95cb` | `engines` `>=22 <27` y `.nvmrc` en 22                          | Typecheck y tests siguen verdes en Node 26                                           |
| `200f25ba` | `.gitattributes` con `* text=auto eol=lf`                      | `git check-attr` devuelve `eol: lf`; el working tree queda en LF                     |
| `e0ca5902` | Prettier en los 7 archivos con deriva real                     | `npm run format:check` pasa                                                          |

Los 21 archivos que solo diferían por CRLF se convirtieron en el working tree sin cambiar un byte de contenido: git ya guardaba LF, así que no hubo nada que commitear.

**Estado final verificado:** `typecheck` 0 errores · `lint:code` sin warnings · `format:check` limpio · **1.034/1.034 tests** en 220 suites (las 1.033 previas más el test nuevo) · cobertura 91,52 % líneas / 82,90 % ramas / 91,68 % funciones · `build` OK · `check:bundle` dentro de presupuesto · `npm audit` 0 vulnerabilidades.
