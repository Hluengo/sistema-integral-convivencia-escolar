/** @license SPDX-License-Identifier: Apache-2.0 */

import { buildIntegralReportDocx } from "./integralReportDocx";
import {
  buildIntegralReportFileName,
  buildIntegralReportHtml,
} from "./integralReportHtml";
import type { IntegralReportModel } from "./integralReportModel";

export type IntegralReportExportFormat = "html" | "docx" | "pdf";

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Dar tiempo al navegador a iniciar la descarga antes de revocar la URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Descarga el informe como documento HTML autocontenido (abre en Word también). */
export function exportIntegralReportHtml(model: IntegralReportModel): void {
  const html = buildIntegralReportHtml(model);
  downloadBlob(
    new Blob([html], { type: "text/html;charset=utf-8" }),
    buildIntegralReportFileName(model, "html"),
  );
}

/** Descarga el informe en formato Word (.docx) generado sin dependencias nuevas. */
export async function exportIntegralReportDocx(
  model: IntegralReportModel,
): Promise<void> {
  const blob = await buildIntegralReportDocx(model);
  downloadBlob(blob, buildIntegralReportFileName(model, "docx"));
}

/**
 * Abre el informe en una ventana aislada y lanza el diálogo de impresión, donde
 * el navegador permite "Guardar como PDF". Se evita agregar una librería de PDF
 * solo para rasterizar un documento que ya es imprimible.
 */
export function printIntegralReportPdf(model: IntegralReportModel): void {
  const html = buildIntegralReportHtml(model);
  const printWindow = window.open("", "_blank", "width=1024,height=768");
  if (!printWindow) {
    throw new Error(
      "El navegador bloqueó la ventana de impresión. Habilita las ventanas emergentes para exportar el PDF.",
    );
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  const triggerPrint = () => {
    printWindow.print();
  };
  // Esperar a que el documento y el logo terminen de cargar.
  if (printWindow.document.readyState === "complete") {
    window.setTimeout(triggerPrint, 300);
  } else {
    printWindow.addEventListener("load", () =>
      window.setTimeout(triggerPrint, 300),
    );
  }
}
