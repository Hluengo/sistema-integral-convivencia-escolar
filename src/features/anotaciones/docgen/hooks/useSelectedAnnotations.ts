/** @license SPDX-License-Identifier: Apache-2.0 */

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { z } from "zod";
import type { Annotation } from "@/shared/lib/types";
import { useSessionDraftKey } from "@/shared/lib/hooks/useSessionDraftKey";
import {
  clearSessionDraft,
  readSessionDraft,
  writeSessionDraft,
} from "@/shared/lib/sessionDraft";

const selectionSchema = z.object({ ids: z.array(z.string()) });

export function useSelectedAnnotations(
  annotations: Annotation[],
  recordId: string,
  enabled = true,
) {
  const scopedKey = useSessionDraftKey("letter-selection", recordId);
  const draftKey = enabled ? scopedKey : null;
  const suppressDraftWriteRef = useRef(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () =>
      new Set(
        readSessionDraft(
          draftKey,
          {
            ids: annotations
              .filter((a) => a.type === "Negativa")
              .map((a) => a.id),
          },
          selectionSchema,
        ).ids,
      ),
  );
  useEffect(() => {
    if (!enabled) clearSessionDraft(scopedKey);
  }, [enabled, scopedKey]);

  useEffect(() => {
    if (suppressDraftWriteRef.current) {
      suppressDraftWriteRef.current = false;
      return;
    }
    writeSessionDraft(draftKey, { ids: [...selectedIds] });
  }, [draftKey, resetVersion, selectedIds]);

  const selectedAnnsObjects = useMemo(
    () => annotations.filter((a) => selectedIds.has(a.id)),
    [annotations, selectedIds],
  );

  const toggleAnnotation = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAllNegative = useCallback(() => {
    const negIds = annotations.reduce<Set<string>>((acc, a) => {
      if (a.type === "Negativa") acc.add(a.id);
      return acc;
    }, new Set());
    setSelectedIds(negIds);
  }, [annotations]);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const discardSelection = useCallback(() => {
    suppressDraftWriteRef.current = true;
    clearSessionDraft(scopedKey);
    setSelectedIds(
      new Set(
        annotations
          .filter((annotation) => annotation.type === "Negativa")
          .map((annotation) => annotation.id),
      ),
    );
    setResetVersion((version) => version + 1);
  }, [annotations, scopedKey]);

  return {
    selectedIds,
    selectedAnnsObjects,
    toggleAnnotation,
    selectAllNegative,
    clearSelection,
    discardSelection,
    hasSelection: selectedIds.size > 0,
  };
}
