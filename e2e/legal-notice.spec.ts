import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { box, clippedElements, doubleTextSize, field, footer, header, horizontalOverflow } from "./helpers";

const main = (page: Page) => page.getByRole("main");
const title = (page: Page) => main(page).getByRole("heading", { level: 1, name: "Mentions légales" });

test.beforeEach(async ({ page }) => {
    await page.goto("mentions-legales.html");
    await expect(title(page)).toBeVisible();
});

test.describe("legal notice", () => {
    test("the tab has its title, and the server sends the site icon", async ({ page }) => {
        await expect(page).toHaveTitle("Mentions légales – Prêt immo");

        const icon = page.locator('link[rel="icon"]');
        const response = await page.request.get(await icon.evaluate((link: HTMLLinkElement) => link.href));
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toContain("image/svg+xml");
    });

    test("the legal text has its four sections", async ({ page }) => {
        await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(["Éditeur", "Hébergeur", "Nature du site", "Données"]);
        await expect(main(page).getByRole("paragraph")).toHaveText([
            "Ce site est édité à titre non professionnel par un particulier, sous le pseudonyme ocruze (article 1-1 de la loi n° 2004-575 du 21 juin 2004).",
            "GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.",
            "Ce simulateur est éducatif. Ses résultats sont des estimations. Ils ne sont ni une offre de crédit, ni un conseil. L’éditeur n’est ni prêteur, ni intermédiaire de crédit.",
            "Vos saisies restent dans votre navigateur, jusqu’à la fermeture de l’onglet. Votre navigateur peut les retrouver si vous rouvrez cet onglet. Le site n’utilise pas de cookies. L’hébergeur peut enregistrer des données techniques, comme votre adresse IP.",
        ]);
    });

    test("the header and the footer are those of the simulator", async ({ page }) => {
        const shellText = async () => [await header(page).innerText(), await footer(page).innerText()];
        const onLegalNotice = await shellText();

        await page.goto("./");
        await expect(header(page)).toBeVisible();

        expect(onLegalNotice).toEqual(await shellText());
    });

    test("the skip link is the first link, and moves the focus to the content", async ({ page }) => {
        await page.keyboard.press("Tab");
        await expect(page.getByRole("link", { name: "Aller au contenu principal" })).toBeFocused();

        await page.keyboard.press("Enter");
        await expect(main(page)).toBeFocused();
    });

    for (const [landmark, name] of [
        ["banner", "Prêt immo"],
        ["contentinfo", "Simulateur"],
    ] as const) {
        test(`“${name}” in the ${landmark} opens the simulator`, async ({ page }) => {
            await page.getByRole(landmark).getByRole("link", { name, exact: true }).click();

            await expect(page).toHaveURL(/\/pret-immo\/$/);
            await expect(page.getByText("Capacité d’emprunt maximale")).toBeVisible();
        });
    }

    for (const landmark of ["banner", "contentinfo"] as const) {
        test(`“Comment c’est calculé” in the ${landmark} opens that section of the simulator`, async ({ page }) => {
            await page.getByRole(landmark).getByRole("link", { name: "Comment c’est calculé" }).click();

            await expect(page).toHaveURL(/\/pret-immo\/#hypotheses$/);
            const button = page.getByRole("button", { name: "Comment c’est calculé" });
            await expect(button).toHaveAttribute("aria-expanded", "true");
            await expect(button).toBeInViewport();
        });
    }

    for (const width of [320, 768, 1280]) {
        test(`at ${width} px the text starts under the logo, takes 40 rem at most, nothing overflows, and axe finds no defect`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });

            const text = await box(title(page));
            const logo = await box(header(page).getByRole("link", { name: "Prêt immo" }));
            expect(text.x).toBe(logo.x);
            expect(text.width).toBeLessThanOrEqual(640);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            const { violations } = await new AxeBuilder({ page }).analyze();
            expect(violations).toEqual([]);
        });
    }

    test("at 320 px with a text size of 200 %, the content is not cut", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await doubleTextSize(page);

        expect(await clippedElements(main(page))).toEqual([]);
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
});

test("on the simulator, the footer link “Simulateur” goes back to the top with the keyboard focus, and keeps the inputs", async ({ page }) => {
    await page.goto("./");
    await field(page, "Revenu mensuel").fill("4000");

    await footer(page).getByRole("link", { name: "Simulateur", exact: true }).click();

    await expect(page).toHaveURL(/#top$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(field(page, "Revenu mensuel")).toHaveValue(/^4\s?000/);
    await page.keyboard.press("Tab");
    await expect(header(page).getByRole("link", { name: "Prêt immo" })).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});
