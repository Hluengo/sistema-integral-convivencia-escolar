# ADR-0010: Informe Integral — DOCX con JSZip, PDF por impresión del navegador

## Contexto

El Centro de reportes solo exportaba hojas Excel (`write-excel-file`) y el
pipeline de documentos existente **lee** `.docx` con `docx-preview`, pero no
genera documentos. Convivencia necesitaba un **Informe Integral de Convivencia
Escolar** por estudiante, curso o rango de fechas, con cabecera institucional,
KPIs, detalle de anotaciones, seguimiento de causas y firmas.

Requisitos duros: no sumar dependencias pesadas sin justificarlo, respetar la
arquitectura FSD (`shared` no importa `features`), y que el documento salga en
formatos usables por el colegio (Word, PDF, HTML).

## Decisión

1. **Un modelo puro de informe** (`features/reports/integral/integralReportModel.ts`)
   que recibe datos ya cargados y calcula KPIs, alcance, hitos y enmascaramiento.
   Es la única fuente de verdad para las tres salidas y se testea sin red.
2. **DOCX generado a mano sobre OOXML + JSZip** (`integralReportDocx.ts`).
   JSZip ya estaba presente como dependencia transitiva de `docx-preview`; se
   declaró explícitamente en `package.json` (`^3.10.2`) para no depender del
   hoisting de npm. No se agregó `docx` ni `docxtemplater`.
3. **PDF vía impresión del navegador** (`printIntegralReportPdf`): se abre el
   HTML autocontenido con `@page A4` y se lanza el diálogo de impresión, donde
   el usuario elige «Guardar como PDF». No se agregó `jspdf`/`pdf-lib`.
4. **Lectura de datos aislada** en
   `shared/api/services/integralReport.service.ts`: estudiantes con curso,
   `inspectorate_records` y expedientes hidratados con `fetchCausaDetails`
   (checklist + bitácora). Topes: 1.000 anotaciones y 30 expedientes con
   detalle por informe.
5. **Cabecera institucional tolerante a roles**: se intenta
   `/api/admin/institution` (dirección, RUT, director) y, si el usuario no es
   admin, se cae a `/api/institution/settings` (nombre y logo).

## Alternativas consideradas

- **`docx` (npm)**: genera DOCX con comodidad, pero suma ~1 MB al bundle y una
  API nueva para un informe de texto y tablas.
- **HTML renombrado a `.doc`**: Word lo abre, pero muestra advertencias de
  formato y pierde tablas con estilos.
- **`jspdf` + `html2canvas`**: convierte el informe en imágenes, sin texto
  seleccionable ni accesible; además infla el bundle.
- **Generar el PDF en el servidor** (Puppeteer): costo de infraestructura en
  Vercel y tiempo de arranque, desproporcionado para un documento de texto.

## Consecuencias

- **Positivas**: cero dependencias nuevas de generación; el bundle solo suma
  JSZip al chunk del Centro de reportes.
- **Positivas**: una sola estructura de datos alimenta DOCX, HTML y PDF, con 13
  tests unitarios (filtros, KPIs, fechas en `America/Santiago`, enmascaramiento,
  escape HTML/XML).
- **Positivas**: el HTML es autocontenido (se puede archivar o adjuntar) y el
  DOCX abre en Word, LibreOffice y Google Docs.
- **Negativas**: el PDF depende del diálogo del navegador; si el usuario bloquea
  ventanas emergentes, se muestra un error explícito.
- **Negativas**: el DOCX no incrusta el logo institucional (solo su nombre); el
  logo sí aparece en HTML/PDF.
- **Mitigación**: `escapeHtml`/`escapeXml` sobre todo texto libre y tope de
  expedientes con aviso visible cuando el alcance excede el límite.
