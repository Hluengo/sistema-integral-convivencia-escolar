/** @license SPDX-License-Identifier: Apache-2.0 */

import type { IntegralReportModel } from "./integralReportModel";

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

function formatDateTime(iso: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? `${iso}T12:00:00.000Z`
    : iso;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("es-CL", {
    timeZone: "America/Santiago",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

const STYLES = `
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    font-size: 10.5pt;
    color: #1f2937;
    background: #ffffff;
    line-height: 1.45;
  }
  .page { padding: 24px 28px; max-width: 900px; margin: 0 auto; }
  header.report-header {
    display: flex;
    gap: 16px;
    align-items: flex-start;
    border-bottom: 3px solid #1d4ed8;
    padding-bottom: 12px;
  }
  header.report-header img { max-height: 64px; max-width: 110px; object-fit: contain; }
  .header-text h1 { margin: 0; font-size: 16pt; color: #1e3a8a; letter-spacing: 0.2px; }
  .header-text h2 { margin: 2px 0 6px; font-size: 11pt; font-weight: 600; color: #374151; }
  .header-meta { font-size: 8.8pt; color: #4b5563; margin: 0; }
  .header-meta span + span::before { content: "·"; margin: 0 6px; color: #9ca3af; }
  .report-id {
    margin-top: 6px;
    font-size: 8.6pt;
    color: #6b7280;
  }
  section { margin-top: 18px; page-break-inside: auto; }
  h3 {
    font-size: 11pt;
    margin: 0 0 8px;
    color: #1e3a8a;
    border-bottom: 1px solid #dbeafe;
    padding-bottom: 4px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .filters { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .chip {
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 6px 8px;
    font-size: 9pt;
    background: #f9fafb;
  }
  .chip strong { display: block; font-size: 8pt; color: #6b7280; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .kpi {
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 8px 10px;
  }
  .kpi .label { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; }
  .kpi .value { font-size: 17pt; font-weight: 700; color: #1e3a8a; line-height: 1.2; }
  .kpi .detail { font-size: 8.4pt; color: #4b5563; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  th, td { border: 1px solid #e5e7eb; padding: 5px 6px; vertical-align: top; text-align: left; }
  th { background: #eff6ff; color: #1e3a8a; font-weight: 600; font-size: 8.6pt; }
  tbody tr:nth-child(even) td { background: #fafafa; }
  .tag { display: inline-block; padding: 1px 6px; border-radius: 999px; font-size: 8pt; font-weight: 600; }
  .tag-negativa { background: #fee2e2; color: #991b1b; }
  .tag-positiva { background: #dcfce7; color: #166534; }
  .tag-informacion { background: #e0e7ff; color: #3730a3; }
  .cause {
    border: 1px solid #e5e7eb;
    border-left: 3px solid #1d4ed8;
    border-radius: 6px;
    padding: 10px 12px;
    margin-bottom: 10px;
    page-break-inside: avoid;
  }
  .cause h4 { margin: 0 0 4px; font-size: 10.5pt; color: #111827; }
  .cause .cause-meta { font-size: 8.8pt; color: #4b5563; margin-bottom: 6px; }
  .cause .cause-meta span + span::before { content: "·"; margin: 0 5px; color: #9ca3af; }
  .cause ul { margin: 6px 0 0; padding-left: 16px; font-size: 9pt; }
  .empty { font-size: 9pt; color: #6b7280; font-style: italic; }
  .observations {
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 10px;
    min-height: 70px;
    white-space: pre-wrap;
    font-size: 9.5pt;
  }
  .signatures { display: grid; grid-template-columns: repeat(2, 1fr); gap: 28px; margin-top: 34px; }
  .signature { text-align: center; font-size: 9pt; color: #374151; }
  .signature .line { border-top: 1px solid #6b7280; margin-bottom: 4px; height: 34px; }
  footer.report-footer {
    margin-top: 22px;
    border-top: 1px solid #e5e7eb;
    padding-top: 8px;
    font-size: 8pt;
    color: #6b7280;
  }
  @media print {
    body { font-size: 10pt; }
    .page { padding: 0; max-width: none; }
  }
`;

function renderHeader(model: IntegralReportModel): string {
  const { institution } = model;
  const metaParts = [
    institution.rut ? `RUT ${escapeHtml(institution.rut)}` : "",
    institution.address ? escapeHtml(institution.address) : "",
    institution.commune ? escapeHtml(institution.commune) : "",
    institution.region ? escapeHtml(institution.region) : "",
  ].filter(Boolean);

  return `
    <header class="report-header">
      ${
        institution.logoUrl
          ? `<img src="${escapeHtml(institution.logoUrl)}" alt="Logo institucional" />`
          : ""
      }
      <div class="header-text">
        <h1>${escapeHtml(model.title)}</h1>
        <h2>${escapeHtml(institution.officialName)}</h2>
        ${metaParts.length ? `<p class="header-meta">${metaParts.map((part) => `<span>${part}</span>`).join("")}</p>` : ""}
        <p class="report-id">
          Documento generado el ${escapeHtml(formatDateTime(model.generatedAt))} ·
          ${escapeHtml(model.scope.label)} ·
          ${escapeHtml(model.period.label)}
        </p>
      </div>
    </header>
  `;
}

function renderKpis(model: IntegralReportModel): string {
  const { annotations, causes } = model.kpis;
  const severityBreakdown = (
    Object.entries(annotations.bySeverity) as [string, number][]
  )
    .filter(([, count]) => count > 0)
    .map(([severity, count]) => `${severity}: ${count}`)
    .join(" · ");

  return `
    <section aria-labelledby="kpis-title">
      <h3 id="kpis-title">1. Resumen ejecutivo</h3>
      <div class="kpis">
        <div class="kpi">
          <div class="label">Anotaciones</div>
          <div class="value">${annotations.total}</div>
          <div class="detail">
            Positivas ${annotations.byType.Positiva} · Informativas ${annotations.byType.Información} · Negativas ${annotations.byType.Negativa}
          </div>
        </div>
        <div class="kpi">
          <div class="label">Faltas registradas</div>
          <div class="value">${annotations.bySeverity.Leve + annotations.bySeverity.Grave + annotations.bySeverity["Muy Grave"] + annotations.bySeverity.Gravísima}</div>
          <div class="detail">${escapeHtml(severityBreakdown || "Sin faltas en el período")}</div>
        </div>
        <div class="kpi">
          <div class="label">Expedientes</div>
          <div class="value">${causes.total}</div>
          <div class="detail">${causes.open} en tramitación · ${causes.inFollowUp} en seguimiento</div>
        </div>
        <div class="kpi">
          <div class="label">Expedientes cerrados</div>
          <div class="value">${causes.closed}</div>
          <div class="detail">Resolución ejecutoriada o cierre formal</div>
        </div>
      </div>
    </section>
  `;
}

function renderAnnotations(model: IntegralReportModel): string {
  if (model.annotations.length === 0) {
    return `
      <section aria-labelledby="annotations-title">
        <h3 id="annotations-title">2. Detalle cronológico de anotaciones</h3>
        <p class="empty">No se registran anotaciones para los filtros aplicados.</p>
      </section>
    `;
  }

  const rows = model.annotations
    .map(
      (annotation) => `
        <tr>
          <td>${escapeHtml(formatDateTime(annotation.date))}</td>
          <td>${escapeHtml(annotation.studentName)}<br /><span class="report-id">${escapeHtml(annotation.courseName)}</span></td>
          <td><span class="tag tag-${annotation.type === "Información" ? "informacion" : annotation.type.toLowerCase()}">${escapeHtml(annotation.type)}</span></td>
          <td>${escapeHtml(annotation.severity)}</td>
          <td>${escapeHtml(annotation.description)}</td>
          <td>${escapeHtml(annotation.registeredBy || "—")}</td>
        </tr>
      `,
    )
    .join("");

  return `
    <section aria-labelledby="annotations-title">
      <h3 id="annotations-title">2. Detalle cronológico de anotaciones</h3>
      <table>
        <thead>
          <tr>
            <th style="width: 16%">Fecha y hora</th>
            <th style="width: 20%">Estudiante</th>
            <th style="width: 11%">Tipo</th>
            <th style="width: 11%">Gravedad</th>
            <th>Descripción</th>
            <th style="width: 14%">Registrado por</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </section>
  `;
}

function renderCauses(model: IntegralReportModel): string {
  if (model.causes.length === 0) {
    return `
      <section aria-labelledby="causes-title">
        <h3 id="causes-title">3. Seguimiento de causas y debido proceso</h3>
        <p class="empty">No se registran expedientes para los filtros aplicados.</p>
      </section>
    `;
  }

  const causes = model.causes
    .map((causa) => {
      const milestones =
        causa.milestones.length === 0
          ? `<p class="empty">Sin actuaciones registradas en el período.</p>`
          : `<table>
              <thead>
                <tr>
                  <th style="width: 14%">Fecha</th>
                  <th style="width: 16%">Tipo</th>
                  <th>Actuación</th>
                  <th style="width: 20%">Participantes</th>
                </tr>
              </thead>
              <tbody>
                ${causa.milestones
                  .map(
                    (milestone) => `
                  <tr>
                    <td>${escapeHtml(formatDate(milestone.date))}</td>
                    <td>${escapeHtml(milestone.category)}</td>
                    <td>
                      <strong>${escapeHtml(milestone.title)}</strong>
                      ${milestone.description ? `<br />${escapeHtml(milestone.description)}` : ""}
                    </td>
                    <td>${escapeHtml(milestone.participants.join(", ") || "—")}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>`;

      return `
        <article class="cause">
          <h4>${escapeHtml(causa.id)} · ${escapeHtml(causa.studentName)}</h4>
          <div class="cause-meta">
            <span>${escapeHtml(causa.courseName || "Sin curso")}</span>
            <span>${escapeHtml(causa.tipoInfraccion)}</span>
            <span>${escapeHtml(causa.status)}</span>
            <span>Apertura ${escapeHtml(formatDate(causa.openedAt))}</span>
            <span>Responsable ${escapeHtml(causa.responsible || "—")}</span>
            <span>Avance ${causa.completedMilestones}/${causa.totalMilestones} hitos</span>
          </div>
          ${
            causa.measures.length
              ? `<p class="cause-meta"><strong>Medidas adoptadas:</strong> ${escapeHtml(causa.measures.join("; "))}</p>`
              : ""
          }
          ${milestones}
          ${
            causa.pendingMilestones.length
              ? `<p class="cause-meta"><strong>Hitos pendientes:</strong> ${escapeHtml(causa.pendingMilestones.join("; "))}</p>`
              : ""
          }
        </article>
      `;
    })
    .join("");

  return `
    <section aria-labelledby="causes-title">
      <h3 id="causes-title">3. Seguimiento de causas y debido proceso</h3>
      ${causes}
    </section>
  `;
}

function renderClosing(model: IntegralReportModel): string {
  return `
    <section aria-labelledby="closing-title">
      <h3 id="closing-title">4. Observaciones y cierre</h3>
      <div class="observations">${escapeHtml(model.observations || "Sin observaciones adicionales registradas.")}</div>
      <p class="report-id" style="margin-top: 10px">
        El presente informe se elabora conforme a la Ley 21.809, la Circular 482 de la
        Superintendencia de Educación y el Reglamento Interno de Convivencia Escolar del
        establecimiento. Su contenido es reservado y se utiliza exclusivamente para la
        gestión interna del debido proceso.
      </p>
      <div class="signatures">
        <div class="signature">
          <div class="line"></div>
          ${escapeHtml(model.institution.directorName || "Dirección del establecimiento")}<br />
          Dirección
        </div>
        <div class="signature">
          <div class="line"></div>
          Encargado/a de Convivencia Escolar<br />
          Responsable del registro
        </div>
      </div>
    </section>
  `;
}

/** Genera un documento HTML autocontenido y listo para imprimir o adjuntar. */
export function buildIntegralReportHtml(model: IntegralReportModel): string {
  return `<!doctype html>
<html lang="es-CL">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(model.title)} — ${escapeHtml(model.scope.label)}</title>
    <style>${STYLES}</style>
  </head>
  <body>
    <div class="page">
      ${renderHeader(model)}
      ${renderKpis(model)}
      ${renderAnnotations(model)}
      ${renderCauses(model)}
      ${renderClosing(model)}
      <footer class="report-footer">
        Documento generado automáticamente por el Sistema Integral de Convivencia Escolar.
        ${model.privacyMode ? "Contiene datos personales en modo privacidad (identidades parcialmente enmascaradas)." : "Contiene datos personales protegidos por la Ley 19.628 y la Ley 21.096."}
      </footer>
    </div>
  </body>
</html>`;
}

/** Nombre de archivo estable y sin caracteres problemáticos para el SO. */
export function buildIntegralReportFileName(
  model: IntegralReportModel,
  extension: "html" | "docx" | "pdf",
): string {
  const stamp = new Date(model.generatedAt)
    .toLocaleDateString("en-CA", { timeZone: "America/Santiago" })
    .replace(/-/g, "");
  return `informe-integral-convivencia-${model.scope.fileSlug}-${stamp}.${extension}`;
}
