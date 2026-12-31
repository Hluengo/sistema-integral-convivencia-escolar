# Deploy

## Vercel

El proyecto está configurado para deploy en Vercel con `vercel.json`.

```bash
# Login
npx vercel login

# Preview
npx vercel

# Producción
npx vercel --prod
```

### Variables de Entorno en Vercel

Agregar en Vercel Dashboard > Project Settings > Environment Variables:

| Variable                                 | Valor                                                                |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`                      | URL del proyecto Supabase                                            |
| `VITE_SUPABASE_ANON_KEY`                 | Anon key pública (compatibilidad)                                    |
| `VITE_SUPABASE_PUBLISHABLE_KEY`          | Publishable key pública                                              |
| `SUPABASE_JWT_SECRET`                    | JWT secret de Supabase                                               |
| `SUPABASE_SERVICE_ROLE_KEY`              | Service role key                                                     |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN`  | Inyectadas por Upstash for Redis (Marketplace de Vercel); preferidas para rate limit distribuido |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Alternativa nativa soportada por el servidor; sin ningún par el límite es por instancia |
| `ALLOWED_ORIGINS`                        | Orígenes CORS permitidos, separados por coma                         |
| `GEMINI_API_KEY`                         | Gemini API key pospago para informes, auditorías y documentos        |
| `OPENROUTER_API_KEY`                     | OpenRouter API key para asesoría legal breve                         |
| `LEGAL_DRAFT_MODEL`                      | Modelo Gemini para borradores legales (opcional)                     |
| `VITE_APP_MEMBERSHIPS_ENABLED`           | **Obligatorio en producción**: `true` (el arranque falla si no está) |
| `VITE_APP_MEMBERSHIPS_ENFORCED`          | **Obligatorio en producción**: `true`, rechaza acceso sin membresía activa |
| `VITE_SENTRY_DSN`                        | (opcional) Error tracking                                            |
| `VITE_POSTHOG_KEY` / `VITE_POSTHOG_HOST` | (opcional) Analytics                                                 |

### Pre-deploy Checklist

1. `npm run lint` - 0 errores
2. `npm run test:coverage` - todas las pruebas, cobertura mínima de 80%
3. `npm run build`
4. Aplicar migraciones SQL antes de desplegar el frontend/serverless
5. En producción son obligatorias `VITE_APP_MEMBERSHIPS_ENABLED=true` y `VITE_APP_MEMBERSHIPS_ENFORCED=true`; el servidor no arranca sin ambas (verificar primero el backfill de membresías). Mantener ambas también en Preview y Development para paridad de validación
6. Verificar RLS policies activas
7. Verificar que el recurso Upstash for Redis (Marketplace de Vercel, plan Free) siga conectado al proyecto: inyecta `KV_REST_API_URL` y `KV_REST_API_TOKEN` en Production, Preview y Development; el servidor también acepta `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`. Sin credenciales solo hay advertencia y límite en memoria por instancia

## Supabase Migrations

Las migraciones están en `supabase/migrations/`:

- `20260717001_add_tenant_rls.sql` — Multi-tenant: tabla `tenants`, columnas `tenant_id`, RLS
- `20260717002_jwt_tenant_claim.sql` — Sincronización JWT tenant_id
- `20260717003_performance_indexes.sql` - Índices compuestos
- `20261017221534_audit_events_hash_chain.sql` - cadena de integridad de auditoría
- `20261017221547_restrict_audit_hash_functions.sql` - ejecución restringida a `service_role`

Aplicar migraciones vía Management API:

```bash
curl -X POST https://api.supabase.com/v1/projects/{ref}/sql \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d "{\"query\": \"$(cat migracion.sql | tr '\n' ' ')\"}"
```

O usando Supabase CLI:

```bash
supabase db push
```
