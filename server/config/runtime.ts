/** @license SPDX-License-Identifier: Apache-2.0 */

export function ensureJwtConfig(): void {
  if (process.env.NODE_ENV !== "production") return;
  const hasLegacy = Boolean(process.env.SUPABASE_JWT_SECRET?.trim());
  const hasSupabase = Boolean(process.env.VITE_SUPABASE_URL?.trim());
  if (!hasLegacy && !hasSupabase) {
    throw new Error(
      "Missing SUPABASE_JWT_SECRET and VITE_SUPABASE_URL (no JWKS). Aborting startup to avoid running with degraded JWT verification.",
    );
  }
  if (!hasLegacy) {
    console.warn(
      "[jwt] SUPABASE_JWT_SECRET no configurado: se usará JWKS y fallback a Supabase API.",
    );
  }
}

export function ensureRuntimeConfig(): void {
  if (process.env.NODE_ENV !== "production") return;
  const missing: string[] = [];
  if (!process.env.VITE_SUPABASE_URL?.trim()) missing.push("VITE_SUPABASE_URL");
  if (
    !(
      process.env.VITE_SUPABASE_ANON_KEY ??
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    )?.trim()
  ) {
    missing.push("VITE_SUPABASE_PUBLISHABLE_KEY");
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    missing.push("SUPABASE_SERVICE_ROLE_KEY");
  }
  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno obligatorias: ${missing.join(", ")}. Aborting startup.`,
    );
  }
  // Upstash es opcional: sin él el rate limit queda en memoria por instancia,
  // pero la app sigue operativa. Antes abortaba el arranque y tumbaba toda la API.
  const redisUrl =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim();
  const redisToken =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim();
  if (!redisUrl || !redisToken) {
    console.warn(
      "[rate-limit] Upstash no configurado: el rate limit no se comparte entre instancias en producción.",
    );
  }
  if (process.env.E2E_USE_JWT_CLAIMS === "true") {
    throw new Error(
      "E2E_USE_JWT_CLAIMS no puede estar activo en producción: desactiva el bypass de perfiles antes de desplegar.",
    );
  }
  if (
    process.env.VITE_APP_MEMBERSHIPS_ENABLED !== "true" ||
    process.env.VITE_APP_MEMBERSHIPS_ENFORCED !== "true"
  ) {
    throw new Error(
      "En producción se exige VITE_APP_MEMBERSHIPS_ENABLED=true y VITE_APP_MEMBERSHIPS_ENFORCED=true para evitar el fallback por rol de perfil.",
    );
  }
  ensureJwtConfig();
}
