/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const migration = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/20270101000000_add_academic_year_scoped_read_rpcs.sql",
  ),
  "utf8",
);

const yearScopedFunctions = [
  "get_student_annotation_summary_for_year",
  "get_student_annotation_summary_page_for_year",
  "get_annotation_stage_counts_for_year",
  "get_teacher_annotation_ranking_for_year",
  "get_student_annotation_ranking_for_year",
  "get_course_carta_ranking_for_year",
];

describe("academic-year RPC migration", () => {
  it("keeps every selected-year RPC tenant-scoped and inaccessible to anon", () => {
    for (const functionName of yearScopedFunctions) {
      assert.match(
        migration,
        new RegExp(`create or replace function public\\.${functionName}\\(`),
      );
      const functionStart = migration.indexOf(
        `create or replace function public.${functionName}(`,
      );
      const bodyStart = migration.indexOf("as $$", functionStart);
      const bodyEnd = migration.indexOf("$$;", bodyStart);
      const functionDefinition = migration.slice(functionStart, bodyEnd);
      assert.match(functionDefinition, /security definer/i);
      assert.match(functionDefinition, /set search_path = public, pg_temp/i);
      assert.match(functionDefinition, /current_tenant_id\(\)/);
      assert.match(functionDefinition, /tenant_id = v_tenant_id/);
      assert.match(
        migration,
        new RegExp(
          `revoke all on function public\\.${functionName}\\([^\\n]+\\) from public, anon;`,
        ),
      );
      assert.match(
        migration,
        new RegExp(
          `grant execute on function public\\.${functionName}\\([^\\n]+\\) to authenticated, service_role;`,
        ),
      );
    }

    assert.equal((migration.match(/current_tenant_id\(\)/g) ?? []).length, 6);
    assert.equal(
      (migration.match(/v_tenant_id/g) ?? []).length >
        yearScopedFunctions.length,
      true,
    );
  });

  it("uses the March-to-January half-open interval for dated annotation records", () => {
    assert.equal(
      (migration.match(/make_timestamptz\(p_school_year, 3, 1/g) ?? []).length,
      4,
    );
    assert.equal(
      (migration.match(/make_timestamptz\(p_school_year \+ 1, 1, 1/g) ?? [])
        .length,
      4,
    );
    assert.match(migration, /coalesce\(d\.annotation_date,/);
    assert.match(migration, /ce\.created_at < v_end/);
    assert.match(migration, /annulled\.event_type = 'annulled'/);
    assert.match(migration, /annulled_later\.created_at >= v_end/);
    assert.match(
      migration,
      /coalesce\(c\.school_year, extract\(year from c\.emission_date\)::integer\) = p_school_year/,
    );
  });
});
