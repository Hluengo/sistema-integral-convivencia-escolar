/** @license SPDX-License-Identifier: Apache-2.0 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { CartaDisciplinaria } from "../../lib/types";

process.env.VITE_SUPABASE_URL ??= "https://example.supabase.co";
process.env.VITE_SUPABASE_ANON_KEY ??= "anon-key-for-unit-tests";

/**
 * Cadena de query builder encadenable para mockear `supabase.from(...)`.
 * Cada llamada registra la tabla y permite inyectar el resultado final.
 */
class MockQueryBuilder<T> {
  table: string;
  result: { data: T | null; error: Error | null };

  constructor(table: string, result: { data: T | null; error: Error | null }) {
    this.table = table;
    this.result = result;
  }

  select(_columns?: string) {
    return this;
  }
  eq(_column: string, _value: unknown) {
    return this;
  }
  gte(_column: string, _value: unknown) {
    return this;
  }
  lt(_column: string, _value: unknown) {
    return this;
  }
  in(_column: string, _values: unknown[]) {
    return this;
  }
  is(_column: string, _value: unknown) {
    return this;
  }
  order(_column: string, _opts?: { ascending?: boolean }) {
    return this;
  }
  limit(_n: number) {
    return this;
  }
  range(_from: number, _to: number) {
    return this;
  }
  single() {
    return this.result;
  }
  maybeSingle() {
    return this.result;
  }
  insert(_row: Record<string, unknown>) {
    return this;
  }
  update(_row: Record<string, unknown>) {
    return this;
  }
  async then(
    onFulfilled?: (value: { data: T | null; error: Error | null }) => unknown,
  ): Promise<unknown> {
    return onFulfilled ? onFulfilled(this.result) : this.result;
  }
}

interface MutableSupabase {
  from: (table: string) => MockQueryBuilder<unknown>;
  rpc: (
    fn: string,
    params?: unknown,
  ) => Promise<{ data: unknown; error: Error | null }>;
}

function installFromMock(
  resultForTable: (table: string) => { data: unknown; error: Error | null },
) {
  return import("../lib/supabase").then(({ supabase }) => {
    const mutable = supabase as unknown as MutableSupabase;
    const originalFrom = mutable.from;
    const originalRpc = mutable.rpc;
    const originalConsoleError = console.error;
    mutable.from = (table) =>
      new MockQueryBuilder(table, resultForTable(table) as never);
    mutable.rpc = async () => ({ data: null, error: null });
    console.error = () => undefined;
    return {
      restore() {
        mutable.from = originalFrom;
        mutable.rpc = originalRpc;
        console.error = originalConsoleError;
      },
    };
  });
}

function makeCarta(
  overrides: Partial<CartaDisciplinaria> = {},
): CartaDisciplinaria {
  return {
    id: "carta-1",
    student_id: "student-1",
    letter_type: "Amonestación Escrita",
    emission_date: "2026-08-01",
    status: "Vigente",
    emitted_by: "Inspectoría",
    supervisor_name: undefined,
    apoderado_name: "Apoderado",
    annotations_count: 5,
    origin: "platform",
    school_year: 2026,
    student_name: "Estudiante",
    course: "8° Básico A",
    regulation_basis: "RICE 2026",
    observations: undefined,
    created_at: "2026-08-01T12:00:00.000Z",
    content_snapshot: null,
    ...overrides,
  };
}

