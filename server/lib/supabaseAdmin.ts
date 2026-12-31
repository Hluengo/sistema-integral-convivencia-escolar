/** @license SPDX-License-Identifier: Apache-2.0 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase administrativo compartido por las rutas del servidor.
 *
 * Antes cada ruta (`admin`, `institution`, `notificaciones`, `platform`,
 * `usage`, `disciplinaryPdfAnalysis`) construía su propio cliente con ligeras
 * variaciones de nombres de variables y opciones de auth. Esto permitía que una
 * ruta aceptara una key que otra ignoraba. Aquí se centraliza la lectura de
 * entorno y la configuración del cliente.
 */

export interface SupabaseAdminClientOptions {
  /**
   * Token del usuario para clientes con scope de usuario. Si hay service key,
   * se ignora: el service role siempre gana.
   */
  authToken?: string;
  /**
   * Permite usar la key pública con el token del usuario cuando no hay
   * service key configurada. Solo para rutas que operan con RLS y contexto de
   * usuario (por ejemplo, análisis de PDF). Nunca para operaciones de admin.
   */
  allowUserScopedFallback?: boolean;
}

export function readSupabaseUrl(): string {
  return process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
}

/** Service role key, aceptando los alias históricos usados en despliegues. */
export function readSupabaseServiceKey(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_KEY ??
    ""
  );
}

export function readSupabaseUserKey(): string {
  return (
    process.env.VITE_SUPABASE_ANON_KEY ??
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    ""
  );
}

/** true si hay URL y service role key configuradas. */
export function hasSupabaseAdminConfig(): boolean {
  return Boolean(readSupabaseUrl() && readSupabaseServiceKey());
}

/**
 * Construye un cliente administrativo (service role).
 *
 * @throws Error si falta la URL o la key, salvo que `allowUserScopedFallback`
 * esté activo y exista un token de usuario con key pública disponible.
 */
export function getSupabaseAdminClient(
  options: SupabaseAdminClientOptions = {},
): SupabaseClient {
  const url = readSupabaseUrl();
  const serviceKey = readSupabaseServiceKey();
  const userScopedKey = options.allowUserScopedFallback
    ? readSupabaseUserKey()
    : "";
  const key = serviceKey || userScopedKey;

  if (!url || !key) {
    throw new Error("Supabase administrativo no configurado.");
  }

  const headers =
    !serviceKey && options.authToken
      ? { Authorization: `Bearer ${options.authToken}` }
      : undefined;

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: headers ? { headers } : undefined,
  });
}
