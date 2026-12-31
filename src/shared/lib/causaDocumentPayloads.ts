/** @license SPDX-License-Identifier: Apache-2.0 */

import type { BitacoraEntry, ChecklistItem } from "./types";

/**
 * Payload checklist en snake_case para el RPC mark_causa_document_notified
 * (mismo contrato que save_checklist_snapshot).
 */
export function buildChecklistItemPayload(
  item: ChecklistItem,
): Record<string, unknown> {
  return {
    id: item.id,
    label: item.label,
    descripcion: item.descripcion,
    completado: item.completado,
    fecha_completado: item.fechaCompletado || null,
    requerido_por: item.requeridoPor,
    registrado_por: item.registradoPor || null,
    observaciones: item.observaciones || null,
    documento_nombre: item.documentoNombre || null,
    documento_url: item.documentoUrl || null,
  };
}

/**
 * Payload bitácora en snake_case para el RPC mark_causa_document_notified
 * (mismo contrato que save_bitacora_snapshot).
 */
export function buildBitacoraEntryPayload(
  entry: BitacoraEntry,
): Record<string, unknown> {
  return {
    id: entry.id,
    fecha: entry.fecha,
    tipo: entry.tipo,
    titulo: entry.titulo,
    descripcion: entry.descripcion,
    participantes: entry.participantes || [],
    documento_adjunto: entry.documentoAdjunto || null,
  };
}