describe("resolveCartaWorkflowStatus", () => {
  it("retorna none cuando no hay carta", async () => {
    const { resolveCartaWorkflowStatus } = await import("./cartas.service");
    assert.equal(resolveCartaWorkflowStatus(null), "none");
    assert.equal(resolveCartaWorkflowStatus(undefined), "none");
  });

  it("retorna annulled cuando la carta está anulada o tiene evento annulled", async () => {
    const { resolveCartaWorkflowStatus } = await import("./cartas.service");
    assert.equal(
      resolveCartaWorkflowStatus(makeCarta({ status: "Anulada" })),
      "annulled",
    );
    assert.equal(
      resolveCartaWorkflowStatus(
        makeCarta({ annulled_at: "2026-08-02T10:00:00.000Z" }),
      ),
      "annulled",
    );
  });

  it("retorna archived cuando la carta fue archivada", async () => {
    const { resolveCartaWorkflowStatus } = await import("./cartas.service");
    assert.equal(
      resolveCartaWorkflowStatus(makeCarta({ workflow_status: "archived" })),
      "archived",
    );
    assert.equal(
      resolveCartaWorkflowStatus(
        makeCarta({ archived_at: "2026-08-02T10:00:00.000Z" }),
      ),
      "archived",
    );
  });

  it("retorna completed para cartas físicas o con eventos de trámite", async () => {
    const { resolveCartaWorkflowStatus } = await import("./cartas.service");
    assert.equal(
      resolveCartaWorkflowStatus(makeCarta({ origin: "physical" })),
      "completed",
    );
    assert.equal(
      resolveCartaWorkflowStatus(makeCarta({ workflow_status: "completed" })),
      "completed",
    );
    assert.equal(
      resolveCartaWorkflowStatus(
        makeCarta({ printed_at: "2026-08-02T10:00:00.000Z" }),
      ),
      "completed",
    );
    assert.equal(
      resolveCartaWorkflowStatus(
        makeCarta({ registered_at: "2026-08-02T10:00:00.000Z" }),
      ),
      "completed",
    );
    assert.equal(
      resolveCartaWorkflowStatus(
        makeCarta({ processed_manually_at: "2026-08-02T10:00:00.000Z" }),
      ),
      "completed",
    );
  });

  it("retorna pending en caso contrario", async () => {
    const { resolveCartaWorkflowStatus } = await import("./cartas.service");
    assert.equal(resolveCartaWorkflowStatus(makeCarta()), "pending");
    assert.equal(
      resolveCartaWorkflowStatus(
        makeCarta({ suggested_at: "2026-08-01T10:00:00.000Z" }),
      ),
      "pending",
    );
  });
});

describe("getCartaWorkflowLabel", () => {
  it("traduce cada estado a español chileno", async () => {
    const { getCartaWorkflowLabel } = await import("./cartas.service");
    assert.equal(getCartaWorkflowLabel(null), "Sin carta requerida");
    assert.equal(
      getCartaWorkflowLabel(makeCarta({ status: "Anulada" })),
      "Carta anulada",
    );
    assert.equal(
      getCartaWorkflowLabel(makeCarta({ workflow_status: "archived" })),
      "Carta archivada",
    );
    assert.equal(
      getCartaWorkflowLabel(makeCarta({ origin: "physical" })),
      "Carta realizada",
    );
    assert.equal(getCartaWorkflowLabel(makeCarta()), "Carta pendiente");
    assert.equal(
      getCartaWorkflowLabel(
        makeCarta({ suggested_at: "2026-08-01T10:00:00.000Z" }),
      ),
      "Carta sugerida",
    );
  });
});

describe("registerPhysicalCartaForStudent", () => {
  it("valida el input con Zod y retorna mensaje de error", async () => {
    const { registerPhysicalCartaForStudent } =
      await import("./cartas.service");
    const result = await registerPhysicalCartaForStudent({
      studentId: "no-es-uuid",
      letterType: "Amonestación Escrita",
      emissionDate: "2026-08-01",
    });
    assert.equal(result.ok, false);
    assert.match(result.message, /no es válido|válida/i);
  });

  it("registra vía RPC y devuelve el id de la carta", async () => {
    const [{ supabase }, { registerPhysicalCartaForStudent }] =
      await Promise.all([
        import("../lib/supabase"),
        import("./cartas.service"),
      ]);
    const mutable = supabase as unknown as MutableSupabase;
    const originalRpc = mutable.rpc;
    const originalConsoleError = console.error;
    mutable.rpc = async () => ({ data: "carta-fisica-1", error: null });
    console.error = () => undefined;
    try {
      const result = await registerPhysicalCartaForStudent({
        studentId: "11111111-1111-4111-8111-111111111111",
        letterType: "Carta de Compromiso Conductual",
        emissionDate: "2026-08-01",
        observations: "Registro físico",
      });
      assert.equal(result.ok, true);
      assert.equal(result.cartaId, "carta-fisica-1");
    } finally {
      mutable.rpc = originalRpc;
      console.error = originalConsoleError;
    }
  });

  it("traduce el error de duplicado 23505 a mensaje amigable", async () => {
    const [{ supabase }, { registerPhysicalCartaForStudent }] =
      await Promise.all([
        import("../lib/supabase"),
        import("./cartas.service"),
      ]);
    const mutable = supabase as unknown as MutableSupabase;
    const originalRpc = mutable.rpc;
    const originalConsoleError = console.error;
    mutable.rpc = async () => ({
      data: null,
      error: Object.assign(new Error("duplicate"), { code: "23505" }),
    });
    console.error = () => undefined;
    try {
      const result = await registerPhysicalCartaForStudent({
        studentId: "11111111-1111-4111-8111-111111111111",
        letterType: "Amonestación Escrita",
        emissionDate: "2026-08-01",
      });
      assert.equal(result.ok, false);
      assert.equal(
        result.message,
        "Esta carta física ya está registrada para el mismo año.",
      );
    } finally {
      mutable.rpc = originalRpc;
      console.error = originalConsoleError;
    }
  });
});

