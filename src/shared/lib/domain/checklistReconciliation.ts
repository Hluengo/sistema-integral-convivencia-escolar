/** @license SPDX-License-Identifier: Apache-2.0 */

import { getBaseChecklist } from "../data";
import type { BitacoraEntry, ChecklistItem } from "../types";
import { toDateOnly } from "../../../shared/lib/dateUtils";
import {
  DEADLINE_EXPIRY_ITEM_LABEL,
  SEGUIMIENTO_COMBINED_ITEM_IDS,
} from "./investigationChecklist";

const REGISTRATION_PREFIX = "Registro de Hito: ";
const RECTIFICATION_PREFIX = "Rectificación de Hito: ";
const RESET_PREFIX = "Invalidador Hito: ";
// La Notificación de Inicio de Indagación se registra como "<label> emitida"
// (ver notificacionDocgen/builders): sin este sufijo su hito nunca se
// completa aunque el documento esté notificado.
const EMISSION_SUFFIX = " emitida";
const RESPONSIBLE_MARKER = "Responsable: ";
const OBSERVATIONS_MARKER = ". Observaciones: ";
const LEGACY_LABEL_ALIASES: Record<string, string> = {
  "En Plazo de Apelación": "Derecho a Apelación Informado",
  // Renombres 2026-12: hitos que describían estados pasan a actuaciones
  // verificables; el texto histórico de la bitácora debe seguir reconciliando.
  "En Proceso de Indagación": "Inicio de Indagación",
  "Recopilación de Evidencias en Curso": "Recopilación de Evidencias",
  "Informe Cierre de Indagación Emitido":
    "Informe de Cierre de Indagación Emitido",
  "Resolución Notificada": "Informe Concluyente Emitido",
  "Informe Concluyente en Elaboración": "Envío a correo de Informe Concluyente",
  "Cierre Formal de la Indagación":
    "Envío a correo de Informe de Cierre de Indagación",
  "Apelación Recepcionada": "Apelación Recepcionada o Plazo Vencido",
  "Resolución Ejecutoriada": "Envío de Resolución Ejecutoriada",
  "Medida o Plan de Acompañamiento Iniciado": "Medida o Ingreso a PIP",
  "Seguimiento realizado": "Medida o Ingreso a PIP",
  "Medida en Ejecución": "Medida o Ingreso a PIP",
  "Seguimiento Finalizado": "Seguimiento Finalizado y Cierre",
  // Hito colectivo: el registro comparte "Causa Cerrada" con los hermanos y
  // debe completar el cierre; la reconciliación sincroniza chk_seg_3 y
  // chk_seg_4 como un solo hito operativo.
  "Causa Cerrada": "Cierre",
};
const DEADLINE_EXPIRY_TITLE = DEADLINE_EXPIRY_ITEM_LABEL;

function parseRegistrationDescription(description: string): {
  responsable?: string;
  observaciones?: string;
} {
  const responsibleStart = description.indexOf(RESPONSIBLE_MARKER);
  if (responsibleStart < 0) return {};

  const valueStart = responsibleStart + RESPONSIBLE_MARKER.length;
  const observationsStart = description.indexOf(
    OBSERVATIONS_MARKER,
    valueStart,
  );
  const rectificationObservationsMarker = ". Observaciones actualizadas: ";
  const rectificationObservationsStart = description.indexOf(
    rectificationObservationsMarker,
    valueStart,
  );
  const selectedObservationsStart =
    observationsStart >= 0 ? observationsStart : rectificationObservationsStart;
  if (observationsStart < 0) {
    if (rectificationObservationsStart < 0) {
      return { responsable: description.slice(valueStart).trim() || undefined };
    }
    return {
      responsable:
        description.slice(valueStart, rectificationObservationsStart).trim() ||
        undefined,
      observaciones:
        description
          .slice(
            rectificationObservationsStart +
              rectificationObservationsMarker.length,
          )
          .trim() || undefined,
    };
  }

  return {
    responsable:
      description.slice(valueStart, selectedObservationsStart).trim() ||
      undefined,
    observaciones:
      description
        .slice(selectedObservationsStart + OBSERVATIONS_MARKER.length)
        .trim() || undefined,
  };
}

