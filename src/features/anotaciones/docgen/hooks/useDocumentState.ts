/** @license SPDX-License-Identifier: Apache-2.0 */

import { useState, useCallback, useEffect, useRef } from "react";
import { z } from "zod";
import { useSessionDraftKey } from "@/shared/lib/hooks/useSessionDraftKey";
import {
  clearSessionDraft,
  readSessionDraft,
  writeSessionDraft,
} from "@/shared/lib/sessionDraft";
import {
  DEFAULT_LETTER_CONTENT,
  type DocType,
  type LetterContent,
} from "../DocumentPreview/docTypes";

const DOCUMENT_DEFAULTS = {
  docType: "amonestacion" as DocType,
  apoderadoName: "",
  inspectorName: "",
  coordinatorName: "",
  emittedBy: "",
  compromisoStatus: "pendiente",
  customCommitments: [] as string[],
  letterContent: DEFAULT_LETTER_CONTENT.amonestacion,
  letterContentTouched: false,
};
const documentDraftSchema = z
  .object({
    docType: z.enum([
      "amonestacion",
      "compromiso_conductual",
      "compromiso_conductual_dupla",
      "derivacion",
    ]),
    apoderadoName: z.string(),
    inspectorName: z.string(),
    coordinatorName: z.string(),
    emittedBy: z.string(),
    compromisoStatus: z.string(),
    customCommitments: z.array(z.string()),
    letterContentTouched: z.boolean(),
    letterContent: z.object({
      motivo: z.string(),
      descripcion: z.string(),
      medida: z.string(),
      acuerdos: z.string(),
      cierre: z.string(),
      observaciones: z.string(),
    }),
  })
  .partial();

export interface DocumentDraftResetValues {
  docType?: DocType;
  apoderadoName?: string;
  inspectorName?: string;
  coordinatorName?: string;
  emittedBy?: string;
  compromisoStatus?: string;
  customCommitments?: string[];
  letterContent?: LetterContent;
}

