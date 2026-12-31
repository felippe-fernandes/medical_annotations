/** Headers de segurança em página, API e arquivo estático, e nenhuma tela violando a CSP. */
import { expect, test } from "@playwright/test";
import { login, newEmail } from "./helpers";

const EXPECTED = {
  "content-security-policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "strict-transport-security": "max-age=63072000",
};

for (const path of ["/", "/login", "/relatorio", "/api/patients", "/api/auth/get-session", "/icon.svg", "/nao-existe"]) {
  test(`headers em ${path}`, async ({ request }) => {
    expect((await request.get(path, { maxRedirects: 0 })).headers()).toMatchObject(EXPECTED);
  });
}

test("as telas abrem sem violar a política", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Permissions policy|Refused to/i.test(message.text())) blocked.push(message.text());
  });
  await login(page, newEmail("headers"));
  for (const path of ["/dashboard", "/patients/new", "/medications", "/mais", "/ajuda"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
  }
  expect(blocked).toEqual([]);
});
