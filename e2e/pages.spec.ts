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
    await expect(
      page.getByRole("heading", { name: pageDetails.heading }).first(),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "ro");
  });
}

test("afișează toate liniile din feed în listele de trasee și orare", async ({
  page,
}) => {
  const manifestResponse = await page.request.get("/data/manifest.json");
  const manifest = (await manifestResponse.json()) as { routes: string };
  const routesResponse = await page.request.get(manifest.routes);
  const routes = (await routesResponse.json()) as Array<{ id: string }>;

  expect(routes.length).toBeGreaterThan(2);

  await page.goto("/linii");
  await expect(page.locator('main a[href^="/linii/"]')).toHaveCount(
    routes.length,
  );

  await page.goto("/orare");
  await expect(page.locator('main a[href^="/orare/"]')).toHaveCount(
    routes.length,
  );
});

test("harta arată trasee și stațiile liniei selectate", async ({ page }) => {
  await page.goto("/harta");
  const map = page.locator(".leaflet-container");
  await expect(map).toBeVisible();
  await expect(page.getByRole("heading", { name: "Legendă" })).toBeVisible();
  await expect(map.locator(".leaflet-control-attribution")).toContainText(
    "OpenStreetMap",
  );
  await expect(
    page.getByRole("button", { name: "Arată linia 1 — Triaj" }),
  ).toBeVisible();
  expect(
    await map.locator(".leaflet-overlay-pane path").count(),
  ).toBeGreaterThan(0);
  expect(await map.locator(".network-route-endpoint-label").count()).toBe(0);

  const routePath = map.locator(".network-route-path").last();
  const routeStrokeWidth = await routePath.getAttribute("stroke-width");
  await routePath.hover({ force: true });
  const tooltip = map.locator(".network-route-tooltip");
  await expect(tooltip).toContainText(/^Linia /);
  await expect(routePath).toHaveAttribute(
    "stroke-width",
    routeStrokeWidth ?? "",
  );
  expect(
    await map
      .locator(".network-route-path")
      .evaluateAll((paths) =>
        Array.from(
          new Set(paths.map((path) => path.getAttribute("stroke-width"))),
        ),
      ),
  ).toEqual(["4"]);
  const routeNumber = (await tooltip.innerText()).match(/^Linia ([^ —]+)/)?.[1];
  expect(routeNumber).toBeTruthy();
  await routePath.click({ force: true });
  await expect(
    page.getByRole("heading", { name: new RegExp(`^Linia ${routeNumber}:`) }),
  ).toBeVisible();

  await page.getByRole("combobox", { name: "Linie" }).click();
  await page.getByRole("option", { name: /Linia 1 — Triaj/ }).click();

  await expect(page.getByRole("heading", { name: /Linia 1:/ })).toBeVisible();
  await expect(map.locator(".network-route-endpoint-label").first()).toHaveText(
    "1",
  );
  expect(await map.locator(".leaflet-marker-icon").count()).toBeGreaterThan(0);
  await expect(page.locator("section ol li").first()).toBeVisible();

  const line1 = page.getByRole("button", { name: /^Arată linia 1 —/ });
  const line4 = page.getByRole("button", { name: /^Arată linia 4 —/ });
  await expect(line1).toHaveAttribute("aria-pressed", "true");
  await line1.click();
  await expect(line1).toHaveAttribute("aria-pressed", "false");
  await line1.click();
  await line4.click();
  await expect(line1).toHaveAttribute("aria-pressed", "true");
  await expect(line4).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: "Linii evidențiate (2)" }),
  ).toBeVisible();
  expect(
    await map.locator(".network-route-endpoint-label").count(),
  ).toBeGreaterThan(2);
});

test("pagina unei linii afișează harta cu linia preselectată", async ({
  page,
}) => {
  await page.goto("/linii/1");
  const mapSection = page.getByRole("region", { name: "Traseul pe hartă" });
  const map = mapSection.locator(".leaflet-container");

  await expect(map).toBeVisible();
  await expect(
    mapSection.getByRole("combobox", { name: "Linie" }),
  ).toContainText("Linia 1 — Triaj");
  await expect(
    mapSection.getByRole("heading", { name: "Legendă" }),
  ).toHaveCount(0);
  const outboundTab = page.getByRole("tab", { name: "Sens dus" });
  const inboundTab = page.getByRole("tab", { name: "Sens întors" });
  await expect(outboundTab).toHaveAttribute("aria-selected", "true");
  await inboundTab.click();
  await expect(inboundTab).toHaveAttribute("aria-selected", "true");
  await inboundTab.press("ArrowLeft");
  await expect(outboundTab).toHaveAttribute("aria-selected", "true");
  expect(await map.locator(".network-route-path").count()).toBeGreaterThan(0);
  expect(
    await map.locator(".network-route-endpoint-label").count(),
  ).toBeGreaterThan(0);
});

test("tema se schimbă și persistă după reîncărcare", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Activează tema întunecată" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("ratbv-theme")))
    .toBe("dark");

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Activează tema luminoasă" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test("calendarul se deschide în dialog și afișează datele inline", async ({
  page,
}) => {
  await page.goto("/planificator");
  await page
    .getByRole("button", { name: "Selectează data și ora plecării" })
    .click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".p-datepicker")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Salvează" })).toBeVisible();
});

test("consimțământul publicitar poate fi ales și schimbat", async ({
  page,
}) => {
  await page.goto("/");
  const banner = page.getByRole("region", {
    name: "Informare despre cookie-uri",
  });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText(
    "Momentan nu este conectată nicio rețea publicitară",
  );
  await banner.getByRole("button", { name: "Acceptă personalizarea" }).click();
  await expect(banner).toBeHidden();
  await expect(
    page.locator(
      'script[src*="googlesyndication.com"], script[src*="doubleclick.net"], script[src*="facebook.net"]',
    ),
  ).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("cookie_consent")))
    .toBe("personalizate");

  await page.goto("/cookies");
  await page.getByRole("button", { name: "Setări cookie-uri" }).click();
  await page
    .getByRole("region", { name: "Informare despre cookie-uri" })
    .getByRole("button", { name: "Doar reclame generale" })
    .click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("cookie_consent")))
    .toBe("generale");
});

test("afișează numai promovarea proprie aprobată pentru public general", async ({
  page,
}) => {
  await page.goto("/");
  const ad = page.getByRole("article", { name: "Reclamă de sus 1" });
  await expect(ad).toContainText("Planifică-ți călătoria prin Brașov");
  await expect(ad.getByRole("link", { name: "Deschide" })).toHaveAttribute(
    "href",
    "/planificator",
  );
  await expect(
    page.locator(
      'script[src*="googlesyndication.com"], script[src*="doubleclick.net"], script[src*="facebook.net"]',
    ),
  ).toHaveCount(0);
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
  const menu = page.getByRole("button", { name: "Deschide meniul" });
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("link", { name: "Harta rețelei" })).toBeVisible();
});
