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
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(pageDetails.path);
    await expect(
      page.getByRole("heading", { name: pageDetails.heading }).first(),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "ro");
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  });
}

test("planificatorul afișează harta rețelei fără legendă", async ({ page }) => {
  await page.goto("/planificator");
  await expect(
    page.getByRole("button", { name: "Caută variante" }),
  ).toBeEnabled({
    timeout: 30_000,
  });

  const map = page.locator(".leaflet-container");
  await expect(map).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole("heading", { name: "Harta rețelei" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Legendă" })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Linie" })).toBeVisible();
  expect(await map.locator(".network-route-path").count()).toBeGreaterThan(0);
});

test("grupează stațiile duplicate în ambele comboboxuri", async ({ page }) => {
  await page.goto("/planificator");
  await expect(
    page.getByRole("button", { name: "Caută variante" }),
  ).toBeEnabled({
    timeout: 30_000,
  });

  for (const [label, placeholder] of [
    ["Stația de plecare", "Caută stația de plecare..."],
    ["Stația de destinație", "Caută stația de destinație..."],
  ]) {
    const combobox = page.getByRole("combobox", { name: label });
    await combobox.click();
    await page.getByPlaceholder(placeholder).fill("Saturn");
    await expect(
      page.getByRole("option", { name: "Saturn", exact: true }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("option", { name: "Livada Poștei", exact: true }),
    ).toHaveCount(0);
    await page.getByRole("option", { name: "Saturn", exact: true }).click();
    await expect(combobox).toContainText("Saturn");
  }
});

test("textul liniilor respectă contrastul WCAG AA în ambele teme", async ({
  page,
}) => {
  await page.goto("/linii");

  for (const theme of ["light", "dark"] as const) {
    const isDark = await page
      .locator("html")
      .evaluate((element) => element.classList.contains("dark"));
    if (isDark !== (theme === "dark")) {
      await page
        .getByRole("button", {
          name:
            theme === "dark"
              ? "Activează tema întunecată"
              : "Activează tema luminoasă",
        })
        .click();
    }

    await expect
      .poll(() =>
        page
          .locator("html")
          .evaluate((element) => element.classList.contains("dark")),
      )
      .toBe(theme === "dark");
    const lowContrastText = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Canvas 2D context is unavailable.");

      const rgba = (color: string) => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data];
      };
      const luminance = (color: number[]) => {
        const [red, green, blue] = color.slice(0, 3).map((channel) => {
          const value = channel / 255;
          return value <= 0.04045
            ? value / 12.92
            : ((value + 0.055) / 1.055) ** 2.4;
        });
        return red * 0.2126 + green * 0.7152 + blue * 0.0722;
      };
      const contrast = (first: number[], second: number[]) => {
        const firstLuminance = luminance(first);
        const secondLuminance = luminance(second);
        return (
          (Math.max(firstLuminance, secondLuminance) + 0.05) /
          (Math.min(firstLuminance, secondLuminance) + 0.05)
        );
      };

      return [
        ...document.querySelectorAll(
          "h1, h2, h3, p, a, button, span, li, label",
        ),
      ]
        .filter(
          (element) =>
            element.textContent?.trim() &&
            element.getClientRects().length &&
            !element.closest(".sr-only"),
        )
        .flatMap((element) => {
          let ancestor: Element | null = element;
          const backgrounds: number[][] = [];
          while (ancestor) {
            const color = rgba(getComputedStyle(ancestor).backgroundColor);
            if (color[3] > 0) {
              backgrounds.push(color);
            }
            ancestor = ancestor.parentElement;
          }

          const foreground = rgba(getComputedStyle(element).color);
          let backgroundColor = [255, 255, 255, 255];
          for (const layer of backgrounds.reverse()) {
            const opacity = layer[3] / 255;
            backgroundColor = [0, 1, 2].map(
              (channel) =>
                layer[channel] * opacity +
                backgroundColor[channel] * (1 - opacity),
            );
          }
          const ratio = contrast(foreground, backgroundColor);
          return ratio < 4.5
            ? [
                {
                  text: element.textContent?.trim(),
                  ratio,
                },
              ]
            : [];
        });
    });

    expect(lowContrastText, `Low-contrast text in ${theme} theme`).toEqual([]);
  }
});

