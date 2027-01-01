/** @license SPDX-License-Identifier: Apache-2.0 */

import { expect, type Locator, type Page } from "@playwright/test";

export const staffEmail = process.env.E2E_STAFF_EMAIL;
export const staffPassword = process.env.E2E_STAFF_PASSWORD;
export const hasStaffCredentials = Boolean(staffEmail && staffPassword);

export async function dismissWelcome(page: Page) {
  const button = page.getByRole("button", {
    name: "Continuar sin iniciar sesión",
    exact: true,
  });
  try {
    if (await button.isVisible().catch(() => false)) {
      // Wait for it to stabilise, then click. If regular click fails due to actionability
      // (animations, overlays), fallback to a JS click which is more resilient.
      await button
        .waitFor?.({ state: "visible", timeout: 15_000 })
        .catch(() => null);
      try {
        await button.click({ timeout: 15_000 });
      } catch {
        // fallback: DOM click
        await button.evaluate((b: HTMLElement) => b.click());
      }
    }
  } catch {
    // ignore any unexpected errors during welcome dismissal
  }
}

/** Espera un locator y devuelve false si no aparece, sin fallar el test. */
export async function isVisibleSoon(
  locator: Locator,
  timeout = 15_000,
): Promise<boolean> {
  return locator
    .waitFor({ state: "visible", timeout })
    .then(() => true)
    .catch(() => false);
}

export async function loginAsStaff(page: Page) {
  await page.goto("/");
  await dismissWelcome(page);

  const loginEmail = page.locator("#login-email");
  await expect(loginEmail).toBeVisible({ timeout: 15_000 });
  await loginEmail.fill(staffEmail ?? "");
  await page.locator("#login-password").fill(staffPassword ?? "");
  await page.locator('form button[type="submit"]').click();
  await expect(
    page
      .getByRole("complementary", { name: "Barra de navegación principal" })
      .getByRole("button", { name: /^Cuenta de / }),
  ).toBeVisible({ timeout: 15_000 });
}
