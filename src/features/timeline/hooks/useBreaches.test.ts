/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeBreaches } from "./useBreaches";
import type {
  Causa,
  ChecklistItem,
  EstadoCausa,
  TipoInfraccion,
} from "@/shared/lib/types";

function makeChecklist(
  overrides: Array<{ id: string; completado: boolean }>,
): ChecklistItem[] {
  return overrides.map((o) => ({
    id: o.id,
    label: o.id,
    descripcion: "Item de debido proceso",
    completado: o.completado,
    requeridoPor: "Circular 482" as const,
  }));
}

const TEST_TODAY = "2026-08-15";

function computeTestBreaches(causa: Causa): string[] {
  return computeBreaches(causa, TEST_TODAY);
}

function makeCausa(overrides: Partial<Causa> = {}): Causa {
  return {
    id: "DC-2026-001",
    estudianteNombre: "Estudiante",
    estudianteCurso: "8° Básico A",
    nnaProtectedName: "E.P.",
    runEstudiante: "23.456.789-K",
    fechaApertura: "2026-08-01",
    estadoActual: "Recepción de Denuncia" as EstadoCausa,
    tipoInfraccion: "Leve" as TipoInfraccion,
    responsable: "Inspectoría",
    comprometeAulaSegura: false,
    fechaUltimaActualizacion: "2026-08-01",
    observaciones: "",
    bitacora: [],
    checklistDebidoProceso: makeChecklist([]),
    ...overrides,
  };
}