test("afișează pe hartă linia din varianta selectată", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: ((event: ErrorEvent) => void) | null = null;

      postMessage(message: { type: string; id?: number }) {
        if (message.type !== "search" || message.id === undefined) return;
        window.setTimeout(() => {
          this.onmessage?.(
            new MessageEvent("message", {
              data: {
                id: message.id,
                journeys: [
                  {
                    departureTime: 36000,
                    arrivalTime: 36600,
                    transfers: 0,
                    legs: [
                      {
                        type: "ride",
                        fromStopId: "stop-a",
                        toStopId: "stop-b",
                        departureTime: 36000,
                        arrivalTime: 36600,
                        route: {
                          id: "1",
                          shortName: "1",
                          name: "Triaj - Livada Poștei",
                          color: "#075985",
                        },
                        stopCount: 1,
                      },
                    ],
                  },
                ],
              },
            }),
          );
        }, 0);
      }

      terminate() {}
    }

    Object.defineProperty(window, "Worker", { value: FakeWorker });
  });

  await page.goto("/planificator");
  await expect(
    page.getByRole("button", { name: "Caută variante" }),
  ).toBeEnabled({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Caută variante" }).click();
  await expect(
    page.getByRole("heading", { name: "Harta variantei 1" }),
  ).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Linie" })).toContainText(
    "Linia 1",
  );
  expect(
    await page.locator(".leaflet-container .network-route-path").count(),
  ).toBeGreaterThan(0);
});

test("afișează un mesaj când căutarea nu găsește variante", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class EmptyWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: ((event: ErrorEvent) => void) | null = null;

      postMessage(message: { type: string; id?: number }) {
        if (message.type !== "search" || message.id === undefined) return;
        window.setTimeout(() => {
          this.onmessage?.(
            new MessageEvent("message", {
              data: { id: message.id, journeys: [] },
            }),
          );
        }, 0);
      }

      terminate() {}
    }

    Object.defineProperty(window, "Worker", { value: EmptyWorker });
  });

  await page.goto("/planificator");
  const searchButton = page.getByRole("button", { name: "Caută variante" });
  await expect(searchButton).toBeEnabled({ timeout: 30_000 });
  await searchButton.click();
  await expect(page.getByRole("status")).toContainText(
    "Nu am găsit variante pentru această căutare",
  );
});

test("geocodarea nu trimite limba română nesuportată de Photon", async ({
  page,
}) => {
  const geocoderUrls: string[] = [];
  await page.route("https://photon.komoot.io/api/**", async (route) => {
    geocoderUrls.push(route.request().url());
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ type: "FeatureCollection", features: [] }),
    });
  });

  await page.goto("/planificator");
  await expect(
    page.getByRole("button", { name: "Caută variante" }),
  ).toBeEnabled({ timeout: 30_000 });
  for (const label of ["plecare", "destinație"]) {
    const requestCount = geocoderUrls.length;
    await page
      .getByRole("textbox", { name: `Caută adresă pentru ${label}` })
      .fill("Saturn");
    await expect.poll(() => geocoderUrls.length).toBe(requestCount + 1);
  }

  expect(
    geocoderUrls.every((url) => new URL(url).searchParams.get("lang") !== "ro"),
  ).toBe(true);
  await expect(page.getByText("Geocodarea a răspuns cu HTTP 400.")).toHaveCount(
    0,
  );
});

test("filtrează adresele în județul Brașov și păstrează rezultatul selectat", async ({
  page,
}) => {
  const geocoderUrls: string[] = [];
  await page.route("https://photon.komoot.io/api/**", async (route) => {
    geocoderUrls.push(route.request().url());
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        type: "FeatureCollection",
        features: [
          {
            geometry: { type: "Point", coordinates: [28.5839, 43.8316] },
            properties: {
              name: "Saturn",
              city: "Mangalia",
              county: "Constanța",
            },
          },
          {
            geometry: { type: "Point", coordinates: [25.6355, 45.6345] },
            properties: {
              name: "Saturn",
              city: "Brașov",
              county: "Brașov",
            },
          },
        ],
      }),
    });
  });

  await page.goto("/planificator");
  for (const label of ["plecare", "destinație"]) {
    const input = page.getByRole("textbox", {
      name: `Caută adresă pentru ${label}`,
    });
    await input.fill("Saturn");
    const results = page.getByRole("list", {
      name: `Adrese pentru ${label}`,
    });
    await expect(
      results.getByRole("button", { name: "Saturn, Brașov", exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      results.getByRole("button", { name: /Mangalia|Constanța/ }),
    ).toHaveCount(0);

    await results
      .getByRole("button", { name: "Saturn, Brașov", exact: true })
      .click();
    await expect(input).toHaveValue("Saturn, Brașov");
    const stationSelector = page.getByRole("combobox", {
      name: label === "plecare" ? "Stația de plecare" : "Stația de destinație",
    });
    await expect(stationSelector).not.toContainText(
      label === "plecare" ? "Alege stația de plecare" : "Alege destinația",
    );
  }

  expect(geocoderUrls).toHaveLength(2);
  for (const requestUrl of geocoderUrls) {
    const url = new URL(requestUrl);
    expect(url.searchParams.get("bbox")).toBe("24.6,45.3,26.3,46.2");
    expect(url.searchParams.get("lat")).toBe("45.6579");
    expect(url.searchParams.get("lon")).toBe("25.6012");
  }
});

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
  await routePath.dispatchEvent("click");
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

