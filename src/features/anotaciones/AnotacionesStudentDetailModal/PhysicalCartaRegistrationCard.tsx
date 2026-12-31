/** @license SPDX-License-Identifier: Apache-2.0 */

import { useState } from "react";
import { z } from "zod";
import { ClipboardCheck, Plus, X } from "lucide-react";
import type { CartaDisciplinaria } from "@/shared/lib/types";
import {
  getPhysicalCartaBaselineType,
  getSuggestedLetterType,
  mapDocTypeToLetterType,
  type LetterType,
} from "@/shared/lib/domain/disciplinaryStage";
import { usePhysicalCartaRegistration } from "@/shared/lib/hooks/usePhysicalCartaRegistration";
import { formatDate } from "./constants";
import {
  getCurrentSchoolYear,
  getYearFromDateOnly,
  nowDateOnly,
} from "@/shared/lib/dateUtils";
import Button from "@/shared/ui/Button";
import { useSessionDraftKey } from "@/shared/lib/hooks/useSessionDraftKey";
import {
  clearSessionDraft,
  readSessionDraft,
  writeSessionDraft,
} from "@/shared/lib/sessionDraft";

const PHYSICAL_LETTER_TYPES: Array<Exclude<LetterType, "Ficha de Derivación">> =
  ["Amonestación Escrita", "Carta de Compromiso Conductual"];

interface PhysicalCartaRegistrationCardProps {
  studentId: string;
  cartas: CartaDisciplinaria[];
  negativeCount: number;
  onRegistered: () => void | Promise<void>;
}