export function useDocumentState(recordId: string, enabled = true) {
  const scopedKey = useSessionDraftKey("letter", recordId);
  const draftKey = enabled ? scopedKey : null;
  const suppressDraftWriteRef = useRef(false);
  const [draftResetVersion, setDraftResetVersion] = useState(0);
  const [draft] = useState(() =>
    readSessionDraft(draftKey, DOCUMENT_DEFAULTS, documentDraftSchema),
  );
  const [docType, setDocType] = useState<DocType>(draft.docType);
  const [apoderadoName, setApoderadoName] = useState(draft.apoderadoName);
  const [inspectorName, setInspectorName] = useState(draft.inspectorName);
  const [coordinatorName, setCoordinatorName] = useState(draft.coordinatorName);
  const [emittedBy, setEmittedBy] = useState(draft.emittedBy);
  const [compromisoStatus, setCompromisoStatus] = useState(
    draft.compromisoStatus,
  );
  const [customCommitments, setCustomCommitments] = useState<string[]>(
    draft.customCommitments,
  );
  const [letterContent, setLetterContentState] = useState<LetterContent>(
    draft.letterContent,
  );
  const [letterContentTouched, setLetterContentTouched] = useState(
    draft.letterContentTouched,
  );
  const [authorizedBypass, setAuthorizedBypass] = useState(false);
  const [authorizedDuplicate, setAuthorizedDuplicate] = useState(false);
  const [bypassProgressLock, setBypassProgressLock] = useState(false);

  // Limpieza terminal: cuando la carta ya no admite edición (procesada,
  // anulada o archivada), el borrador de trabajo deja de ser válido.
  useEffect(() => {
    if (!enabled) clearSessionDraft(scopedKey);
  }, [enabled, scopedKey]);

  useEffect(() => {
    if (suppressDraftWriteRef.current) {
      suppressDraftWriteRef.current = false;
      return;
    }
    writeSessionDraft(draftKey, {
      docType,
      apoderadoName,
      inspectorName,
      coordinatorName,
      emittedBy,
      compromisoStatus,
      customCommitments,
      letterContent,
      letterContentTouched,
    });
  }, [
    draftKey,
    draftResetVersion,
    docType,
    apoderadoName,
    inspectorName,
    coordinatorName,
    emittedBy,
    compromisoStatus,
    customCommitments,
    letterContent,
    letterContentTouched,
  ]);

  const discardDraft = useCallback(
    (values: DocumentDraftResetValues = {}) => {
      const nextDocType = values.docType ?? DOCUMENT_DEFAULTS.docType;
      suppressDraftWriteRef.current = true;
      clearSessionDraft(scopedKey);
      setDocType(nextDocType);
      setApoderadoName(values.apoderadoName ?? DOCUMENT_DEFAULTS.apoderadoName);
      setInspectorName(values.inspectorName ?? DOCUMENT_DEFAULTS.inspectorName);
      setCoordinatorName(
        values.coordinatorName ?? DOCUMENT_DEFAULTS.coordinatorName,
      );
      setEmittedBy(values.emittedBy ?? DOCUMENT_DEFAULTS.emittedBy);
      setCompromisoStatus(
        values.compromisoStatus ?? DOCUMENT_DEFAULTS.compromisoStatus,
      );
      setCustomCommitments(
        values.customCommitments ?? DOCUMENT_DEFAULTS.customCommitments,
      );
      setLetterContentState(
        values.letterContent ?? DEFAULT_LETTER_CONTENT[nextDocType],
      );
      setLetterContentTouched(false);
      setAuthorizedBypass(false);
      setAuthorizedDuplicate(false);
      setBypassProgressLock(false);
      setDraftResetVersion((version) => version + 1);
    },
    [scopedKey],
  );

  const setLetterContent = useCallback((next: LetterContent) => {
    setLetterContentState(next);
    setLetterContentTouched(true);
  }, []);

  const updateLetterContent = useCallback(
    (field: keyof LetterContent, value: string) => {
      setLetterContentState((prev) => ({ ...prev, [field]: value }));
      setLetterContentTouched(true);
    },
    [],
  );

  const loadDefaultLetterContent = useCallback(
    (nextDocType: DocType) => {
      if (!letterContentTouched || nextDocType !== docType) {
        setLetterContentState(DEFAULT_LETTER_CONTENT[nextDocType]);
        setLetterContentTouched(false);
      }
    },
    [docType, letterContentTouched],
  );

  const resetLetterContent = useCallback(
    (nextDocType: DocType = docType) => {
      setLetterContentState(DEFAULT_LETTER_CONTENT[nextDocType]);
      setLetterContentTouched(false);
    },
    [docType],
  );

  const handleAddCustomCommitment = useCallback((text: string) => {
    if (text.trim()) {
      setCustomCommitments((prev) => [...prev, text.trim()]);
    }
  }, []);

  const handleRemoveCustomCommitment = useCallback((index: number) => {
    setCustomCommitments((prev) => prev.filter((_, i) => i !== index));
  }, []);

  return {
    hasRestoredDraft: draft !== DOCUMENT_DEFAULTS,
    docType,
    setDocType,
    apoderadoName,
    setApoderadoName,
    inspectorName,
    setInspectorName,
    coordinatorName,
    setCoordinatorName,
    emittedBy,
    setEmittedBy,
    compromisoStatus,
    setCompromisoStatus,
    customCommitments,
    letterContent,
    setLetterContent,
    discardDraft,
    updateLetterContent,
    loadDefaultLetterContent,
    resetLetterContent,
    letterContentTouched,
    authorizedBypass,
    setAuthorizedBypass,
    authorizedDuplicate,
    setAuthorizedDuplicate,
    bypassProgressLock,
    setBypassProgressLock,
    handleAddCustomCommitment,
    handleRemoveCustomCommitment,
  };
}
