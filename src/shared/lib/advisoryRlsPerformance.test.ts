/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const root = resolve(process.cwd());
const migrationPath =
  "supabase/migrations/20261222123429_fix_advisor_rls_and_fk_indexes.sql";
const migration = readFileSync(resolve(root, migrationPath), "utf8");
const catalogTest = readFileSync(
  resolve(root, "supabase/tests/advisory_rls_performance.sql"),
  "utf8",
);

const expectedIndexes: Array<[string, string, string]> = [
  [
    "bulk_pdf_import_claims",
    "course_id",
    "idx_bulk_pdf_import_claims_course_id",
  ],
  ["causas", "incidente_id", "idx_causas_incidente_id"],
  [
    "checklist_progress_entries",
    "incidente_id",
    "idx_checklist_progress_entries_incidente_id",
  ],
  ["expediente_documents", "causa_id", "idx_expediente_documents_causa_id"],
  ["expediente_documents", "event_id", "idx_expediente_documents_event_id"],
  ["expediente_documents", "hecho_id", "idx_expediente_documents_hecho_id"],
  [
    "expediente_documents",
    "incidente_id",
    "idx_expediente_documents_incidente_id",
  ],
  [
    "expediente_documents",
    "incorporated_by",
    "idx_expediente_documents_incorporated_by",
  ],
  [
    "expediente_documents",
    "invalidated_by",
    "idx_expediente_documents_invalidated_by",
  ],
  ["expediente_events", "causa_id", "idx_expediente_events_causa_id"],
  ["expediente_events", "hecho_id", "idx_expediente_events_hecho_id"],
  ["expediente_events", "incidente_id", "idx_expediente_events_incidente_id"],
  [
    "expediente_events",
    "previous_event_id",
    "idx_expediente_events_previous_event_id",
  ],
  ["expediente_events", "recorded_by", "idx_expediente_events_recorded_by"],
  ["gmail_imports", "reviewed_by", "idx_gmail_imports_reviewed_by"],
  ["hecho_evidencias", "causa_id", "idx_hecho_evidencias_causa_id"],
  ["hechos", "causa_id", "idx_hechos_causa_id"],
  ["hechos", "incidente_id", "idx_hechos_incidente_id"],
  ["incidentes", "tenant_id", "idx_incidentes_tenant_id"],
  ["makeup_exams", "created_by", "idx_makeup_exams_created_by"],
  ["makeup_exams", "source_absence_id", "idx_makeup_exams_source_absence_id"],
  ["makeup_exams", "student_id", "idx_makeup_exams_student_id"],
  ["makeup_exams", "test_id", "idx_makeup_exams_test_id"],
  ["makeup_exams", "updated_by", "idx_makeup_exams_updated_by"],
  ["reconsideraciones", "causa_id", "idx_reconsideraciones_causa_id"],
  ["reconsideraciones", "incidente_id", "idx_reconsideraciones_incidente_id"],
  ["seguimiento_planes", "causa_id", "idx_seguimiento_planes_causa_id"],
  ["seguimiento_planes", "incidente_id", "idx_seguimiento_planes_incidente_id"],
];

describe("correcciones de advisors RLS y performance", () => {
  it("crea los 28 índices de soporte para FKs públicas sin índice", () => {
    assert.equal(expectedIndexes.length, 28);

    for (const [table, column, indexName] of expectedIndexes) {
      assert.match(
        migration,
        new RegExp(
          `create index if not exists ${indexName}\\s+on public\\.${table} \\(${column}\\);`,
          "i",
        ),
        `Falta el índice ${indexName} para ${table}(${column})`,
      );
    }
  });

  it("reescribe las dos políticas de incidente_creation_requests con initplan", () => {
    for (const policyName of [
      "incidente_requests_select",
      "incidente_requests_insert",
    ]) {
      assert.match(
        migration,
        new RegExp(
          `drop policy if exists ${policyName}\\s+on public\\.incidente_creation_requests;`,
          "i",
        ),
      );
      assert.match(
        migration,
        new RegExp(
          `create policy ${policyName}\\s+on public\\.incidente_creation_requests`,
          "i",
        ),
      );
    }

    assert.doesNotMatch(migration, /actor_user_id\s*=\s*auth\.uid\(\)/i);
    assert.equal(
      migration.match(/actor_user_id\s*=\s*\(select auth\.uid\(\)\)/gi)?.length,
      2,
    );
  });

  it("divide teachers_write para eliminar la política SELECT duplicada", () => {
    assert.match(
      migration,
      /drop policy if exists teachers_write on public\.teachers;/i,
    );

    for (const policyName of [
      "teachers_insert",
      "teachers_update",
      "teachers_delete",
    ]) {
      assert.match(
        migration,
        new RegExp(`create policy ${policyName} on public\\.teachers`, "i"),
      );
    }

    assert.doesNotMatch(migration, /create policy teachers_write/i);
  });

  it("la prueba de catálogo cubre FKs, initplan y políticas duplicadas", () => {
    assert.match(catalogTest, /FKs públicas sin índice de soporte/);
    assert.match(
      catalogTest,
      /Políticas de incidente_creation_requests con auth\.uid\(\) directo/,
    );
    assert.match(catalogTest, /Políticas permisivas SELECT\/ALL en teachers/);
    assert.match(catalogTest, /Políticas de escritura de teachers/);
  });
});