function documentNameFromPath(path?: string): string | undefined {
  if (!path) return undefined;
  const name = path.split("/").pop();
  if (!name) return undefined;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

function isSeguimientoCombinedId(id: string): boolean {
  return (SEGUIMIENTO_COMBINED_ITEM_IDS as readonly string[]).includes(id);
}

function applyCompletion(
  target: ChecklistItem,
  entry: BitacoraEntry,
  options: {
    responsable?: string;
    observaciones?: string;
    isDeadlineExpiry: boolean;
    fechaCompletado?: string;
  },
): ChecklistItem {
  return {
    ...target,
    completado: true,
    fechaCompletado: target.fechaCompletado ?? options.fechaCompletado,
    registradoPor:
      options.responsable || entry.participantes[0] || target.registradoPor,
    observaciones:
      options.observaciones ||
      target.observaciones ||
      (options.isDeadlineExpiry ? entry.descripcion : undefined),
    documentoNombre:
      documentNameFromPath(entry.documentoAdjunto) || target.documentoNombre,
    documentoUrl: entry.documentoAdjunto || target.documentoUrl,
  };
}

function resetCompletion(target: ChecklistItem): ChecklistItem {
  return {
    ...target,
    completado: false,
    fechaCompletado: undefined,
    registradoPor: undefined,
    observaciones: undefined,
    documentoNombre: undefined,
    documentoUrl: undefined,
  };
}

function syncCompletion(
  items: ChecklistItem[],
  indexById: Map<string, number>,
  sourceId: string,
  targetId: string,
): void {
  const sourceIndex = indexById.get(sourceId);
  const targetIndex = indexById.get(targetId);
  if (sourceIndex === undefined || targetIndex === undefined) return;
  const source = items[sourceIndex];
  const target = items[targetIndex];
  if (!source.completado || target.completado) return;
  items[targetIndex] = {
    ...target,
    completado: true,
    fechaCompletado: source.fechaCompletado,
    registradoPor: source.registradoPor,
    observaciones: source.observaciones,
    documentoNombre: source.documentoNombre,
    documentoUrl: source.documentoUrl,
  };
}

export function reconcileChecklistFromBitacora(
  persistedItems: ChecklistItem[],
  bitacora: BitacoraEntry[],
  proceduralModelVersion: 1 | 2 = 1,
): ChecklistItem[] {
  const items = getBaseChecklist(proceduralModelVersion);
  const indexById = new Map(items.map((item, index) => [item.id, index]));
  const idByLabel = new Map(items.map((item) => [item.label, item.id]));

  for (const persisted of persistedItems) {
    const index = indexById.get(persisted.id);
    if (index === undefined) continue;
    const baseItem = items[index];
    // Etiqueta, descripción y fuente normativa son canónicas del código para
    // que los renombres de hitos lleguen también a expedientes ya creados.
    items[index] = {
      ...baseItem,
      ...persisted,
      label: baseItem.label,
      descripcion: baseItem.descripcion,
      requeridoPor: baseItem.requeridoPor,
      observaciones: persisted.observaciones ?? baseItem.observaciones,
    };
  }

  const orderedEntries = [...bitacora].sort(
    (left, right) =>
      new Date(left.fecha).getTime() - new Date(right.fecha).getTime(),
  );

  for (const entry of orderedEntries) {
    const isRegistration =
      entry.titulo.startsWith(REGISTRATION_PREFIX) ||
      entry.titulo.startsWith(RECTIFICATION_PREFIX);
    const isReset = entry.titulo.startsWith(RESET_PREFIX);
    const isEmission =
      !isRegistration && !isReset && entry.titulo.endsWith(EMISSION_SUFFIX);
    // El botón "Registrar plazo vencido..." crea una entrada manual con el
    // título exacto del hito chk_imp_6; debe acreditarlo igual que un registro.
    const isDeadlineExpiry =
      !isRegistration &&
      !isReset &&
      !isEmission &&
      entry.titulo === DEADLINE_EXPIRY_TITLE;
    if (!isRegistration && !isReset && !isEmission && !isDeadlineExpiry) {
      continue;
    }

    const label = isDeadlineExpiry
      ? entry.titulo
      : isEmission
        ? entry.titulo.slice(0, -EMISSION_SUFFIX.length)
        : entry.titulo.slice(
            entry.titulo.startsWith(RECTIFICATION_PREFIX)
              ? RECTIFICATION_PREFIX.length
              : isRegistration
                ? REGISTRATION_PREFIX.length
                : RESET_PREFIX.length,
          );
    const itemId = idByLabel.get(LEGACY_LABEL_ALIASES[label] ?? label);
    const index = itemId ? indexById.get(itemId) : undefined;
    if (itemId === undefined || index === undefined) continue;

    // Plazo vencido sin recurso: además de chk_imp_6 deja resuelta la
    // apelación (chk_imp_4) para habilitar el envío de la resolución
    // ejecutoriada. Seguimiento finalizado y cierre operan como un solo hito.
    const relatedIds =
      itemId === "chk_imp_6"
        ? ["chk_imp_6", "chk_imp_4"]
        : isSeguimientoCombinedId(itemId)
          ? [...SEGUIMIENTO_COMBINED_ITEM_IDS]
          : [itemId];
    const relatedIndexes = relatedIds
      .map((id) => indexById.get(id))
      .filter(
        (relatedIndex): relatedIndex is number => relatedIndex !== undefined,
      );
    if (relatedIndexes.length === 0) continue;

    if (isReset) {
      for (const relatedIndex of relatedIndexes) {
        items[relatedIndex] = resetCompletion(items[relatedIndex]);
      }
      continue;
    }

    const metadata = parseRegistrationDescription(entry.descripcion);
    const entryDate = new Date(entry.fecha);
    // Una rectificación corrige el texto, no mueve la fecha en que ocurrió el
    // hito; sin esto, editar hoy un hito del 17 lo mostraría fechado hoy.
    const fechaEntrada = Number.isNaN(entryDate.getTime())
      ? undefined
      : toDateOnly(entryDate);
    for (const relatedIndex of relatedIndexes) {
      items[relatedIndex] = applyCompletion(items[relatedIndex], entry, {
        responsable: metadata.responsable,
        observaciones: metadata.observaciones,
        isDeadlineExpiry,
        fechaCompletado: fechaEntrada,
      });
    }
  }

  // Normaliza expedientes históricos: un cierre ya registrado implica también
  // el cierre operativo combinado de seguimiento, y un plazo vencido ya
  // registrado implica la apelación resuelta.
  syncCompletion(items, indexById, "chk_seg_4", "chk_seg_3");
  syncCompletion(items, indexById, "chk_imp_6", "chk_imp_4");

  return items;
}
