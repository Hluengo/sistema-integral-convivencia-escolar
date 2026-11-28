/** @license SPDX-License-Identifier: Apache-2.0 */

// Primero: define document antes de importar Testing Library.
import "global-jsdom/register";

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act, cleanup, renderHook } from "@testing-library/react";
import { EstadoCausa, type BitacoraEntry, type Causa } from "../types";
import type { ChecklistItem } from "../types";
import { useChecklistRegistration } from "./useChecklistRegistration";

afterEach(cleanup);

const communicationItem = (): ChecklistItem => ({
  id: "chk_seg_5",
  label: "Comunicación de cierre al apoderado",
  descripcion: "Enviar el correo de cierre del procedimiento.",
  completado: false,
  requeridoPor: "Circular 482",
});

function buildCausa(id: string, bitacora: BitacoraEntry[]): Causa {
  return {
    id,
    estudianteNombre: "Estudiante de prueba",
    estudianteCurso: "7° Básico B",
    nnaProtectedName: "E.",
    runEstudiante: "1-9",
    fechaApertura: "2026-05-01",
    estadoActual: EstadoCausa.EN_PROCESO_INDAGACION,
    tipoInfraccion: "Grave",
    responsable: "Responsable de prueba",
    comprometeAulaSegura: false,
    fechaUltimaActualizacion: "2026-05-01",
    observaciones: "",
    bitacora,
    checklistDebidoProceso: [],
  };
}

describe("useChecklistRegistration", () => {
  it("usa el expediente vigente y no el anterior al preparar un registro", () => {
    // Misma referencia de bitácora y mismo responsable: sin `causa.id` en las
    // dependencias, el callback sobrevive al cambio de expediente con el id viejo.
    const bitacora: BitacoraEntry[] = [];
    const previousCausa = buildCausa("DC-2026-001", bitacora);
    const currentCausa = buildCausa("DC-2026-002", bitacora);

    const { result, rerender } = renderHook(
      ({ causa }: { causa: Causa }) =>
        useChecklistRegistration({
          causa,
          onUpdateCausa: () => {},
          currentRole: "convivencia_escolar",
          privacyMode: false,
        }),
      { initialProps: { causa: previousCausa } },
    );

    act(() => result.current.handleStartRegister(communicationItem()));

    rerender({ causa: currentCausa });
    act(() => result.current.handleStartRegister(communicationItem()));

    assert.match(result.current.regObservations, /DC-2026-002/);
    assert.doesNotMatch(result.current.regObservations, /DC-2026-001/);
  });
});
