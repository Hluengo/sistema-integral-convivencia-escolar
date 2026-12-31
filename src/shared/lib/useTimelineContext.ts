/** @license SPDX-License-Identifier: Apache-2.0 */

import { createContext, useContext } from "react";
import type { Causa, ChecklistItem, UserRole } from "./types";
import type { ManualBitacoraEntryInput } from "./hooks/useBitacoraLog";

interface TimelineContextValue {
  causa: Causa;
  currentRole: UserRole;
  privacyMode: boolean;
  onUpdateCausa: (updated: Causa) => void;

  expandedStages: Record<string, boolean>;
  setExpandedStages: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;

  registeringItemId: string | null;
  setRegisteringItemId: React.Dispatch<React.SetStateAction<string | null>>;
  regName: string;
  setRegName: React.Dispatch<React.SetStateAction<string>>;
  regObservations: string;
  setRegObservations: React.Dispatch<React.SetStateAction<string>>;
  regFileName: string;
  setRegFileName: React.Dispatch<React.SetStateAction<string>>;
  regFile: File | null;
  regText: string;
  setRegText: React.Dispatch<React.SetStateAction<string>>;
  regActionDate: string;
  setRegActionDate: React.Dispatch<React.SetStateAction<string>>;
  isSavingRegistration: boolean;
  registrationError: string | null;
  documentScope: "causa" | "incidente";
  setDocumentScope: React.Dispatch<React.SetStateAction<"causa" | "incidente">>;
  handleStartRegister: (item: ChecklistItem) => void;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleSaveRegistration: (itemId: string) => Promise<void>;
  handleResetRegistration: (itemId: string) => void;
  discardRegistrationDraft: () => void;

  documents: { name: string; url: string; scope: "causa" | "incidente" }[];
  isUploadingDocument: boolean;
  documentError: string | null;
  handleAttachDocument: (itemId: string, file: File | null) => Promise<void>;
  handleRemoveDocument: (
    itemId: string,
    fileName?: string,
    filePath?: string,
  ) => Promise<void>;

  createManualLog: (input: ManualBitacoraEntryInput) => Promise<string>;
  isCreatingManualLog: boolean;
  manualLogError: string | null;
  resetManualLogError: () => void;
}

export const TimelineContext = createContext<TimelineContextValue | null>(null);

export function useTimelineContext() {
  const ctx = useContext(TimelineContext);
  if (!ctx) {
    throw new Error(
      "useTimelineContext debe usarse dentro de TimelineProvider",
    );
  }
  return ctx;
}
