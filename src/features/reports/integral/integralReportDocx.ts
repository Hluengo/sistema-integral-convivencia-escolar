/** @license SPDX-License-Identifier: Apache-2.0 */

import JSZip from "jszip";
import type { IntegralReportModel } from "./integralReportModel";

/**
 * Generador DOCX mínimo sobre OOXML + JSZip.
 *
 * El proyecto ya usa `docx-preview` (que trae JSZip) para *leer* documentos,
 * pero no tiene una librería de generación. En vez de sumar un paquete nuevo
 * se emite el subconjunto de OOXML que Word, LibreOffice y Google Docs aceptan
 * para un informe de texto con tablas.
 */

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

type RunStyle = {
  bold?: boolean;
  italics?: boolean;
  size?: number;
  color?: string;
  caps?: boolean;
};

function runs(text: string, style: RunStyle = {}): string {
  const props = [
    style.bold ? "<w:b/>" : "",
    style.italics ? "<w:i/>" : "",
    style.caps ? "<w:caps/>" : "",
    style.size
      ? `<w:sz w:val="${style.size}"/><w:szCs w:val="${style.size}"/>`
      : "",
    style.color ? `<w:color w:val="${style.color}"/>` : "",
  ].join("");
  const runProps = props ? `<w:rPr>${props}</w:rPr>` : "";
  return String(text ?? "")
    .split("\n")
    .map(
      (line, index) =>
        `${index > 0 ? "<w:r><w:br/></w:r>" : ""}<w:r>${runProps}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`,
    )
    .join("");
}

function paragraph(
  text: string,
  options: RunStyle & {
    align?: "both" | "center" | "right";
    spaceAfter?: number;
    spaceBefore?: number;
    keepNext?: boolean;
  } = {},
): string {
  const props = [
    options.align
      ? `<w:jc w:val="${options.align === "both" ? "both" : options.align}"/>`
      : "",
    options.spaceAfter !== undefined
      ? `<w:spacing w:after="${options.spaceAfter}" w:before="${options.spaceBefore ?? 0}"/>`
      : options.spaceBefore !== undefined
        ? `<w:spacing w:before="${options.spaceBefore}"/>`
        : "",
    options.keepNext ? "<w:keepNext/>" : "",
  ].join("");
  const paragraphProps = props ? `<w:pPr>${props}</w:pPr>` : "";
  return `<w:p>${paragraphProps}${runs(text, options)}</w:p>`;
}

function heading(text: string, level: 1 | 2 | 3): string {
  const size = level === 1 ? 32 : level === 2 ? 24 : 22;
  return paragraph(text, {
    bold: true,
    size,
    color: "1E3A8A",
    caps: level === 3,
    spaceBefore: 240,
    spaceAfter: 120,
    keepNext: true,
  });
}

function tableCell(
  text: string,
  widthTwips: number,
  options: { bold?: boolean; shade?: string; size?: number } = {},
): string {
  const shading = options.shade
    ? `<w:shd w:val="clear" w:color="auto" w:fill="${options.shade}"/>`
    : "";
  return `<w:tc><w:tcPr><w:tcW w:w="${widthTwips}" w:type="dxa"/>${shading}</w:tcPr>${paragraph(
    text || "—",
    { bold: options.bold, size: options.size ?? 18 },
  )}</w:tc>`;
}

function table(header: string[], rows: string[][], widths: number[]): string {
  const border =
    "<w:tblBorders>" +
    ["top", "left", "bottom", "right", "insideH", "insideV"]
      .map(
        (side) =>
          `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="D1D5DB"/>`,
      )
      .join("") +
    "</w:tblBorders>";

  const headerRow = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${header
    .map((cell, index) =>
      tableCell(cell, widths[index], {
        bold: true,
        shade: "EFF6FF",
      }),
    )
    .join("")}</w:tr>`;

  const bodyRows = rows
    .map(
      (row) =>
        `<w:tr>${row
          .map((cell, index) => tableCell(cell, widths[index]))
          .join("")}</w:tr>`,
    )
    .join("");

  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce(
    (total, width) => total + width,
    0,
  )}" w:type="dxa"/>${border}<w:tblLayout w:type="fixed"/></w:tblPr>${headerRow}${bodyRows}</w:tbl>`;
}