describe("computeBreaches", () => {
  it("retorna vacío para una causa sin brechas", () => {
    const causa = makeCausa();
    assert.deepEqual(computeTestBreaches(causa), []);
  });

  it("recuerda revisar el resguardo para falta grave en fase avanzada", () => {
    const causa = makeCausa({
      tipoInfraccion: "Grave",
      estadoActual: "En Proceso de Indagación" as EstadoCausa,
    });
    const breaches = computeTestBreaches(causa);
    assert.ok(breaches.some((b) => b.includes("Revisión de resguardo")));
    assert.ok(breaches.some((b) => b.includes("falta Grave")));
  });

  it("la recopilación de evidencias no acredita una medida de resguardo", () => {
    const causa = makeCausa({
      tipoInfraccion: "Gravísima",
      estadoActual: "En Proceso de Indagación" as EstadoCausa,
      checklistDebidoProceso: makeChecklist([
        { id: "chk_inv_2", completado: true },
      ]),
    });
    assert.ok(
      computeTestBreaches(causa).some((b) =>
        b.includes("recopilación de evidencias no acredita"),
      ),
    );
  });

  it("no alerta resguardo en fase de recepción", () => {
    const causa = makeCausa({ tipoInfraccion: "Grave" });
    assert.ok(
      !computeTestBreaches(causa).some((b) =>
        b.includes("Revisión de resguardo"),
      ),
    );
  });

  it("alerta socioemocional para alta complejidad en seguimiento sin chk_seg_1", () => {
    const causa = makeCausa({
      tipoInfraccion: "Muy Grave",
      estadoActual: "En Proceso de Seguimiento" as EstadoCausa,
    });
    assert.ok(
      computeTestBreaches(causa).some((b) =>
        b.includes("Alerta Socioemocional"),
      ),
    );
  });

  it("no alerta socioemocional si chk_seg_1 está completado", () => {
    const causa = makeCausa({
      tipoInfraccion: "Gravísima",
      estadoActual: "En Proceso de Seguimiento" as EstadoCausa,
      checklistDebidoProceso: makeChecklist([
        { id: "chk_seg_1", completado: true },
      ]),
    });
    assert.ok(
      !computeTestBreaches(causa).some((b) =>
        b.includes("Alerta Socioemocional"),
      ),
    );
  });

  it("detecta contradicción con Aula Segura en mediación activa", () => {
    const causa = makeCausa({
      comprometeAulaSegura: true,
      estadoActual: "Mediación en Desarrollo" as EstadoCausa,
    });
    assert.ok(
      computeTestBreaches(causa).some((b) =>
        b.includes("Revisión procedimental"),
      ),
    );
  });

  it("marca plazo de investigación vencido como revisión, no incumplimiento confirmado", () => {
    const causa = makeCausa({
      fechaApertura: "2026-01-01", // más de 60 días hábiles atrás
      estadoActual: "En Proceso de Indagación" as EstadoCausa,
    });
    const breaches = computeTestBreaches(causa);
    assert.ok(breaches.some((b) => b.includes("REVISIÓN DE PLAZO")));
    assert.ok(
      breaches.some((b) =>
        b.includes("confirme el procedimiento aplicable"),
      ),
    );
    assert.ok(breaches.some((b) => b.includes("Art. 16E, letra g")));
  });

  it("detecta suspensión que excede el máximo legal", () => {
    const causa = makeCausa({
      fechaInicioSuspension: "2026-08-01",
      duracionSuspensionDias: 30,
    });
    assert.ok(
      computeTestBreaches(causa).some((b) =>
        b.includes("INCUMPLIMIENTO LEGAL"),
      ),
    );
  });

  it("alerta por suspensión sin monitoreo pedagógico", () => {
    const causa = makeCausa({
      fechaInicioSuspension: "2026-08-01",
      duracionSuspensionDias: 5,
      monitoreoPedagogico: false,
    });
    assert.ok(
      computeTestBreaches(causa).some((b) =>
        b.includes("monitoreo pedagógico obligatorio"),
      ),
    );
  });

  it("no alerta por monitoreo pedagógico si está activado", () => {
    const causa = makeCausa({
      fechaInicioSuspension: "2026-08-01",
      duracionSuspensionDias: 5,
      monitoreoPedagogico: true,
    });
    assert.ok(
      !computeTestBreaches(causa).some((b) =>
        b.includes("monitoreo pedagógico"),
      ),
    );
  });

  it("alerta por denuncia confidencial sin identidad reservada", () => {
    const causa = makeCausa({
      esDenunciaConfidencial: true,
      identidadReservada: false,
    });
    assert.ok(
      computeTestBreaches(causa).some((b) =>
        b.includes("identidad del denunciante"),
      ),
    );
  });

  it("no alerta si la identidad está reservada", () => {
    const causa = makeCausa({
      esDenunciaConfidencial: true,
      identidadReservada: true,
    });
    assert.ok(
      !computeTestBreaches(causa).some((b) =>
        b.includes("identidad del denunciante"),
      ),
    );
  });

  it("no genera brechas de plazos sin fechas de apertura/suspensión", () => {
    const causa = makeCausa({ fechaApertura: "2026-08-01" });
    assert.deepEqual(computeTestBreaches(causa), []);
  });

  it("combina varias brechas en orden estable", () => {
    const causa = makeCausa({
      tipoInfraccion: "Gravísima",
      estadoActual: "En Proceso de Indagación" as EstadoCausa,
      comprometeAulaSegura: true,
      esDenunciaConfidencial: true,
      identidadReservada: false,
      fechaApertura: "2026-01-01",
    });
    const breaches = computeTestBreaches(causa);
    // Resguardo + denuncia confidencial + plazo de investigación vencido
    assert.ok(breaches.length >= 3);
    assert.match(breaches[0], /Revisión de resguardo/);
  });

  it("no duplica el prefijo ALERTA en las alertas legales de plazo", () => {
    const causa = makeCausa({
      fechaApertura: "2026-01-01",
      estadoActual: "En Proceso de Indagación" as EstadoCausa,
    });
    const breaches = computeTestBreaches(causa);
    for (const breach of breaches) {
      assert.doesNotMatch(breach, /ALERTA LEGAL: ALERTA:/i);
    }
  });

  it("alerta por resolución ejecutoriada sin informar derecho a apelación", () => {
    const causa = makeCausa({
      estadoActual: "Resolución Ejecutoriada" as EstadoCausa,
    });
    assert.ok(
      computeTestBreaches(causa).some((b) =>
        b.includes("derecho a solicitar reconsideración"),
      ),
    );
  });

  it("no alerta por apelación si chk_imp_1 está completado", () => {
    const causa = makeCausa({
      estadoActual: "Resolución Ejecutoriada" as EstadoCausa,
      checklistDebidoProceso: makeChecklist([
        { id: "chk_imp_1", completado: true },
      ]),
    });
    assert.ok(
      !computeTestBreaches(causa).some((b) =>
        b.includes("derecho a solicitar reconsideración"),
      ),
    );
  });

  it("alerta por medidas disciplinarias sin medida formativa previa", () => {
    const causa = makeCausa({
      estadoActual: "En Proceso de Seguimiento" as EstadoCausa,
      medidasEjecutadas: ["Amonestación escrita", "Suspensión 3 días"],
    });
    assert.ok(
      computeTestBreaches(causa).some((b) =>
        b.includes("medidas formativas"),
      ),
    );
  });

  it("no alerta por medidas si hay alguna formativa", () => {
    const causa = makeCausa({
      estadoActual: "En Proceso de Seguimiento" as EstadoCausa,
      medidasEjecutadas: [
        "Taller de habilidades socioemocionales",
        "Amonestación escrita",
      ],
    });
    assert.ok(
      !computeTestBreaches(causa).some((b) =>
        b.includes("medidas formativas"),
      ),
    );
  });

  it("no alerta por medidas fuera de fases de ejecución", () => {
    const causa = makeCausa({
      estadoActual: "En Proceso de Indagación" as EstadoCausa,
      medidasEjecutadas: ["Suspensión 3 días"],
    });
    assert.ok(
      !computeTestBreaches(causa).some((b) =>
        b.includes("medidas formativas"),
      ),
    );
  });
});
