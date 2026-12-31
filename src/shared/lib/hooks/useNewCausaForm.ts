/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { FieldErrors, Resolver } from "react-hook-form";
import {
  newCausaFormSchema,
  newCausaDraftSchema,
  type NewCausaFormValues,
} from "../schemas/newCausaForm";
import {
  clearSessionDraft,
  readSessionDraft,
  writeSessionDraft,
} from "../sessionDraft";
import { useSessionDraftKey } from "./useSessionDraftKey";

export const NEW_CAUSA_FORM_DEFAULTS: NewCausaFormValues = {
  selectedCourseId: "",
  selectedStudentId: "",
  newEstNombre: "",
  newEstRut: "",
  newInfTipo: "Grave",
  conductaRiceId: "",
  newAulaSegura: false,
  newObs: "",
  newResponsable: "",
};

const NEW_CAUSA_FORM_FIELDS = Object.keys(NEW_CAUSA_FORM_DEFAULTS) as Array<
  keyof NewCausaFormValues
>;

function isNewCausaFormField(
  field: unknown,
): field is keyof NewCausaFormValues {
  return (
    typeof field === "string" &&
    NEW_CAUSA_FORM_FIELDS.includes(field as keyof NewCausaFormValues)
  );
}

export const newCausaFormResolver: Resolver<NewCausaFormValues> = async (
  values,
) => {
  const result = newCausaFormSchema.safeParse(values);
  if (result.success) {
    return { values: result.data, errors: {} };
  }

  const errors: FieldErrors<NewCausaFormValues> = {};
  for (const issue of result.error.issues) {
    const [field] = issue.path;
    if (isNewCausaFormField(field) && !errors[field]) {
      errors[field] = {
        type: issue.code,
        message: issue.message,
      };
    }
  }

  return { values: {}, errors };
};

export function useNewCausaForm() {
  const draftKey = useSessionDraftKey("new-causa");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const form = useForm<NewCausaFormValues>({
    defaultValues: readSessionDraft(
      draftKey,
      NEW_CAUSA_FORM_DEFAULTS,
      newCausaDraftSchema,
    ),
    mode: "onChange",
    resolver: newCausaFormResolver,
  });
  const suppressDraftWriteRef = useRef(false);
  useEffect(() => {
    const subscription = form.watch((values) => {
      if (suppressDraftWriteRef.current) {
        suppressDraftWriteRef.current = false;
        return;
      }
      writeSessionDraft(draftKey, values);
    });
    return () => subscription.unsubscribe();
  }, [draftKey, form]);
  const { reset, setValue } = form;

  const openCreateForm = useCallback(() => {
    setShowCreateForm(true);
  }, []);

  const closeCreateForm = useCallback(() => {
    setShowCreateForm(false);
  }, []);

  const resetFormDraft = useCallback(() => {
    suppressDraftWriteRef.current = true;
    reset(NEW_CAUSA_FORM_DEFAULTS);
    clearSessionDraft(draftKey);
    queueMicrotask(() => {
      suppressDraftWriteRef.current = false;
    });
  }, [draftKey, reset]);

  const resetCreateForm = useCallback(() => {
    resetFormDraft();
    setShowCreateForm(false);
  }, [resetFormDraft]);

  const discardCreateFormDraft = useCallback(() => {
    resetFormDraft();
  }, [resetFormDraft]);

  const setCourse = useCallback(
    (courseId: string) => {
      setValue("selectedCourseId", courseId, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("selectedStudentId", "", { shouldDirty: true });
      setValue("newEstNombre", "", { shouldDirty: true, shouldValidate: true });
      setValue("newEstRut", "", { shouldDirty: true, shouldValidate: true });
    },
    [setValue],
  );

  const setStudent = useCallback(
    (studentId: string, nombre: string, rut: string) => {
      setValue("selectedStudentId", studentId, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("newEstNombre", nombre, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("newEstRut", rut, { shouldDirty: true, shouldValidate: true });
    },
    [setValue],
  );

  return {
    form,
    showCreateForm,
    openCreateForm,
    closeCreateForm,
    resetCreateForm,
    discardCreateFormDraft,
    setCourse,
    setStudent,
  };
}
