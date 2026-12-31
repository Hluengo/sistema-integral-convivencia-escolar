/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { ensureRuntimeConfig } from "./runtime";

const MANAGED_KEYS = [
  "NODE_ENV",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_JWT_SECRET",
  "E2E_USE_JWT_CLAIMS",
  "VITE_APP_MEMBERSHIPS_ENABLED",
  "VITE_APP_MEMBERSHIPS_ENFORCED",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
] as const;

let previous: Record<string, string | undefined> = {};

function setProductionBaseline(): void {
  process.env.NODE_ENV = "production";
  process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "publishable-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
  process.env.SUPABASE_JWT_SECRET = "jwt-secret";
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
  process.env.UPSTASH_REDIS_REST_TOKEN = "redis-token";
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  delete process.env.E2E_USE_JWT_CLAIMS;
  process.env.VITE_APP_MEMBERSHIPS_ENABLED = "true";
  process.env.VITE_APP_MEMBERSHIPS_ENFORCED = "true";
}

beforeEach(() => {
  previous = {};
  for (const key of MANAGED_KEYS) previous[key] = process.env[key];
  setProductionBaseline();
});

afterEach(() => {
  for (const key of MANAGED_KEYS) {
    const value = previous[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("ensureRuntimeConfig", () => {
  it("rechaza E2E_USE_JWT_CLAIMS en producción", () => {
    process.env.E2E_USE_JWT_CLAIMS = "true";

    assert.throws(
      () => ensureRuntimeConfig(),
      /E2E_USE_JWT_CLAIMS no puede estar activo en producción/,
    );
  });

  it("permite E2E_USE_JWT_CLAIMS fuera de producción", () => {
    process.env.NODE_ENV = "development";
    process.env.E2E_USE_JWT_CLAIMS = "true";

    assert.doesNotThrow(() => ensureRuntimeConfig());
  });

  it("rechaza membresías habilitado sin enforcement en producción", () => {
    process.env.VITE_APP_MEMBERSHIPS_ENABLED = "true";
    process.env.VITE_APP_MEMBERSHIPS_ENFORCED = "false";

    assert.throws(
      () => ensureRuntimeConfig(),
      /VITE_APP_MEMBERSHIPS_ENABLED=true y VITE_APP_MEMBERSHIPS_ENFORCED=true/,
    );
  });

  it("rechaza membresías deshabilitado en producción", () => {
    delete process.env.VITE_APP_MEMBERSHIPS_ENABLED;
    delete process.env.VITE_APP_MEMBERSHIPS_ENFORCED;

    assert.throws(
      () => ensureRuntimeConfig(),
      /VITE_APP_MEMBERSHIPS_ENABLED=true y VITE_APP_MEMBERSHIPS_ENFORCED=true/,
    );
  });

  it("arranca en producción cuando membresías está enforced", () => {
    assert.doesNotThrow(() => ensureRuntimeConfig());
  });

  it("acepta KV_REST_API_URL/TOKEN del Marketplace como Upstash", () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.KV_REST_API_URL = "https://kv.example";
    process.env.KV_REST_API_TOKEN = "kv-token";
    const warnings: string[] = [];
    const originalWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(" "));
    };
    try {
      ensureRuntimeConfig();
    } finally {
      console.warn = originalWarn;
    }

    assert.equal(
      warnings.some((line) => line.includes("[rate-limit]")),
      false,
    );
  });

  it("advierte si no hay Upstash ni KV configurados", () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    const warnings: string[] = [];
    const originalWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(" "));
    };
    try {
      ensureRuntimeConfig();
    } finally {
      console.warn = originalWarn;
    }

    assert.equal(
      warnings.some((line) => line.includes("[rate-limit]")),
      true,
    );
  });
});
