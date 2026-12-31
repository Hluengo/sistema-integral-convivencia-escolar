/** @license SPDX-License-Identifier: Apache-2.0 */

/**
 * Vistas de navegación de la aplicación.
 *
 * Vive en `shared` para que stores, hooks y utilidades compartidas no dependan
 * del widget `sidebar` (dirección FSD: shared → shared).
 */
export type SidebarView =
  | "dashboard"
  | "causas"
  | "alumnos"
  | "informes"
  | "reportes"
  | "anotaciones"
  | "admin"
  | "platform";