export default function PhysicalCartaRegistrationCard({
  studentId,
  cartas,
  negativeCount,
  onRegistered,
}: PhysicalCartaRegistrationCardProps) {
  const today = nowDateOnly();
  const schoolYear = getCurrentSchoolYear();
  const physicalCartas = cartas.filter((carta) => {
    const cartaYear =
      carta.school_year ?? getYearFromDateOnly(carta.emission_date);
    return (
      carta.origin === "physical" &&
      carta.status !== "Anulada" &&
      cartaYear === schoolYear
    );
  });
  const physicalBaselineType = getPhysicalCartaBaselineType(cartas, schoolYear);
  const requiredLetterType = mapDocTypeToLetterType(
    getSuggestedLetterType(negativeCount),
  );
  const outstandingLetterType = mapDocTypeToLetterType(
    getSuggestedLetterType(negativeCount, physicalBaselineType),
  );
  const registeredTypes = new Set(
    physicalCartas.map((carta) => carta.letter_type),
  );
  const allPhysicalTypesRegistered = PHYSICAL_LETTER_TYPES.every((type) =>
    registeredTypes.has(type),
  );
  const initialType =
    registeredTypes.has("Amonestación Escrita") &&
    !registeredTypes.has("Carta de Compromiso Conductual")
      ? "Carta de Compromiso Conductual"
      : "Amonestación Escrita";
  const draftKey = useSessionDraftKey("physical-carta", studentId);
  const initialDraft = readSessionDraft(
    draftKey,
    { letterType: initialType, emissionDate: today, observations: "" },
    z
      .object({
        letterType: z.enum([
          "Amonestación Escrita",
          "Carta de Compromiso Conductual",
        ]),
        emissionDate: z.string(),
        observations: z.string().max(1000),
      })
      .partial(),
  );
  const [showForm, setShowForm] = useState(
    Boolean(initialDraft.observations || initialDraft.emissionDate !== today),
  );
  const [letterType, setLetterType] = useState<
    Exclude<
      LetterType,
      | "Ficha de Derivación"
      | "Compromiso Conductual - Derivación a Dupla Psicosocial"
    >
  >(
    initialDraft.letterType as Exclude<
      LetterType,
      | "Ficha de Derivación"
      | "Compromiso Conductual - Derivación a Dupla Psicosocial"
    >,
  );
  const [emissionDate, setEmissionDate] = useState(initialDraft.emissionDate);
  const [observations, setObservations] = useState(initialDraft.observations);
  const updateDraft = (
    patch: Partial<{
      letterType: Exclude<
        LetterType,
        | "Ficha de Derivación"
        | "Compromiso Conductual - Derivación a Dupla Psicosocial"
      >;
      emissionDate: string;
      observations: string;
    }>,
  ) => {
    writeSessionDraft(draftKey, {
      letterType,
      emissionDate,
      observations,
      ...patch,
    });
  };
  const [message, setMessage] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);
  const { isRegistering, registerPhysicalCarta } = usePhysicalCartaRegistration(
    {
      onRegistered,
    },
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    const result = await registerPhysicalCarta({
      studentId,
      letterType,
      emissionDate,
      observations,
    });
    setHasError(!result.ok);
    setMessage(result.message);
    if (result.ok) {
      clearSessionDraft(draftKey);
      setShowForm(false);
      setObservations("");
      setLetterType(
        letterType === "Amonestación Escrita"
          ? "Carta de Compromiso Conductual"
          : "Amonestación Escrita",
      );
    }
  };

  const discardDraft = () => {
    clearSessionDraft(draftKey);
    setLetterType(initialType);
    setEmissionDate(today);
    setObservations("");
    setMessage(null);
  };

  return (
    <section className="rounded-xl border border-brand-200 bg-brand-50/50 p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-900">
              Carta física existente
            </h3>
            <p className="mt-1 max-w-2xl text-xs text-neutral-600">
              Registra una carta emitida fuera de la plataforma. Esta constancia
              no suma anotaciones ni genera un documento digital.
            </p>
          </div>
        </div>
        <Button
          variant="custom"
          onClick={() => {
            setShowForm((visible) => !visible);
            setMessage(null);
          }}
          disabled={allPhysicalTypesRegistered}
          className="rounded-lg border border-brand-300 bg-white px-3 py-2 text-xs font-bold text-brand-800 hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {allPhysicalTypesRegistered
            ? "Constancias registradas"
            : showForm
              ? "Cancelar"
              : "Registrar carta física"}
        </Button>
      </div>

      {physicalCartas.length > 0 && (
        <div className="mt-4 space-y-2">
          {physicalCartas.map((carta) => (
            <div
              key={carta.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-200 bg-white px-3 py-2 text-xs"
            >
              <span className="font-bold text-neutral-900">
                {carta.letter_type}
              </span>
              <span className="text-neutral-500">
                Fecha física: {formatDate(carta.emission_date)}
              </span>
            </div>
          ))}
          {physicalBaselineType && (
            <p className="text-xs font-semibold text-brand-800">
              {outstandingLetterType
                ? `Constancia procesada. Por el conteo actual corresponde ${outstandingLetterType}.`
                : requiredLetterType
                  ? `Constancia procesada: acredita ${physicalBaselineType} para el conteo actual.`
                  : "Constancia procesada. No hay una carta exigible por el conteo actual."}
            </p>
          )}
        </div>
      )}

      {showForm && (
        <form
          className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-brand-200 bg-white p-4 md:grid-cols-2"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <label
            htmlFor="physical-letter-type"
            className="text-xs font-semibold text-neutral-700"
          >
            Tipo de carta física
            <select
              id="physical-letter-type"
              value={letterType}
              onChange={(event) => {
                const nextType = event.target.value as Exclude<
                  LetterType,
                  | "Ficha de Derivación"
                  | "Compromiso Conductual - Derivación a Dupla Psicosocial"
                >;
                setLetterType(nextType);
                updateDraft({ letterType: nextType });
              }}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
            >
              {PHYSICAL_LETTER_TYPES.map((type) => (
                <option
                  key={type}
                  value={type}
                  disabled={registeredTypes.has(type)}
                >
                  {type}
                  {registeredTypes.has(type) ? " · ya registrada" : ""}
                </option>
              ))}
            </select>
          </label>
          <label
            htmlFor="physical-letter-date"
            className="text-xs font-semibold text-neutral-700"
          >
            Fecha de la carta
            <input
              id="physical-letter-date"
              aria-label="Fecha de la carta física"
              type="date"
              required
              min={`${schoolYear}-01-01`}
              max={today}
              value={emissionDate}
              onChange={(event) => {
                setEmissionDate(event.target.value);
                updateDraft({ emissionDate: event.target.value });
              }}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
            />
          </label>
          <label
            htmlFor="physical-letter-observations"
            className="text-xs font-semibold text-neutral-700 md:col-span-2"
          >
            Observación opcional
            <textarea
              id="physical-letter-observations"
              aria-label="Observación de la carta física"
              rows={2}
              maxLength={1000}
              value={observations}
              onChange={(event) => {
                setObservations(event.target.value);
                updateDraft({ observations: event.target.value });
              }}
              placeholder="Ej.: Carta firmada y archivada en expediente físico."
              className="mt-1 w-full resize-y rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
            />
          </label>
          <div className="md:col-span-2 flex justify-between items-center">
            <Button
              type="submit"
              variant="custom"
              disabled={isRegistering || registeredTypes.has(letterType)}
              className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              {isRegistering ? "Guardando..." : "Guardar constancia"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={discardDraft}
              disabled={isRegistering}
            >
              Descartar borrador
            </Button>
          </div>
        </form>
      )}

      {message && (
        <p
          role={hasError ? "alert" : "status"}
          className={`mt-3 text-xs font-semibold ${hasError ? "text-gravisima-700" : "text-leve-700"}`}
        >
          {message}
        </p>
      )}
    </section>
  );
}
