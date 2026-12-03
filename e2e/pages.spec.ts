import { expect, test } from "@playwright/test";

const pages = [
  { path: "/", heading: "Planifică-ți călătoria prin Brașov" },
  { path: "/planificator", heading: "Planificator de călătorii" },
  { path: "/harta", heading: "Harta rețelei" },
  { path: "/linii", heading: "Linii RATBV" },
  { path: "/linii/4", heading: "Linia 4" },
  { path: "/statii", heading: "Stații RATBV" },
  { path: "/statii/centru", heading: "Centru" },
  { path: "/orare", heading: "Orare RATBV" },
  { path: "/orare/4", heading: "Orar linia 4" },
  { path: "/alerte", heading: "Alerte de transport" },
  { path: "/favorite", heading: "Favorite" },
  { path: "/despre", heading: "Despre proiect" },
  { path: "/confidentialitate", heading: "Confidențialitate" },
  { path: "/cookies", heading: "Cookie-uri" },
];

for (const pageDetails of pages) {
  test(`se încarcă ${pageDetails.path}`, async ({ page }) => {
    await page.goto(pageDetails.path);
    await expect(page.getByRole("heading", { name: pageDetails.heading }).first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "ro");
  });
}

test("consimțământul cookie poate fi refuzat", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Consimțământ cookie-uri" });
  await expect(banner).toBeVisible();
  await banner.getByRole("button", { name: "Doar necesare" }).click();
  await expect(banner).toBeHidden();
});

test("o linie poate fi adăugată la favorite", async ({ page }) => {
  await page.goto("/linii/4");
  await page.getByRole("button", { name: "Adaugă la favorite" }).click();
  await page.goto("/favorite");
  await expect(page.getByRole("link", { name: /Linia 4/ })).toBeVisible();
});

test("sidebar-ul mobil se deschide la cerere", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Deschide meniul" }).click();
  await expect(page.getByRole("link", { name: "Harta rețelei" })).toBeVisible();
});
