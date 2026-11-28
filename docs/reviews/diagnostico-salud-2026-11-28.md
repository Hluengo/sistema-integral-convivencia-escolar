# Diagnóstico de salud del repositorio — Sistema Integral de Convivencia Escolar

> **Fecha:** 2026-11-28
> **Rama:** `master` (`396db67f feat(reportes): separar informes y orientar decisiones`), con 1 archivo modificado sin commitear
> **Entorno local:** Windows, Node **v26.5.0**, npm 11.17.0 (sin nvm/fnm/volta)
> **CI de referencia:** `.github/workflows/ci.yml`, Node **22**
> **Alcance:** typecheck, lint, tests+cobertura, build, presupuesto de bundle, auditoría de dependencias, formato, y prueba de humo de la app (dev y producción)
> **Método:** ejecución real de los comandos del proyecto. Sin escrituras en Supabase, sin commit, sin deploy.

---

## 1. Resumen ejecutivo

| Frente | Comando | Resultado | Veredicto |
|---|---|---|---|
| Tipos | `npm run typecheck` | 0 errores (`strict: true`) | ✅ |
| Lint | `npm run lint:code` | 0 errores, **1 warning** | ✅ |
| Tests | `npm run test:coverage` | **1.033/1.033**, 219 suites, 44,5 s | ✅ |
| Cobertura | (mismo comando) | líneas **91,37 %** · ramas 82,92 % · funciones 91,76 % (umbral 80 %) | ✅ |
| Build | `npm run build` | 2.291 módulos, 1,76 s; `server.cjs` 227,3 kB; `api/index.js` 222,3 kB | ✅ |
| Presupuesto JS | `npm run check:bundle` | inicial 771,6 kB/972,8 kB (79 %) · total 2,17 MB/3,15 MB (69 %) | ✅ |
| Dependencias | `npm audit --omit=dev` | 0 vulnerabilidades | ✅ |
| Formato | `npm run format:check` | **29 archivos** con CRLF | ⚠️ |
| Humo dev | `PORT=3999 npm run dev` | 200, cliente Vite inyectado, `#root` presente | ✅ |
| Humo prod | `NODE_ENV=production node dist/server.cjs` | 200, `/api/health` 200, `/api/admin/institution` 401, CSP + HSTS + nosniff | ✅ |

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

### P2 — `format:check` falla por fin de línea CRLF (29 archivos)

`npm run format:check` reporta 29 archivos. Verificado con `git diff --ignore-cr-at-eol`: **la diferencia es solo CRLF**, el contenido ya está formateado. No existe `.gitattributes` ni `endOfLine` configurado, y `lint-staged` ejecuta `prettier --write` en el pre-commit: al commitear cualquiera de esos 29 archivos, Prettier lo reescribirá con LF y el diff se inflará con líneas no relacionadas (ruido que dificulta la revisión de cambios legales).

**Acción:** `git add --renormalize .` + `.gitattributes` con `* text=auto eol=lf` (o `endOfLine: "auto"` en un `.prettierrc`), y luego un commit único de normalización.

### P3 — Warning `exhaustive-deps` con impacto documental

`src/shared/lib/hooks/useChecklistRegistration.ts:170` omite `causa.id` de las dependencias de `handleStartRegister`, pero la línea 151 lo usa:

```ts
defaultObservations.replaceAll("[N.° de expediente]", causa.id)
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

| Frente | Motivo |
|---|---|
| Playwright E2E (`test:e2e`, `test:e2e:offline`) | Requiere navegadores instalados y app levantada; CI ya los corre. |
| Accesibilidad (`test:a11y`) | Igual que el anterior (Chromium + servidor). |
| Lighthouse CI | Configurado para runner de CI; en local Windows hay límite EPERM conocido. |
| `test:db:runbook` (pgTAP) | Requiere Docker + Supabase local. |
| `test:multitenant`, `test:roles` | Tocan el Supabase **real** en solo-lectura; no se ejecutan sin autorización explícita. |
| `security:secrets` (gitleaks) | Herramienta externa no instalada. |

---

## 5. Próximos pasos sugeridos (en orden)

1. Alinear Node: `engines` + `.nvmrc` o subir CI a 26 (decisión del equipo).
2. Normalizar fin de línea (`.gitattributes` + `--renormalize`) y commitear aparte, sin mezclar con cambios funcionales.
3. Cerrar el fix de `EditCausaModalForm.tsx` con su test de regresión.
4. Corregir el warning de `useChecklistRegistration` (una línea).
5. Corregir el puerto en el README.
6. Revisar la deriva de tests (1.050 → 1.033).
7. Después de eso, retomar los pendientes de Supabase y el runbook A01–A13.
