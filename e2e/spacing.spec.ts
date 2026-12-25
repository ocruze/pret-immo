import { expect, test } from "@playwright/test";

import { costsZone, detailHeader, openDetail, results, simulationSwitch, simulationZone } from "./helpers";

test.beforeEach(async ({ page }) => {
    await page.goto("./");
});

test("two blocks of a zone are 24 px apart", async ({ page }) => {
    const formZone = page.getByRole("heading", { level: 1 }).locator("xpath=..");
    await expect(formZone).toHaveCSS("row-gap", "24px");

    await page.setViewportSize({ width: 320, height: 800 });
    await openDetail(page);
    await simulationSwitch(page).check();

    await expect(simulationZone(page).locator("form")).toHaveCSS("row-gap", "24px");
    await expect(simulationZone(page).locator("form").locator("xpath=..")).toHaveCSS("row-gap", "24px");
});

test("a zone has 32 px above and below its content", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await expect(results(page)).toHaveCSS("padding-bottom", "32px");
    await openDetail(page);
    await expect(costsZone(page)).toHaveCSS("padding-bottom", "32px");
    await expect(simulationZone(page).locator("> div")).toHaveCSS("padding-bottom", "20px");
    const chart = page.getByRole("heading", { name: "Votre prêt, année par année" }).locator("xpath=..");
    await expect(chart).toHaveCSS("padding-bottom", "32px");

    await page.setViewportSize({ width: 768, height: 900 });
    await expect(costsZone(page)).toHaveCSS("padding-top", "32px");
    await expect(detailHeader(page)).toHaveCSS("padding-bottom", "32px");
    await expect(simulationZone(page).locator("> div")).toHaveCSS("padding-bottom", "32px");

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(detailHeader(page)).toHaveCSS("padding-bottom", "32px");
});