test("harta se adaptează pe mobil și nu acoperă sidebarul desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/harta");
  const map = page.locator(".leaflet-container");
  await expect(map).toBeVisible({ timeout: 15_000 });

  const mobileSize = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(mobileSize.content).toBeLessThanOrEqual(mobileSize.viewport);
  const mobileMapBounds = await map.boundingBox();
  expect(mobileMapBounds).not.toBeNull();
  expect(mobileMapBounds!.x + mobileMapBounds!.width).toBeLessThanOrEqual(
    mobileSize.viewport,
  );

  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 800 });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
      mapRight: document
        .querySelector(".leaflet-container")
        ?.getBoundingClientRect().right,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.mapRight).toBeLessThanOrEqual(dimensions.viewport);
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  const sidebarToggle = page.getByRole("button", {
    name: "Restrânge sau extinde meniul",
  });
  await expect(sidebarToggle).toBeVisible();
  await sidebarToggle.click();

  const collapsedSidebar = page.locator(
    '[data-slot="sidebar"][data-collapsible="icon"]',
  );
  await expect(collapsedSidebar).toBeVisible();
  const menuButton = collapsedSidebar.locator('[data-sidebar="menu-button"]');
  await expect(menuButton.first().locator("svg")).toBeVisible();
  await expect
    .poll(async () => (await menuButton.first().boundingBox())?.width)
    .toBeLessThanOrEqual(40);

  const desktopMapBounds = await map.boundingBox();
  const sidebarBounds = await collapsedSidebar.boundingBox();
  expect(desktopMapBounds).not.toBeNull();
  expect(sidebarBounds).not.toBeNull();
  expect(desktopMapBounds!.x).toBeGreaterThanOrEqual(
    sidebarBounds!.x + sidebarBounds!.width,
  );
});

test("reclamele rămân fixe când zona de conținut derulează", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/harta");
  await expect(page.locator(".leaflet-container")).toBeVisible({
    timeout: 15_000,
  });

  const consent = page.getByRole("region", {
    name: "Informare despre cookie-uri",
  });
  if (await consent.isVisible()) {
    await consent
      .getByRole("button", { name: "Doar reclame generale" })
      .click();
  }

  const topAd = page.getByRole("complementary", { name: "Reclamă sus" });
  const bottomAd = page.getByRole("complementary", { name: "Reclamă jos" });
  const content = page.locator('[data-scroll-region="app"]');
  await expect(topAd).toBeVisible();
  await expect(bottomAd).toBeVisible();

  const topBefore = await topAd.boundingBox();
  const bottomBefore = await bottomAd.boundingBox();
  const dimensions = await content.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);

  await content.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect
    .poll(() => content.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);

  expect((await topAd.boundingBox())?.y).toBe(topBefore?.y);
  expect((await bottomAd.boundingBox())?.y).toBe(bottomBefore?.y);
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

test("tema salvată se aplică înaintea hidratării", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ratbv-theme", "dark"));
  await page.route("**/_next/static/chunks/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });

  await page.goto("/cookies", { waitUntil: "commit" });
  await expect(page.locator('head script[src="/theme-init.js"]')).toHaveCount(
    1,
  );
  await expect(page.locator("html")).toHaveClass(/dark/);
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
  await expect(
    page.locator(
      'script[src*="googlesyndication.com"], script[src*="contextual.media.net"], script[src*="doubleclick.net"], script[src*="facebook.net"]',
    ),
  ).toHaveCount(0);
  await banner.getByRole("button", { name: "Acceptă personalizarea" }).click();
  await expect(banner).toBeHidden();
  await expect(
    page.locator(
      'script[src*="googlesyndication.com"], script[src*="contextual.media.net"], script[src*="doubleclick.net"], script[src*="facebook.net"]',
    ),
  ).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("cookie_consent")))
    .toBe("personalizate");

  await page.goto("/cookies");
  await page
    .getByRole("button", { name: "Modifică preferințele pentru reclame" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Google CMP nu este încă disponibil",
  );
  await page
    .getByRole("region", { name: "Informare despre cookie-uri" })
    .getByRole("button", { name: "Doar reclame generale" })
    .click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("cookie_consent")))
    .toBe("generale");
});

test("butonul preferințelor deschide mesajul Google când CMP este disponibil", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "googlefc", {
      value: {
        showRevocationMessage: () =>
          sessionStorage.setItem("googlefc-revocation-opened", "true"),
      },
    });
  });

  await page.goto("/cookies");
  await page
    .getByRole("button", { name: "Modifică preferințele pentru reclame" })
    .click();
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem("googlefc-revocation-opened")),
    )
    .toBe("true");
  await expect(page.getByRole("status")).toHaveCount(0);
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
  const sidebar = page.getByRole("dialog");
  await expect(sidebar).toBeVisible();
  await expect(page.getByRole("link", { name: "Harta rețelei" })).toBeVisible();
  await page
    .getByRole("button", { name: "Restrânge sau extinde meniul" })
    .click();
  await expect(sidebar).toBeHidden();
});