describe("updateCartaApoderadoNombre", () => {
  it("rechaza nombres vacíos sin llamar al RPC", async () => {
    const { updateCartaApoderadoNombre } = await import("./cartas.service");
    assert.equal(await updateCartaApoderadoNombre("carta-1", "  "), false);
  });

  it("persiste el nombre mediante el RPC seguro", async () => {
    const [{ supabase }, { updateCartaApoderadoNombre }] = await Promise.all([
      import("../lib/supabase"),
      import("./cartas.service"),
    ]);
    const mutable = supabase as unknown as MutableSupabase;
    const originalRpc = mutable.rpc;
    let received: unknown;
    mutable.rpc = async (fn, params) => {
      received = { fn, params };
      return { data: true, error: null };
    };
    try {
      assert.equal(
        await updateCartaApoderadoNombre("carta-1", "  Ana Apoderada  "),
        true,
      );
      assert.deepEqual(received, {
        fn: "update_carta_apoderado_nombre",
        params: {
          p_carta_id: "carta-1",
          p_apoderado_nombre: "Ana Apoderada",
        },
      });
    } finally {
      mutable.rpc = originalRpc;
    }
  });
});

describe("fetchCourseCartaRanking", () => {
  it("mapea las filas del RPC a items del ranking", async () => {
    const [{ supabase }, { fetchCourseCartaRanking }] = await Promise.all([
      import("../lib/supabase"),
      import("./cartas.service"),
    ]);
    const mutable = supabase as unknown as MutableSupabase;
    const originalRpc = mutable.rpc;
    const originalConsoleError = console.error;
    mutable.rpc = async (fn, params) => {
      assert.equal(fn, "get_course_carta_ranking_for_year");
      assert.deepEqual(params, { p_school_year: 2024 });
      return {
        data: [
          {
            course_name: "8° Básico A",
            amonestacion_count: 4,
            compromiso_count: 2,
            derivacion_count: 1,
            total_count: 7,
          },
          {
            course_name: "",
            amonestacion_count: 0,
            compromiso_count: 0,
            derivacion_count: 0,
            total_count: 0,
          },
        ],
        error: null,
      };
    };
    console.error = () => undefined;
    try {
      const ranking = await fetchCourseCartaRanking(2024);
      assert.equal(ranking.length, 2);
      assert.equal(ranking[0].course_name, "8° Básico A");
      assert.equal(ranking[0].total_count, 7);
      assert.equal(ranking[1].course_name, "Sin curso");
    } finally {
      mutable.rpc = originalRpc;
      console.error = originalConsoleError;
    }
  });

  it("propaga el error cuando el RPC no está disponible", async () => {
    const [{ supabase }, { fetchCourseCartaRanking }] = await Promise.all([
      import("../lib/supabase"),
      import("./cartas.service"),
    ]);
    const mutable = supabase as unknown as MutableSupabase;
    const originalRpc = mutable.rpc;
    const originalConsoleError = console.error;
    mutable.rpc = async () => ({
      data: null,
      error: new Error("RPC not found"),
    });
    console.error = () => undefined;
    try {
      await assert.rejects(fetchCourseCartaRanking(), /RPC/);
    } finally {
      mutable.rpc = originalRpc;
      console.error = originalConsoleError;
    }
  });
});

describe("fetchCartaTableStates", () => {
  afterEach(async () => {
    // Restaurado dentro de cada test vía el mock; aquí solo se asegura el orden.
  });

  it("retorna vacío cuando no hay cartas", async () => {
    const install = await installFromMock(() => ({ data: [], error: null }));
    try {
      const { fetchCartaTableStates } = await import("./cartas.service");
      const states = await fetchCartaTableStates();
      assert.deepEqual(states, {});
    } finally {
      install.restore();
    }
  });

  it("propaga el error cuando falla la lectura", async () => {
    const install = await installFromMock(() => ({
      data: null,
      error: new Error("boom"),
    }));
    try {
      const { fetchCartaTableStates } = await import("./cartas.service");
      await assert.rejects(fetchCartaTableStates(), /boom/);
    } finally {
      install.restore();
    }
  });

  it("pagina más de 500 cartas sin cortar el estado de tabla", async () => {
    const allCartas = Array.from({ length: 501 }, (_, index) =>
      makeCarta({
        id: `carta-${index + 1}`,
        student_id: `s-${index + 1}`,
      }),
    );
    const pages = [allCartas.slice(0, 500), allCartas.slice(500)];
    let cartaCalls = 0;
    const install = await installFromMock((table) => {
      if (table === "cartas_disciplinarias") {
        return { data: pages[cartaCalls++] ?? [], error: null };
      }
      return { data: [], error: null };
    });
    try {
      const { fetchCartaTableStates } = await import("./cartas.service");
      const states = await fetchCartaTableStates();
      assert.equal(cartaCalls, 2);
      assert.equal(Object.keys(states).length, 501);
      assert.ok(states["s-501"]);
    } finally {
      install.restore();
    }
  });

  it("agrupa cartas por estudiante y resuelve su estado de tabla", async () => {
    const carta = makeCarta({ id: "carta-1", student_id: "s-1" });
    const install = await installFromMock((table) => {
      if (table === "cartas_disciplinarias")
        return { data: [carta], error: null };
      if (table === "carta_events") return { data: [], error: null };
      return { data: [], error: null };
    });
    try {
      const { fetchCartaTableStates } = await import("./cartas.service");
      const states = await fetchCartaTableStates();
      assert.ok(states["s-1"]);
      assert.equal(typeof states["s-1"].workflowStatus, "string");
      assert.ok(
        ["pending", "completed", "archived", "none"].includes(
          states["s-1"].workflowStatus,
        ),
      );
    } finally {
      install.restore();
    }
  });
});

