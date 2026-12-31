/** @license SPDX-License-Identifier: Apache-2.0 */

import test from "node:test";
import assert from "node:assert/strict";
import { EstadoCausa, type Causa } from "../../../shared/lib/types";
import { buildIntegralReportModel } from "./integralReportModel";
import {
  buildIntegralReportFileName,
  buildIntegralReportHtml,
  escapeHtml,
} from "./integralReportHtml";
import { buildIntegralReportDocumentXml } from "./integralReportDocx";

const causa: Causa = {
  id: "DC-2026-048",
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
  bitacora: [
    {
      id: "bit-1",
      fecha: "2026-07-11T09:00:00.000Z",
      tipo: "Entrevista",
      titulo: "Entrevista con apoderada",
      descripcion: "Se acuerda apoyo pedagógico.",
      participantes: ["Ana Pérez", "Marta Pérez"],
    },
  ],
  checklistDebidoProceso: [],
};

const model = buildIntegralReportModel({
  filters: {
    courseId: "course-1",
    fromDate: "2026-07-01",
    toDate: "2026-07-31",
  },
  generatedAt: new Date("2026-07-20T12:00:00.000Z"),
  institution: {
    officialName: "Colegio Ejemplo <script>alert(1)</script>",
    rut: "76.543.210-K",
    commune: "Providencia",
    directorName: "Rosa Díaz",
    logoUrl: null,
  },
  students: [
    {
      id: "student-1",
      fullName: "Ana Pérez",
      rut: "12.345.678-9",
      courseId: "course-1",
      courseName: "7°A",
      guardianName: "Marta Pérez",
    },
  ],
  annotations: [
    {
      id: "rec-1",
      studentId: "student-1",
      studentName: "Ana Pérez",
      courseName: "7°A",
      date: "2026-07-10T15:30:00.000Z",
      type: "Negativa",
      severity: "Grave",
      description: "Interrumpe la clase & no respeta indicaciones.",
      registeredBy: "Inspectoría",
    },
  ],
  causas: [causa],
  observations: "Se observa mejora sostenida.\nSin nuevas faltas.",
  privacyMode: false,
});

test("integral HTML: escapa HTML y arma las cuatro secciones", () => {
  const html = buildIntegralReportHtml(model);

  assert.ok(html.startsWith("<!doctype html>"));
  assert.ok(
    html.includes("Colegio Ejemplo &lt;script&gt;alert(1)&lt;/script&gt;"),
  );
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(
    html.includes("Interrumpe la clase &amp; no respeta indicaciones."),
  );
  assert.ok(html.includes("1. Resumen ejecutivo"));
  assert.ok(html.includes("2. Detalle cronológico de anotaciones"));
  assert.ok(html.includes("3. Seguimiento de causas y debido proceso"));
  assert.ok(html.includes("4. Observaciones y cierre"));
  assert.ok(html.includes("DC-2026-048"));
  assert.ok(html.includes("Entrevista con apoderada"));
  assert.ok(html.includes("Se observa mejora sostenida."));
  assert.ok(html.includes("Circul"));
  assert.ok(html.includes("@page { size: A4"));
});

test("integral HTML: escapeHtml neutraliza comillas y etiquetas", () => {
  assert.equal(
    escapeHtml('<a href="x">Tom & Jerry\'s</a>'),
    "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;",
  );
  assert.equal(escapeHtml(null), "");
});

test("integral HTML: nombre de archivo estable por alcance y fecha", () => {
  assert.match(
    buildIntegralReportFileName(model, "docx"),
    /^informe-integral-convivencia-7_a-20260720\.docx$/,
  );
});

test("integral DOCX: genera OOXML con tablas y contenido escapado", () => {
  const xml = buildIntegralReportDocumentXml(model);

  assert.ok(
    xml.includes(
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">',
    ),
  );
  assert.ok(xml.includes("<w:tbl>"));
  assert.ok(xml.includes("<w:tblBorders>"));
  assert.ok(
    xml.includes("Colegio Ejemplo &lt;script&gt;alert(1)&lt;/script&gt;"),
  );
  assert.ok(!xml.includes("<script>"));
  assert.ok(xml.includes("Resumen ejecutivo"));
  assert.ok(xml.includes("DC-2026-048"));
  assert.ok(xml.includes("<w:sectPr>"));
});