function formatDateTime(iso: string): string {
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

function buildDocumentBody(model: IntegralReportModel): string {
  const { institution, kpis } = model;
  const body: string[] = [];

  body.push(
    paragraph(model.title, {
      bold: true,
      size: 34,
      color: "1E3A8A",
      align: "center",
      spaceAfter: 60,
    }),
  );
  body.push(
    paragraph(institution.officialName, {
      bold: true,
      size: 22,
      align: "center",
      spaceAfter: 60,
    }),
  );
  const metaLine = [
    institution.rut ? `RUT ${institution.rut}` : "",
    institution.address,
    institution.commune,
    institution.region,
    institution.directorName ? `Dirección: ${institution.directorName}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (metaLine) {
    body.push(
      paragraph(metaLine, {
        size: 17,
        color: "4B5563",
        align: "center",
        spaceAfter: 120,
      }),
    );
  }
  body.push(
    paragraph(
      `Generado el ${formatDateTime(model.generatedAt)} · ${model.scope.label} · ${model.period.label}`,
      { size: 17, color: "6B7280", align: "center", spaceAfter: 240 },
    ),
  );

  body.push(heading("1. Resumen ejecutivo", 2));
  body.push(
    table(
      ["Indicador", "Valor", "Detalle"],
      [
        [
          "Anotaciones",
          String(kpis.annotations.total),
          `Positivas ${kpis.annotations.byType.Positiva} · Informativas ${kpis.annotations.byType.Información} · Negativas ${kpis.annotations.byType.Negativa}`,
        ],
        [
          "Gravedad de faltas",
          String(
            Object.values(kpis.annotations.bySeverity).reduce(
              (total, count) => total + count,
              0,
            ),
          ),
          Object.entries(kpis.annotations.bySeverity)
            .filter(([, count]) => count > 0)
            .map(([severity, count]) => `${severity}: ${count}`)
            .join(" · ") || "Sin faltas en el período",
        ],
        [
          "Expedientes",
          String(kpis.causes.total),
          `${kpis.causes.open} en tramitación · ${kpis.causes.inFollowUp} en seguimiento · ${kpis.causes.closed} cerrados`,
        ],
      ],
      [2200, 1200, 5600],
    ),
  );

  body.push(heading("2. Detalle cronológico de anotaciones", 2));
  if (model.annotations.length === 0) {
    body.push(
      paragraph("No se registran anotaciones para los filtros aplicados.", {
        italics: true,
        color: "6B7280",
      }),
    );
  } else {
    body.push(
      table(
        [
          "Fecha y hora",
          "Estudiante",
          "Tipo",
          "Gravedad",
          "Descripción",
          "Registrado por",
        ],
        model.annotations.map((annotation) => [
          formatDateTime(annotation.date),
          `${annotation.studentName}\n${annotation.courseName}`,
          annotation.type,
          annotation.severity,
          annotation.description,
          annotation.registeredBy || "—",
        ]),
        [1400, 1700, 1000, 1000, 2900, 1000],
      ),
    );
  }

  body.push(heading("3. Seguimiento de causas y debido proceso", 2));
  if (model.causes.length === 0) {
    body.push(
      paragraph("No se registran expedientes para los filtros aplicados.", {
        italics: true,
        color: "6B7280",
      }),
    );
  } else {
    for (const causa of model.causes) {
      body.push(
        paragraph(`${causa.id} · ${causa.studentName}`, {
          bold: true,
          size: 22,
          spaceBefore: 200,
          spaceAfter: 40,
        }),
      );
      body.push(
        paragraph(
          [
            causa.courseName || "Sin curso",
            causa.tipoInfraccion,
            causa.status,
            `Apertura ${formatDate(causa.openedAt)}`,
            `Responsable ${causa.responsible || "—"}`,
            `Avance ${causa.completedMilestones}/${causa.totalMilestones} hitos`,
          ].join(" · "),
          { size: 18, color: "4B5563", spaceAfter: 60 },
        ),
      );
      if (causa.measures.length > 0) {
        body.push(
          paragraph(`Medidas adoptadas: ${causa.measures.join("; ")}`, {
            size: 18,
            spaceAfter: 60,
          }),
        );
      }
      if (causa.milestones.length === 0) {
        body.push(
          paragraph("Sin actuaciones registradas en el período.", {
            italics: true,
            size: 18,
            color: "6B7280",
          }),
        );
      } else {
        body.push(
          table(
            ["Fecha", "Tipo", "Actuación", "Participantes"],
            causa.milestones.map((milestone) => [
              formatDate(milestone.date),
              milestone.category,
              `${milestone.title}${milestone.description ? `\n${milestone.description}` : ""}`,
              milestone.participants.join(", ") || "—",
            ]),
            [1200, 1400, 4200, 2200],
          ),
        );
      }
      if (causa.pendingMilestones.length > 0) {
        body.push(
          paragraph(`Hitos pendientes: ${causa.pendingMilestones.join("; ")}`, {
            size: 18,
            spaceBefore: 60,
          }),
        );
      }
    }
  }

  body.push(heading("4. Observaciones y cierre", 2));
  body.push(
    paragraph(
      model.observations || "Sin observaciones adicionales registradas.",
      { spaceAfter: 120 },
    ),
  );
  body.push(
    paragraph(
      "El presente informe se elabora conforme a la Ley 21.809, la Circular 482 de la Superintendencia de Educación y el Reglamento Interno de Convivencia Escolar del establecimiento. Su contenido es reservado y se utiliza exclusivamente para la gestión interna del debido proceso.",
      { size: 17, color: "4B5563", spaceAfter: 360 },
    ),
  );

  for (const role of [
    institution.directorName || "Dirección del establecimiento",
    "Encargado/a de Convivencia Escolar",
  ]) {
    body.push(
      paragraph("_______________________________", {
        align: "center",
        spaceBefore: 320,
      }),
    );
    body.push(paragraph(role, { align: "center", size: 18 }));
  }

  body.push(
    paragraph(
      model.privacyMode
        ? "Contiene datos personales en modo privacidad (identidades parcialmente enmascaradas)."
        : "Contiene datos personales protegidos por la Ley 19.628 y la Ley 21.096.",
      { size: 16, color: "6B7280", spaceBefore: 240 },
    ),
  );

  return body.join("");
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const DOCUMENT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${WORD_NS}">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="21"/>
        <w:szCs w:val="21"/>
        <w:lang w:val="es-CL"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
</w:styles>`;

export function buildIntegralReportDocumentXml(
  model: IntegralReportModel,
): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${WORD_NS}">
  <w:body>
    ${buildDocumentBody(model)}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1021" w:bottom="1134" w:left="1021" w:header="709" w:footer="709" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

/** Serializa el informe como `.docx` (ZIP OOXML) listo para descargar. */
export async function buildIntegralReportDocx(
  model: IntegralReportModel,
): Promise<Blob> {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", CONTENT_TYPES);
  zip.folder("_rels")?.file(".rels", ROOT_RELS);
  const word = zip.folder("word");
  word?.file("document.xml", buildIntegralReportDocumentXml(model));
  word?.file("styles.xml", STYLES);
  word?.folder("_rels")?.file("document.xml.rels", DOCUMENT_RELS);

  return zip.generateAsync({
    type: "blob",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    compression: "DEFLATE",
  });
}