describe("isSupersedableCarta", () => {
  it("acepta la vigente pendiente y conserva el historial cerrado", async () => {
    const { isSupersedableCarta } = await import("./cartas.service");
    assert.equal(isSupersedableCarta("Vigente", []), true);
    assert.equal(
      isSupersedableCarta("Vigente", ["suggested", "printed"]),
      true,
    );
    assert.equal(isSupersedableCarta("Anulada", []), false);
    assert.equal(isSupersedableCarta("Vigente", ["processed_manually"]), false);
    assert.equal(isSupersedableCarta("Vigente", ["archived"]), false);
    assert.equal(isSupersedableCarta(null, []), false);
  });
});

describe("updateCartaStatus", () => {
  it("reintenta cuando otro actor cambió las observaciones entre la lectura y el update", async (t) => {
    const reads = ["Observación inicial", "Observación inicial\n\nOtro cambio"];
    let readIndex = 0;
    const updates: Array<Record<string, unknown>> = [];
    t.mock.method(
      MockQueryBuilder.prototype,
      "maybeSingle",
      function (this: MockQueryBuilder<unknown>) {
        const observations = reads[Math.min(readIndex, reads.length - 1)];
        readIndex += 1;
        return { data: { observations }, error: null } as never;
      },
    );
    t.mock.method(
      MockQueryBuilder.prototype,
      "update",
      function (
        this: MockQueryBuilder<unknown>,
        payload: Record<string, unknown>,
      ) {
        updates.push(payload);
        // El primer update no afecta filas (conflicto); el segundo sí.
        this.result = {
          data: updates.length === 1 ? [] : [{ id: "carta-1" }],
          error: null,
        } as never;
        return this;
      },
    );

    const install = await installFromMock(() => ({ data: null, error: null }));
    try {
      const { updateCartaStatus } = await import("./cartas.service");
      const ok = await updateCartaStatus(
        "carta-1",
        "Anulada",
        "Anulación administrativa",
      );
      assert.equal(ok, true);
      assert.equal(updates.length, 2);
      assert.equal(updates[1].status, "Anulada");
      assert.match(
        String(updates[1].observations),
        /Observación inicial\n\nOtro cambio/,
      );
    } finally {
      install.restore();
    }
  });

  it("deja un testigo aunque no venga motivo, para que el CAS detecte al segundo actor", async (t) => {
    t.mock.method(MockQueryBuilder.prototype, "maybeSingle", function () {
      return { data: { observations: null }, error: null } as never;
    });
    const updates: Array<Record<string, unknown>> = [];
    t.mock.method(
      MockQueryBuilder.prototype,
      "update",
      function (
        this: MockQueryBuilder<unknown>,
        payload: Record<string, unknown>,
      ) {
        updates.push(payload);
        this.result = { data: [{ id: "carta-1" }], error: null } as never;
        return this;
      },
    );

    const install = await installFromMock(() => ({ data: null, error: null }));
    try {
      const { updateCartaStatus } = await import("./cartas.service");
      const ok = await updateCartaStatus("carta-1", "Cumplida");
      assert.equal(ok, true);
      assert.equal(updates[0].status, "Cumplida");
      // Sin testigo el segundo actor no se detecta: la carta queda sin
      // observaciones y el `is("observations", null)` sigue siendo verdadero.
      assert.equal(updates[0].observations, "Cambio de estado a Cumplida");
    } finally {
      install.restore();
    }
  });
});
