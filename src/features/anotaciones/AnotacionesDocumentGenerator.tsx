/** @license SPDX-License-Identifier: Apache-2.0 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { CARTA_PAGE_STYLE } from "@/shared/ui/printStyles";
import type { Annotation } from "@/shared/lib/types";
import {
  getCurrentDateStr,
  getSemaphoricStyle,
} from "@/shared/lib/anotacionesUtils";
import DocTypeSelector from "./docgen/DocTypeSelector";
import DocumentForm from "./docgen/DocumentForm";
import DocumentPreview from "./docgen/DocumentPreview";
import DocumentWarnings from "./docgen/DocumentWarnings";
import { useDocumentState } from "./docgen/hooks/useDocumentState";
import { useSelectedAnnotations } from "./docgen/hooks/useSelectedAnnotations";
import GeneratorHeader from "./docgen/components/GeneratorHeader";
import ExportError from "./docgen/components/ExportError";
import PrintHintDialog from "./docgen/components/PrintHintDialog";
import {
  buildLetterAnnotationSummary,
  isLetterAnnotationSummary,
  TITLE_MAP,
  type DocType,
  type LetterContent,
  type LetterAnnotationSummary,
} from "./docgen/DocumentPreview/docTypes";

function isLetterContent(value: unknown): value is LetterContent {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<keyof LetterContent, unknown>;
  return [
    "motivo",
    "descripcion",
    "medida",
    "acuerdos",
    "cierre",
    "observaciones",
  ].every(
    (field) => typeof candidate[field as keyof LetterContent] === "string",
  );
}

function getSnapshotString(
  snapshot: Record<string, unknown> | null | undefined,
  key: string,
): string | null {
  const value = snapshot?.[key];
  return typeof value === "string" ? value : null;
}

function isDocType(value: unknown): value is DocType {
  return (
    value === "amonestacion" ||
    value === "compromiso_conductual" ||
    value === "compromiso_conductual_dupla" ||
    value === "derivacion"
  );
}

interface AnotacionesDocumentGeneratorProps {
  draftRecordId?: string;
  draftEnabled?: boolean;
  student: {
    id: string;
    full_name: string;
    course_id: string;
    rut?: string;
    apoderado_nombre?: string | null;
    teacher_id?: string;
  };
  annotations: Annotation[];
  privacyMode: boolean;
  teachers: Record<string, string>;
  initialDocType?: string;
  negativeCount?: number;
  sourceAnalysisId?: string | null;
  sourceProcessId?: string | null;
  initialContentSnapshot?: Record<string, unknown> | null;
  onMarkProcessed: (
    contentSnapshot: Record<string, unknown>,
    docType: DocType,
  ) => void | Promise<void>;
  isProcessing: boolean;
  processingFeedback?: {
    text: string;
    tone: "info" | "success" | "error";
  } | null;
}

export default function AnotacionesDocumentGenerator({
  draftRecordId,
  draftEnabled = true,
  student,
  annotations,
  privacyMode: _privacyMode,
  teachers,
  initialDocType,
  negativeCount: providedNegativeCount,
  sourceAnalysisId,
  sourceProcessId,
  initialContentSnapshot,
  onMarkProcessed,
  isProcessing,
  processingFeedback,
}: AnotacionesDocumentGeneratorProps) {
  const initialDocTypeApplied = useRef(false);
  const initialSnapshotApplied = useRef(false);
  const negativeAnnotations = annotations.filter((a) => a.type === "Negativa");
  const negativeCount = providedNegativeCount ?? negativeAnnotations.length;
  const semaphoric = getSemaphoricStyle(negativeCount);

  const documentRecordId = `${student.id}:${initialDocType ?? "automatic"}:${draftRecordId ?? sourceProcessId ?? "new"}`;
  const documentState = useDocumentState(documentRecordId, draftEnabled);
  const selectedAnnotations = useSelectedAnnotations(
    annotations,
    documentRecordId,
    draftEnabled,
  );
  const previewRef = useRef<HTMLDivElement>(null);
  const { docType, setDocType, discardDraft: discardDocumentDraft } = documentState;

  const handleDiscardDraft = useCallback(() => {
    const snapshotDocType = getSnapshotString(
      initialContentSnapshot,
      "docType",
    );
    const nextDocType = isDocType(snapshotDocType)
      ? snapshotDocType
      : isDocType(initialDocType)
        ? initialDocType
        : undefined;
    const snapshotLetterContent = initialContentSnapshot?.letterContent;
    discardDocumentDraft({
      docType: nextDocType,
      apoderadoName:
        getSnapshotString(initialContentSnapshot, "apoderadoName") ||
        student.apoderado_nombre ||
        "",
      inspectorName:
        getSnapshotString(initialContentSnapshot, "inspectorName") || "",
      coordinatorName:
        getSnapshotString(initialContentSnapshot, "coordinatorName") || "",
      emittedBy: getSnapshotString(initialContentSnapshot, "emittedBy") || "",
      letterContent: isLetterContent(snapshotLetterContent)
        ? snapshotLetterContent
        : undefined,
    });
    selectedAnnotations.discardSelection();
    setExportError(null);
    setPrintMessage(null);
  }, [
    discardDocumentDraft,
    initialContentSnapshot,
    initialDocType,
    selectedAnnotations,
    student.apoderado_nombre,
  ]);

  useEffect(() => {
    if (documentState.hasRestoredDraft) {
      initialSnapshotApplied.current = true;
      initialDocTypeApplied.current = true;
      return;
    }
    if (!initialContentSnapshot || initialSnapshotApplied.current) return;
    const snapshotDocType = getSnapshotString(
      initialContentSnapshot,
      "docType",
    );
    if (isDocType(snapshotDocType)) {
      setDocType(snapshotDocType);
      initialDocTypeApplied.current = true;
    }
    if (isLetterContent(initialContentSnapshot.letterContent)) {
      documentState.setLetterContent(initialContentSnapshot.letterContent);
    }
    documentState.setApoderadoName(
      getSnapshotString(initialContentSnapshot, "apoderadoName") ||
        student.apoderado_nombre ||
        "",
    );
    documentState.setInspectorName(
      getSnapshotString(initialContentSnapshot, "inspectorName") || "",
    );
    documentState.setCoordinatorName(
      getSnapshotString(initialContentSnapshot, "coordinatorName") || "",
    );
    documentState.setEmittedBy(
      getSnapshotString(initialContentSnapshot, "emittedBy") || "",
    );
    initialSnapshotApplied.current = true;
  }, [
    documentState,
    initialContentSnapshot,
    setDocType,
    student.apoderado_nombre,
  ]);

  useEffect(() => {
    if (documentState.hasRestoredDraft) return;
    if (!initialContentSnapshot && !initialSnapshotApplied.current) {
      documentState.setApoderadoName(student.apoderado_nombre || "");
      initialSnapshotApplied.current = true;
    }
  }, [documentState, initialContentSnapshot, student.apoderado_nombre]);

  useEffect(() => {
    if (documentState.hasRestoredDraft) return;
    if (isDocType(initialDocType) && !initialDocTypeApplied.current) {
      const nextDocType = initialDocType;
      setDocType(nextDocType);
      documentState.loadDefaultLetterContent(nextDocType);
      initialDocTypeApplied.current = true;
    }
  }, [documentState, initialDocType, setDocType]);

  const hasInitialDocType =
    isDocType(initialDocType) ||
    isDocType(getSnapshotString(initialContentSnapshot, "docType"));

  useEffect(() => {
    if (hasInitialDocType) return;
    if (negativeCount >= 10 && docType !== "compromiso_conductual") {
      setDocType("compromiso_conductual");
      documentState.loadDefaultLetterContent("compromiso_conductual");
    } else if (negativeCount < 10 && docType === "compromiso_conductual") {
      setDocType("amonestacion");
      documentState.loadDefaultLetterContent("amonestacion");
    }
  }, [documentState, negativeCount, docType, setDocType, hasInitialDocType]);

  const [exportError, setExportError] = useState<string | null>(null);
  const [printMessage, setPrintMessage] = useState<string | null>(null);
  const [showPrintHint, setShowPrintHint] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);

  const selectedAnnsObjects = selectedAnnotations.selectedAnnsObjects;
  const annotationSummary: LetterAnnotationSummary = useMemo(() => {
    const savedSummary = initialContentSnapshot?.annotationSummary;
    return isLetterAnnotationSummary(savedSummary)
      ? savedSummary
      : buildLetterAnnotationSummary(annotations, selectedAnnsObjects);
  }, [
    annotations,
    initialContentSnapshot?.annotationSummary,
    selectedAnnsObjects,
  ]);
  const dateStr = getCurrentDateStr();
  const title = TITLE_MAP[docType];

  const contentSnapshot = useMemo(
    () => ({
      templateVersion: "disciplinary-letter-v2",
      docType,
      title,
      negativeCount,
      annotationSummary,
      letterContent: documentState.letterContent,
      student: {
        id: student.id,
        fullName: student.full_name,
        course: student.course_id,
        rut: student.rut || null,
      },
      apoderadoName: documentState.apoderadoName,
      inspectorName: documentState.inspectorName,
      coordinatorName: documentState.coordinatorName,
      emittedBy: documentState.emittedBy || "Inspectoria",
      emissionDate: dateStr,
      sourceAnalysisId: sourceAnalysisId || null,
      sourceProcessId: sourceProcessId || null,
    }),
    [
      dateStr,
      docType,
      documentState.apoderadoName,
      documentState.coordinatorName,
      documentState.emittedBy,
      documentState.inspectorName,
      documentState.letterContent,
      negativeCount,
      annotationSummary,
      sourceAnalysisId,
      sourceProcessId,
      student.course_id,
      student.full_name,
      student.id,
      student.rut,
      title,
    ],
  );

  const printFileName = useMemo(
    () =>
      `Carta_${docType}_${student.full_name.replace(/\s+/g, "_")}_${dateStr}`,
    [docType, student.full_name, dateStr],
  );

  const handleAfterPrint = useCallback(() => {
    setPrintMessage(
      "Impresión finalizada. Haga clic en “Marcar como procesada” para confirmar el trámite y registrarlo en el historial.",
    );
  }, []);

  const handlePrintError = useCallback(
    (_location: "onBeforePrint" | "print", error: Error) => {
      setExportError(`Error al imprimir: ${error.message}`);
    },
    [],
  );

  const handlePrint = useReactToPrint({
    contentRef: previewRef,
    documentTitle: printFileName,
    ignoreGlobalStyles: false,
    pageStyle: CARTA_PAGE_STYLE,
    onAfterPrint: handleAfterPrint,
    onPrintError: handlePrintError,
  });

  const handlePrintDoc = () => {
    setExportError(null);
    setShowPrintHint(true);
  };

  const handlePrintHintConfirm = () => {
    setShowPrintHint(false);
    setTimeout(() => handlePrint(), 100);
  };

  const handleOverflowChange = (overflow: boolean) => {
    setHasOverflow(overflow);
  };

  return (
    <div className="space-y-6">
      <ExportError message={exportError} onClose={() => setExportError(null)} />

      {printMessage && (
        <div
          role="status"
          className="rounded-xl border border-grave-200 bg-grave-50 p-4 text-sm text-grave-700"
        >
          {printMessage}
        </div>
      )}

      {hasOverflow && (
        <div
          role="alert"
          className="rounded-xl border border-grave-200 bg-grave-50 p-4 text-sm text-grave-700"
        >
          El contenido supera una hoja Carta (216 x 279 mm) y se imprimirá en
          más de una hoja. Reduzca el texto si desea que quepa en una sola.
        </div>
      )}

      <PrintHintDialog
        isOpen={showPrintHint}
        onConfirm={handlePrintHintConfirm}
        onCancel={() => setShowPrintHint(false)}
      />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="w-full space-y-5">
          <GeneratorHeader
            negativeCount={negativeCount}
            semaphoric={semaphoric}
          />

          <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 shadow-xs">
            <DocTypeSelector
              docType={docType}
              onDocTypeChange={(type: string) => {
                const nextDocType = type as DocType;
                setDocType(nextDocType);
                documentState.loadDefaultLetterContent(nextDocType);
              }}
              hasTenOrMore={negativeCount >= 10}
              negativeCount={negativeCount}
            />

            <DocumentWarnings
              docType={docType}
              negativeCount={negativeCount}
              hasTenOrMore={negativeCount >= 10}
              authorizedBypass={documentState.authorizedBypass}
              onAuthorizedBypass={() =>
                documentState.setAuthorizedBypass((v) => !v)
              }
              authorizedDuplicate={documentState.authorizedDuplicate}
              onAuthorizedDuplicate={() =>
                documentState.setAuthorizedDuplicate((v) => !v)
              }
              isDocLockedByProgress={false}
              existingLetter={null}
              bypassProgressLock={documentState.bypassProgressLock}
              onBypassProgressLock={() =>
                documentState.setBypassProgressLock((v) => !v)
              }
            />
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-xs">
            <h4 className="mb-4 text-sm font-bold text-neutral-900">
              Datos editables y acuerdos de la carta
            </h4>
            <DocumentForm
              docType={docType}
              apoderadoName={documentState.apoderadoName}
              onApoderadoNameChange={documentState.setApoderadoName}
              coordinatorName={documentState.coordinatorName}
              onCoordinatorNameChange={documentState.setCoordinatorName}
              emittedBy={documentState.emittedBy}
              onEmittedByChange={documentState.setEmittedBy}
              letterContent={documentState.letterContent}
              onLetterContentChange={documentState.updateLetterContent}
              onResetLetterContent={() =>
                documentState.resetLetterContent(docType)
              }
              onDiscardDraft={handleDiscardDraft}
              selectedAnnotationsForDoc={Array.from(
                selectedAnnotations.selectedIds,
              )}
              onToggleAnnotation={selectedAnnotations.toggleAnnotation}
              negativeCount={negativeCount}
              annotations={annotations}
            />
          </div>
        </div>
        <div className="lg:sticky lg:top-6 lg:self-start">
          <div className="mb-3 flex items-center justify-between rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-wider text-neutral-500 shadow-xs">
            <span>Vista Previa Oficial (Tamaño Carta • 8.5” × 11”)</span>
          </div>
          <DocumentPreview
            ref={previewRef}
            docType={docType}
            currentName={student.full_name}
            currentCourse={student.course_id}
            currentRut={student.rut || ""}
            currentTeacher={
              teachers[student.course_id] ||
              student.teacher_id ||
              "Sin Profesor"
            }
            coordinatorName={documentState.coordinatorName}
            inspectorName={documentState.inspectorName}
            apoderadoName={documentState.apoderadoName}
            dateStr={dateStr}
            negativeCount={negativeCount}
            selectedAnnsObjects={selectedAnnsObjects}
            annotationSummary={annotationSummary}
            letterContent={documentState.letterContent}
            onPrint={handlePrintDoc}
            onMarkProcessed={() =>
              void onMarkProcessed(contentSnapshot, docType)
            }
            isProcessing={isProcessing}
            processingFeedback={processingFeedback}
            onOverflowChange={handleOverflowChange}
          />
        </div>
      </div>
    </div>
  );
}
