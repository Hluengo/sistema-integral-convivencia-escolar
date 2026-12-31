/** @license SPDX-License-Identifier: Apache-2.0 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  EstadoCausa,
  type Causa,
  type ChecklistItem,
} from "../../../shared/lib/types";
import {
  buildIntegralReportModel,
  formatIntegralDate,
  toIntegralDateKey,
  type BuildIntegralReportInput,
  type IntegralReportAnnotation,
  type IntegralReportStudent,
} from "./integralReportModel";

const ANNOTATION = (
  overrides: Partial<IntegralReportAnnotation> = {},
): IntegralReportAnnotation => ({
  id: "rec-1",
  studentId: "student-1",
  studentName: "Ana Pérez",
  courseName: "7°A",
  date: "2026-07-10T15:30:00.000Z",
  type: "Negativa",
  severity: "Grave",
  description: "Interrumpe la clase de forma reiterada.",
  registeredBy: "Inspectoría",
  ...overrides,
});

const STUDENT = (
  overrides: Partial<IntegralReportStudent> = {},
): IntegralReportStudent => ({
  id: "student-1",
  fullName: "Ana Pérez",
  rut: "12.345.678-9",
  courseId: "course-1",
  courseName: "7°A",
  guardianName: "Marta Pérez",
  ...overrides,
});

const CHECKLIST_ITEM = (
  overrides: Partial<ChecklistItem> = {},
): ChecklistItem => ({
  id: "chk-1",
  label: "Entrevista con el apoderado",
  descripcion: "Registrar entrevista",
  completado: true,
  requeridoPor: "Circular 482",
  fechaCompletado: "2026-07-12",
  registradoPor: "Encargada de convivencia",
  ...overrides,
});

const CAUSA = (overrides: Partial<Causa> = {}): Causa => ({
  id: "DC-2026-001",
  studentId: "student-1",
  estudianteNombre: "Ana Pérez",
  estudianteCurso: "7°A",
  nnaProtectedName: "A.P.",
  runEstudiante: "12.345.678-9",
  fechaApertura: "2026-07-09",
  estadoActual: EstadoCausa.EN_PROCESO_INDAGACION,
  tipoInfraccion: "Grave",
  responsable: "Inspectoría",
  comprometeAulaSegura: false,
  fechaUltimaActualizacion: "2026-07-12",
  observaciones: "",
  bitacora: [],
  checklistDebidoProceso: [],
  ...overrides,
});

const buildInput = (
  overrides: Partial<BuildIntegralReportInput> = {},
): BuildIntegralReportInput => ({
  filters: {},
  generatedAt: new Date("2026-07-20T12:00:00.000Z"),
  institution: { officialName: "Colegio Ejemplo", directorName: "Rosa Díaz" },
  students: [STUDENT()],
  annotations: [ANNOTATION()],
  causas: [CAUSA()],
  observations: "Sin nuevas faltas.",
  privacyMode: false,
  ...overrides,
});

test("integral: calcula KPIs de anotaciones y expedientes", () => {
  const model = buildIntegralReportModel(
    buildInput({
      annotations: [
        ANNOTATION(),
        ANNOTATION({
          id: "rec-2",
          type: "Positiva",
          severity: "Leve",
          description: "Participa en la campaña solidaria.",
        }),
        ANNOTATION({ id: "rec-3", severity: "Muy Grave" }),
      ],
      causas: [
        CAUSA(),
        CAUSA({
          id: "DC-2026-002",
          estadoActual: EstadoCausa.RESOLUCION_EJECUTORIADA,
        }),
      ],
    }),
  );

  assert.equal(model.kpis.annotations.total, 3);
  assert.equal(model.kpis.annotations.byType.Negativa, 2);
  assert.equal(model.kpis.annotations.byType.Positiva, 1);
  assert.equal(model.kpis.annotations.bySeverity.Grave, 1);
  assert.equal(model.kpis.annotations.bySeverity["Muy Grave"], 1);
  assert.equal(model.kpis.causes.total, 2);
  assert.equal(model.kpis.causes.closed, 1);
  assert.equal(model.kpis.causes.open, 1);
});

test("integral: filtra por estudiante y descarta registros de otros", () => {
  const model = buildIntegralReportModel(
    buildInput({
      filters: { studentId: "student-1" },
      students: [STUDENT()],
      annotations: [
        ANNOTATION(),
        ANNOTATION({
          id: "rec-9",
          studentId: "student-2",
          studentName: "Otro",
        }),
      ],
    }),
  );

  assert.equal(model.annotations.length, 1);
  assert.equal(model.scope.kind, "student");
  assert.match(model.scope.label, /Ana Pérez/);
});

test("integral: el alcance por curso conserva solo estudiantes del curso", () => {
  const model = buildIntegralReportModel(
    buildInput({
      filters: { courseId: "course-1" },
      students: [
        STUDENT(),
        STUDENT({
          id: "student-2",
          fullName: "Bruno Soto",
          rut: "9.876.543-2",
          courseId: "course-2",
          courseName: "8°B",
        }),
      ],
      annotations: [
        ANNOTATION(),
        ANNOTATION({
          id: "rec-2",
          studentId: "student-2",
          studentName: "Bruno Soto",
          courseName: "8°B",
        }),
      ],
      causas: [
        CAUSA(),
        CAUSA({
          id: "DC-2026-003",
          studentId: "student-2",
          estudianteNombre: "Bruno Soto",
          estudianteCurso: "8°B",
          runEstudiante: "9.876.543-2",
        }),
      ],
    }),
  );

  assert.equal(model.students.length, 1);
  assert.equal(model.annotations.length, 1);
  assert.equal(model.causes.length, 1);
  assert.equal(model.scope.kind, "course");
  assert.match(model.period.label, /sin filtro de fechas/i);
});

test("integral: aplica rango de fechas a anotaciones y a la actividad de la causa", () => {
  const model = buildIntegralReportModel(
    buildInput({
      filters: { fromDate: "2026-07-11", toDate: "2026-07-31" },
      annotations: [
        ANNOTATION({ date: "2026-07-01T10:00:00.000Z" }),
        ANNOTATION({ id: "rec-2", date: "2026-07-15T10:00:00.000Z" }),
      ],
      causas: [
        CAUSA({
          fechaApertura: "2026-07-02",
          checklistDebidoProceso: [
            CHECKLIST_ITEM({ fechaCompletado: "2026-07-14" }),
          ],
        }),
      ],
    }),
  );

  assert.equal(model.annotations.length, 1);
  assert.equal(model.annotations[0]?.id, "rec-2");
  assert.equal(model.causes.length, 1);
  assert.equal(model.causes[0]?.completedMilestones, 1);
});

test("integral: excluye causas sin actividad dentro del período", () => {
  const model = buildIntegralReportModel(
    buildInput({
      filters: { fromDate: "2026-08-01" },
      causas: [CAUSA({ fechaApertura: "2026-07-02" })],
      annotations: [],
    }),
  );

  assert.equal(model.causes.length, 0);
});

test("integral: arma hitos desde bitácora y checklist sin duplicar registros de hito", () => {
  const model = buildIntegralReportModel(
    buildInput({
      causas: [
        CAUSA({
          bitacora: [
            {
              id: "bit-1",
              fecha: "2026-07-11T09:00:00.000Z",
              tipo: "Entrevista",
              titulo: "Entrevista con apoderada",
              descripcion: "Se acuerda apoyo pedagógico.",
              participantes: ["Ana Pérez", "Marta Pérez"],
            },
            {
              id: "bit-2",
              fecha: "2026-07-12T09:00:00.000Z",
              tipo: "Otro",
              titulo: "Registro de Hito: Entrevista con el apoderado",
              descripcion: "Duplicado automático",
              participantes: [],
            },
          ],
          checklistDebidoProceso: [
            CHECKLIST_ITEM(),
            CHECKLIST_ITEM({
              id: "chk-2",
              label: "Aplicar medida formativa",
              fechaCompletado: "2026-07-18",
            }),
          ],
        }),
      ],
    }),
  );

  const milestones = model.causes[0]?.milestones ?? [];
  assert.equal(milestones.length, 3);
  assert.deepEqual(
    milestones.map((milestone) => milestone.category),
    ["Entrevista", "Entrevista", "Medida"],
  );
  assert.equal(model.causes[0]?.completedMilestones, 2);
  assert.deepEqual(model.causes[0]?.measures, ["Aplicar medida formativa"]);
});

test("integral: enmascara identidades cuando el modo privacidad está activo", () => {
  const model = buildIntegralReportModel(buildInput({ privacyMode: true }));

  assert.notEqual(model.students[0]?.fullName, "Ana Pérez");
  assert.match(model.students[0]?.fullName ?? "", /•/);
  assert.notEqual(model.students[0]?.rut, "12.345.678-9");
  assert.equal(model.privacyMode, true);
});

test("integral: conserva el nombre real cuando el modo privacidad está apagado", () => {
  const model = buildIntegralReportModel(buildInput());

  assert.equal(model.students[0]?.fullName, "Ana Pérez");
  assert.equal(model.students[0]?.rut, "12.345.678-9");
  assert.equal(model.institution.officialName, "Colegio Ejemplo");
});

test("integral: normaliza fechas sin corrimiento de día en Chile", () => {
  assert.equal(toIntegralDateKey("2026-07-10"), "2026-07-10");
  assert.equal(toIntegralDateKey("2026-07-10T02:30:00.000Z"), "2026-07-09");
  assert.equal(formatIntegralDate("2026-07-10"), "10-07-2026");
  assert.equal(formatIntegralDate(null), "—");
});
