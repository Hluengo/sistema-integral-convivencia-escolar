/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const root = resolve(process.cwd());
const migration = readFileSync(
  resolve(
    root,
    "supabase/migrations/20261222112029_revoke_anon_least_privilege.sql",
  ),
  "utf8",
);
const catalogTest = readFileSync(
  resolve(root, "supabase/tests/anon_least_privilege.sql"),
  "utf8",
);

describe("least privilege de anon", () => {
  it("la migración revoca tablas, secuencias y funciones de anon", () => {
    assert.match(
      migration,
      /REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;/i,
    );
    assert.match(
      migration,
      /REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;/i,
    );
    assert.match(
      migration,
      /REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;/i,
    );
  });

  it("revoca los default privileges del rol de migraciones", () => {
    for (const objectType of ["TABLES", "SEQUENCES", "FUNCTIONS"]) {
      assert.match(
        migration,
        new RegExp(
          `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\\s+REVOKE ALL ON ${objectType} FROM anon;`,
          "i",
        ),
      );
    }
  });

  it("la prueba de catálogo cubre grants, SECURITY DEFINER, search_path y default ACL", () => {
    assert.match(catalogTest, /Tablas públicas con privilegios para anon/);
    assert.match(catalogTest, /Secuencias públicas con privilegios para anon/);
    assert.match(catalogTest, /RPC SECURITY DEFINER ejecutables por anon/);
    assert.match(
      catalogTest,
      /Funciones SECURITY DEFINER sin search_path fijo/,
    );
    assert.match(catalogTest, /pg_default_acl/);
  });
});
