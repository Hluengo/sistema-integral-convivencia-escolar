/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatChileNumber } from "./numberFormat";

describe("formatChileNumber", () => {
  it("usa separador de miles chileno", () => {
    assert.equal(formatChileNumber(1251), "1.251");
    assert.equal(formatChileNumber(12580), "12.580");
  });

  it("preserva porcentajes enteros", () => {
    assert.equal(formatChileNumber(100), "100");
  });
});
