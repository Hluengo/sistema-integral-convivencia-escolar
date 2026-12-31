/** @license SPDX-License-Identifier: Apache-2.0 */

// Primero: define document antes de importar Testing Library.
import "global-jsdom/register";

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act, cleanup, renderHook } from "@testing-library/react";
import { EstadoCausa, type BitacoraEntry, type Causa } from "../types";
import type { ChecklistItem } from "../types";

// En CI estas variables apuntan al Supabase real. Si el cliente se importa
// configurado, su auto-refresh mantiene vivo el proceso de test en jsdom
// (el intervalo no se puede "unref" y el job de cobertura queda colgado).
const SUPABASE_ENV_KEYS = [
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_ANON_KEY",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
] as const;
const previousSupabaseEnv = new Map<string, string | undefined>();
for (const key of SUPABASE_ENV_KEYS) {
  previousSupabaseEnv.set(key, process.env[key]);
  delete process.env[key];
}
const { useChecklistRegistration } = await import("./useChecklistRegistration");
for (const key of SUPABASE_ENV_KEYS) {
  const previous = previousSupabaseEnv.get(key);
  if (previous === undefined) delete process.env[key];
  else process.env[key] = previous;
}

afterEach(cleanup);

const communicationItem = (): ChecklistItem => ({
  id: "chk_seg_5",
  label: "Comunicación de cierre al apoderado",
  descripcion: "Enviar el correo de cierre del procedimiento.",
  completado: false,
  requeridoPor: "Circular 482",
});

const registrationItem = (
  overrides: Partial<ChecklistItem> = {},
): ChecklistItem => ({
  id: "chk_inv_1",
  label: "Inicio de Indagación",
  descripcion: "Inicio formal de la indagación.",
  completado: false,
  requeridoPor: "Circular 482",
  ...overrides,
});

function buildCausa(
  id: string,
  bitacora: BitacoraEntry[],
  checklistDebidoProceso: ChecklistItem[] = [],
): Causa {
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
    checklistDebidoProceso,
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

  it("exige documento o texto de respaldo para acreditar un hito", async () => {
    const item = registrationItem();
    const currentCausa = buildCausa("DC-2026-010", [], [item]);
    let updatedCausa: Causa | null = null;

    const { result } = renderHook(() =>
      useChecklistRegistration({
        causa: currentCausa,
        onUpdateCausa: (updated) => {
          updatedCausa = updated;
        },
        currentRole: "convivencia_escolar",
        privacyMode: false,
      }),
    );

    act(() => result.current.handleStartRegister(item));
    await act(async () => {
      await result.current.handleSaveRegistration(item.id);
    });

    assert.match(
      result.current.registrationError ?? "",
      /documento de respaldo|pegar su texto/i,
    );
    assert.equal(updatedCausa, null);
  });

  it("permite rectificar un hito ya documentado sin subir nuevo respaldo", async () => {
    const item = registrationItem({
      completado: true,
      fechaCompletado: "2026-05-02",
      registradoPor: "Responsable original",
      documentoNombre: "acta.pdf",
      documentoUrl: "tenant/causa/acta.pdf",
    });
    const currentCausa = buildCausa("DC-2026-011", [], [item]);
    let updatedCausa: Causa | null = null;

    const { result } = renderHook(() =>
      useChecklistRegistration({
        causa: currentCausa,
        onUpdateCausa: (updated) => {
          updatedCausa = updated;
        },
        currentRole: "convivencia_escolar",
        privacyMode: false,
      }),
    );

    act(() => result.current.handleStartRegister(item));
    await act(async () => {
      await result.current.handleSaveRegistration(item.id);
    });

    assert.ok(updatedCausa);
    assert.match(
      (updatedCausa as Causa).bitacora[0]?.titulo ?? "",
      /^Rectificación de Hito: Inicio de Indagación$/,
    );
    const savedItem = (updatedCausa as Causa).checklistDebidoProceso[0];
    assert.equal(savedItem?.completado, true);
    assert.equal(savedItem?.documentoUrl, "tenant/causa/acta.pdf");
  });

  it("registra el seguimiento finalizado y el cierre como un solo hito", async () => {
    const finalItem: ChecklistItem = {
      id: "chk_seg_3",
      label: "Seguimiento Finalizado y Cierre",
      descripcion: "",
      completado: true,
      fechaCompletado: "2026-05-02",
      registradoPor: "Responsable original",
      documentoNombre: "acta.pdf",
      documentoUrl: "tenant/causa/acta.pdf",
      requeridoPor: "Reglamento Interno",
    };
    const closureItem: ChecklistItem = {
      id: "chk_seg_4",
      label: "Cierre",
      descripcion: "",
      completado: false,
      requeridoPor: "Reglamento Interno",
    };
    const currentCausa = buildCausa(
      "DC-2026-015",
      [],
      [finalItem, closureItem],
    );
    let updatedCausa: Causa | null = null;

    const { result } = renderHook(() =>
      useChecklistRegistration({
        causa: currentCausa,
        onUpdateCausa: (updated) => {
          updatedCausa = updated;
        },
        currentRole: "convivencia_escolar",
        privacyMode: false,
      }),
    );

    act(() => result.current.handleStartRegister(finalItem));
    act(() => result.current.setRegActionDate("2026-05-02"));
    await act(async () => {
      await result.current.handleSaveRegistration(finalItem.id);
    });

    assert.ok(updatedCausa);
    const closure = (updatedCausa as Causa).checklistDebidoProceso.find(
      (item) => item.id === "chk_seg_4",
    );
    assert.equal(closure?.completado, true);
    assert.equal(closure?.fechaCompletado, "2026-05-02");
    assert.equal(closure?.documentoUrl, "tenant/causa/acta.pdf");
  });
});
