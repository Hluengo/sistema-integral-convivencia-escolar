/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ANNOTATION_FILTER_OPTIONS,
  getAnnotationEmptyMessage,
  getAnnotationRange,
  matchesCartaStatusFilter,
  matchesAnnotationFilter,
  matchesCourseFilter,
  compareCourseLabels,
  WITHOUT_COURSE_FILTER,
} from "./annotationStudentFilters";

describe("annotationStudentFilters", () => {
  it("expone Todos y nombra el alcance disciplinario de Con registro", () => {
    assert.deepEqual(
      ANNOTATION_FILTER_OPTIONS.map(({ key, label }) => [key, label]),
      [
        ["todos", "Todos"],
        ["con_registro", "Con registro disciplinario"],
        ["sin_carta", "Sin carta"],
        ["amonestacion", "Amonestación"],
        ["compromiso", "Compromiso"],
        ["derivacion", "Derivación"],
      ],
    );
  });

  it("distingue conjunto vacío, filtro disciplinario sin coincidencias y filtros generales", () => {
    assert.equal(
      getAnnotationEmptyMessage({
        studentCount: 0,
        filteredCount: 0,
        activeFilter: "todos",
        hasSearchOrCourseFilter: false,
      }),
      "No hay estudiantes registrados para este periodo.",
    );
    assert.equal(
      getAnnotationEmptyMessage({
        studentCount: 807,
        filteredCount: 0,
        activeFilter: "con_registro",
        hasSearchOrCourseFilter: false,
      }),
      "No hay estudiantes con registros disciplinarios para el periodo seleccionado.",
    );
    assert.equal(
      getAnnotationEmptyMessage({
        studentCount: 807,
        filteredCount: 0,
        activeFilter: "todos",
        hasSearchOrCourseFilter: true,
      }),
      "No se encontraron estudiantes con los filtros seleccionados.",
    );
  });

  it("Todos incluye estudiantes sin anotaciones positivas, negativas ni carta", () => {
    assert.equal(
      matchesAnnotationFilter({ annotations_count: 0 }, "todos"),
      true,
    );
    assert.equal(
      matchesAnnotationFilter(
        { annotations_count: 0, effective_letter_type: null },
        "con_registro",
      ),
      false,
    );
  });

  it("incluye en Con Registro a estudiantes Sin Carta desde una anotación negativa", () => {
    const range = getAnnotationRange("con_registro");

    assert.deepEqual(range, [1, Number.POSITIVE_INFINITY]);
    assert.deepEqual(
      [0, 1, 4, 5, 15].filter((count) => {
        if (!range) return false;
        return count >= range[0] && count <= range[1];
      }),
      [1, 4, 5, 15],
    );
  });

  it("clasifica Sin Carta únicamente entre 1 y 4 anotaciones negativas", () => {
    const range = getAnnotationRange("sin_carta");

    assert.deepEqual(range, [1, 4]);
    assert.deepEqual(
      [0, 1, 4, 5].filter((count) => {
        if (!range) return false;
        return count >= range[0] && count <= range[1];
      }),
      [1, 4],
    );
  });

  it("mantiene sin cambios los rangos de las medidas disciplinarias", () => {
    assert.deepEqual(getAnnotationRange("amonestacion"), [5, 9]);
    assert.deepEqual(getAnnotationRange("compromiso"), [10, 14]);
    assert.deepEqual(getAnnotationRange("derivacion"), [
      15,
      Number.POSITIVE_INFINITY,
    ]);
  });

  it("clasifica en Derivación una carta procesada aunque el conteo sea 14", () => {
    const student = {
      annotations_count: 14,
      effective_letter_type: "Ficha de Derivación" as const,
    };

    assert.equal(matchesAnnotationFilter(student, "derivacion"), true);
    assert.equal(matchesAnnotationFilter(student, "compromiso"), false);
  });

  it("no deja como Sin Carta a quien tiene una constancia física vigente", () => {
    const student = {
      annotations_count: 4,
      effective_letter_type: "Amonestación Escrita" as const,
    };

    assert.equal(matchesAnnotationFilter(student, "sin_carta"), false);
    assert.equal(matchesAnnotationFilter(student, "amonestacion"), true);
  });

  it("combina el filtro de curso sin excluir estudiantes cuando se seleccionan todos", () => {
    const student = { course_id: "curso-3a" };

    assert.equal(matchesCourseFilter(student, ""), true);
    assert.equal(matchesCourseFilter(student, "curso-3a"), true);
    assert.equal(matchesCourseFilter(student, "curso-4a"), false);
  });

  it("ordena los cursos por nivel y letra", () => {
    const courses = [
      "2° Medio B",
      "1° Básico B",
      "1° Medio A",
      "8° Básico A",
      "1° Básico A",
      "2° Básico A",
    ].sort(compareCourseLabels);

    assert.deepEqual(courses, [
      "1° Básico A",
      "1° Básico B",
      "2° Básico A",
      "8° Básico A",
      "1° Medio A",
      "2° Medio B",
    ]);
  });

  it("permite identificar estudiantes sin curso asignado", () => {
    assert.equal(
      matchesCourseFilter({ course_id: "" }, WITHOUT_COURSE_FILTER),
      true,
    );
    assert.equal(
      matchesCourseFilter({ course_id: "curso-3a" }, WITHOUT_COURSE_FILTER),
      false,
    );
  });

  it("filtra estudiantes por estado de carta", () => {
    const student = { cartaStatuses: ["Procesada"] };

    assert.equal(matchesCartaStatusFilter(student, ""), true);
    assert.equal(matchesCartaStatusFilter(student, "Procesada"), true);
    assert.equal(matchesCartaStatusFilter(student, "Pendiente"), false);
    assert.equal(
      matchesCartaStatusFilter({ cartaStatuses: undefined }, "Archivada"),
      false,
    );
  });
});
