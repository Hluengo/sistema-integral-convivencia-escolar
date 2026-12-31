/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  getSupabaseAdminClient,
  hasSupabaseAdminConfig,
  readSupabaseServiceKey,
  readSupabaseUrl,
  readSupabaseUserKey,
} from "./supabaseAdmin";

const MANAGED_KEYS = [
  "VITE_SUPABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_KEY",
  "VITE_SUPABASE_ANON_KEY",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
] as const;

let previous: Record<string, string | undefined> = {};

beforeEach(() => {
  previous = {};
  for (const key of MANAGED_KEYS) {
    previous[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of MANAGED_KEYS) {
    const value = previous[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("supabaseAdmin", () => {
  it("sin entorno no hay configuración administrativa", () => {
    assert.equal(readSupabaseUrl(), "");
    assert.equal(readSupabaseServiceKey(), "");
    assert.equal(hasSupabaseAdminConfig(), false);
    assert.throws(() => getSupabaseAdminClient(), /no configurado/);
  });

  it("acepta los alias históricos de la service role key", () => {
    process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_KEY = "legacy-key";
    assert.equal(readSupabaseServiceKey(), "legacy-key");
    assert.equal(hasSupabaseAdminConfig(), true);

    delete process.env.SUPABASE_SERVICE_KEY;
    process.env.SUPABASE_SECRET_KEY = "secret-key";
    assert.equal(readSupabaseServiceKey(), "secret-key");
  });

  it("prioriza la service role key sobre la publicable", () => {
    process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "publishable-key";
    assert.equal(readSupabaseServiceKey(), "service-key");
    assert.equal(readSupabaseUserKey(), "publishable-key");
  });

  it("sin service key exige el fallback explícito de usuario", () => {
    process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "publishable-key";
    assert.throws(() => getSupabaseAdminClient(), /no configurado/);
    assert.doesNotThrow(() =>
      getSupabaseAdminClient({
        authToken: "user-token",
        allowUserScopedFallback: true,
      }),
    );
  });
});
