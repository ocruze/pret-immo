import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
    await page.goto("mentions-legales.html");
    await expect(page.getByRole("heading", { level: 1, name: "Mentions légales" })).toBeVisible();
});

test.describe("legal notice", () => {
    test("axe finds no defect", async ({ page }) => {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
    });

    test("the page loads Archivo from the site and requests no other origin", async ({ browser, page }) => {
        const pageUrl = page.url();
        // A new context has an empty cache: the font must come from the network.
        const context = await browser.newContext();
        const freshPage = await context.newPage();
        const origins = new Set<string>();
        freshPage.on("request", (request) => {
            if (request.url().startsWith("http")) origins.add(new URL(request.url()).origin);
        });
        const fontResponse = freshPage.waitForResponse((response) => response.url().endsWith("/pret-immo/fonts/archivo.woff2"));

        await freshPage.goto(pageUrl);

        expect((await fontResponse).status()).toBe(200);
        await expect
            .poll(() => freshPage.evaluate(() => [...document.fonts].some((face) => face.family.replaceAll('"', "") === "Archivo" && face.status === "loaded")))
            .toBe(true);
        await expect(freshPage.locator("body")).toHaveCSS("font-family", /^Archivo,/);
        expect([...origins]).toEqual([new URL(pageUrl).origin]);
        await context.close();
    });

    test("the page declares the site icon with a relative path, and the server sends it", async ({ page }) => {
        const icon = page.locator('link[rel="icon"]');
        await expect(icon).toHaveAttribute("href", "favicon.svg");
        const response = await page.request.get(await icon.evaluate((link: HTMLLinkElement) => link.href));
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toContain("image/svg+xml");
    });

    test("the page does not scroll horizontally at 320 px", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
    });

    test("the publisher text names ocruze and no longer says anonymous", async ({ page }) => {
        const publisher = page.getByRole("heading", { level: 2, name: "Éditeur" }).locator("xpath=following-sibling::p[1]");

        await expect(publisher).toHaveText(
            "Ce site est édité à titre non professionnel par un particulier, sous le pseudonyme ocruze (article 1-1 de la loi n° 2004-575 du 21 juin 2004)."
        );
        await expect(page.locator("body")).not.toContainText("anonyme");
    });

    test("the link back goes to the simulator", async ({ page }) => {
        await page.getByRole("link", { name: "Retour au simulateur" }).click();

        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Mentions légales");
        await expect(page.getByText("Capacité d’emprunt maximale")).toBeVisible();
    });

    test("the link back is underlined and shows a 3 px ink outline when the keyboard reaches it", async ({ page }) => {
        const link = page.getByRole("link", { name: "Retour au simulateur" });
        await expect(link).toHaveCSS("text-decoration-line", "underline");

        await page.keyboard.press("Tab");

        await expect(link).toBeFocused();
        await expect(link).toHaveCSS("outline-width", "3px");
        await expect(link).toHaveCSS("outline-style", "solid");
        await expect(link).toHaveCSS("outline-color", "rgb(20, 32, 30)");
    });
});
