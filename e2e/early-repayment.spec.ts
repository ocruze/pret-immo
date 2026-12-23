import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { box, chooseInsuranceRate, clippedElements, doubleTextSize, field, header, horizontalOverflow, openSection, results } from "./helpers";

const BUTTON = "Simuler des remboursements anticipés";
const TITLE = "Simuler des remboursements anticipés";
const TAB_TITLE = "Simuler des remboursements anticipés – Prêt immo";

const title = (page: Page) => page.getByRole("heading", { level: 1, name: TITLE });
const markedObjective = (page: Page) => header(page).getByRole("navigation", { name: "Que voulez-vous calculer ?" }).locator("[aria-current]");

// The amounts of the screen have no-break spaces.
const asRead = (text: string) => new RegExp(`^${text.replace(/[.?*+()|[\]\\]/g, "\\$&").replace(/ /g, "\\s")}$`);
const reminder = (page: Page) => page.getByText(/^Votre prêt\s:/);
const chart = (page: Page) => page.locator("section", { has: page.getByRole("heading", { level: 2, name: "Votre prêt, année par année" }) });
const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const openButton = (page: Page) => results(page).getByRole("button", { name: BUTTON });
// The card is the only child of the box that sticks.
const resultCard = (page: Page) => results(page).locator("[data-surface=result]").first();

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("button in the panel of the result", () => {
    for (const [name, path, loan] of [
        ["the capacity", "./", "Avec votre prêt de 176 064 € sur 25 ans à 3,8 %."],
        ["the amount", "./?objectif=montant", "Avec votre prêt de 200 000 € sur 25 ans à 3,8 %."],
    ] as const) {
        test(`${name} has it under the card, with its loan`, async ({ page }) => {
            await page.goto(path);

            await expect(openButton(page)).toHaveAccessibleDescription(loan);
            const card = await box(resultCard(page));
            const button = await box(openButton(page));
            expect(button.y).toBeGreaterThanOrEqual(card.y + card.height);
            expect(button.height).toBeGreaterThanOrEqual(48);
        });
    }

    test("it is absent without a result", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("");

        await expect(results(page).getByRole("group", { name: /^Résultat non calculé/ })).toBeVisible();
        await expect(openButton(page)).toHaveCount(0);
    });

    test("the purchase does not have it", async ({ page }) => {
        await page.goto("./?objectif=achat");

        await expect(results(page).getByRole("table")).toBeVisible();
        await expect(openButton(page)).toHaveCount(0);
    });
});

const ORIGINS = [
    {
        name: "the capacity",
        path: "./",
        marked: "Ma capacité maximale",
        address: /\/pret-immo\/\?ecran=remboursements$/,
    },
    {
        name: "the amount",
        path: "./?objectif=montant",
        marked: "Un montant précis",
        address: /\/pret-immo\/\?objectif=montant&ecran=remboursements$/,
    },
] as const;

test.describe("opening of the screen", () => {
    for (const { name, path, marked, address } of ORIGINS) {
        test(`from ${name}: its address, its tab title, ${marked} marked, the top of the page and the focus on its title`, async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 500 });
            await page.goto(path);
            await openButton(page).focus();
            await page.evaluate(() => window.scrollTo(0, 150));
            expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

            await page.keyboard.press("Enter");

            await expect(title(page)).toBeFocused();
            expect(await page.evaluate(() => window.scrollY)).toBe(0);
            await expect(page).toHaveURL(address);
            await expect(page).toHaveTitle(TAB_TITLE);
            await expect(markedObjective(page)).toHaveText(marked, { useInnerText: true });
            await expect(markedObjective(page)).toHaveAttribute("aria-current", "true");
        });

        test(`the address opens it from a fresh load, for ${name}`, async ({ page }) => {
            await page.goto(`${path}${path.includes("?") ? "&" : "?"}ecran=remboursements`);

            await expect(title(page)).toBeVisible();
            await expect(page).toHaveURL(address);
            await expect(page).toHaveTitle(TAB_TITLE);
            await expect(markedObjective(page)).toHaveText(marked, { useInnerText: true });
        });
    }
});

const openFromButton = async (page: Page) => {
    await openButton(page).click();
    await expect(title(page)).toBeVisible();
};

test.describe("content of the screen", () => {
    test("recalls the loan of the capacity: capital, rate, duration, installment and insurance", async ({ page }) => {
        await openFromButton(page);

        await expect(reminder(page)).toHaveText(asRead("Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, sans assurance."));
        await expect(reminder(page).locator("strong")).toHaveText([asRead("176 064 €"), asRead("910,00 €")]);
    });

    test("recalls the entered loan of the amount, with the premium of its insurance", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await field(page, "Capital à emprunter").fill("176064");
        await chooseInsuranceRate(page);
        await openFromButton(page);

        await expect(reminder(page)).toHaveText(asRead("Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, plus 44,02 € d’assurance."));
    });

    test("says that the premium is the one of the first month with an insurance on the remaining capital", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await page.getByRole("radio", { name: "le taux annuel" }).check();
        await page.getByRole("radio", { name: "capital restant dû" }).check();
        await openFromButton(page);

        await expect(reminder(page)).toContainText("d’assurance le premier mois.");
    });

    test("invites to enter a payment, in the panel", async ({ page }) => {
        await openFromButton(page);

        await expect(results(page).getByRole("heading", { level: 2, name: "Ce que vous gagnez" })).toBeVisible();
        await expect(results(page).getByText("Saisissez un versement pour voir la nouvelle date de fin et l’argent économisé.")).toBeVisible();
        await expect(results(page).getByText("Le graphique et le tableau montrent votre prêt sans remboursement anticipé.")).toBeVisible();
    });

    test("shows the chart and the table of the loan without early repayment, after the two zones", async ({ page }) => {
        await openFromButton(page);

        await expect(chart(page).getByText("À partir de la 8e année, vos mensualités remboursent plus de capital que d’intérêts.")).toBeVisible();
        await expect(chart(page).locator("dt")).toHaveText(["Capital remboursé par les mensualités", "Intérêts"]);
        await expect(chart(page).locator("dd").first()).toContainText(/4\s304\s€ la première année,/);
        await tableButton(page).click();
        const rows = page.getByRole("table", { name: "Tableau d’amortissement" }).locator("tbody tr");
        await expect(rows).toHaveCount(25);
        await expect(rows.first().locator("td").first()).toHaveText(asRead("4 304,00 €"));
    });

    test("leaves the chart of the screen of the loan as it was", async ({ page }) => {
        await openFromButton(page);
        await page.goBack();

        await expect(chart(page).getByText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.")).toBeVisible();
        await expect(chart(page).locator("dt").first()).toHaveText("Capital remboursé");
    });
});

const backLink = (page: Page) => page.getByRole("link", { name: "Modifier ce prêt" });
const objectiveLink = (page: Page, name: string) => header(page).getByRole("link", { name, exact: true });
const originTitle = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

test.describe("way back to the loan", () => {
    const fillOrigin = async (page: Page) => {
        await field(page, "Crédits en cours").fill("100");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");
        await page.getByRole("slider", { name: "Durée du prêt" }).fill("20");
    };

    const expectOriginKept = async (page: Page) => {
        await expect(field(page, "Crédits en cours")).toHaveValue("100");
        await expect(field(page, "Frais de dossier et de courtage")).toHaveValue("1000");
        await expect(page.getByRole("slider", { name: "Durée du prêt" })).toHaveValue("20");
    };

    test("“Modifier ce prêt” is a link to the screen of the loan, which gets the focus on its title, with all the inputs", async ({ page }) => {
        await fillOrigin(page);
        await openFromButton(page);
        await expect(backLink(page)).toHaveAttribute("href", "/pret-immo/");

        await backLink(page).click();

        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(page).toHaveTitle(/^(?!Simuler)/);
        await expectOriginKept(page);
        // The link adds an entry to the history, like the objectives.
        await page.goBack();
        await expect(title(page)).toBeVisible();
    });

    test("for the amount, the link goes back to the amount, with the entered capital", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await field(page, "Capital à emprunter").fill("150000");
        await openFromButton(page);
        await expect(backLink(page)).toHaveAttribute("href", "/pret-immo/?objectif=montant");

        await backLink(page).click();

        await expect(originTitle(page, "Pouvez-vous emprunter ce montant ?")).toBeFocused();
        await expect(field(page, "Capital à emprunter")).toHaveValue("150000");
        await expect(page).toHaveURL(/\?objectif=montant$/);
    });

    test("the marked objective of the header goes back to the screen of the loan, with all the inputs", async ({ page }) => {
        await fillOrigin(page);
        await openFromButton(page);

        await objectiveLink(page, "Ma capacité maximale").click();

        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeVisible();
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(objectiveLink(page, "Ma capacité maximale")).toHaveAttribute("aria-current", "page");
        await expectOriginKept(page);
    });

    test("another objective of the header opens its screen", async ({ page }) => {
        await openFromButton(page);

        await objectiveLink(page, "Financer un achat").click();

        await expect(originTitle(page, "Comment financer votre achat ?")).toBeVisible();
        await expect(page).toHaveURL(/\?objectif=achat$/);
    });

    test("the Back button goes back to the screen of the loan with all the inputs, and Forward opens the screen again", async ({ page }) => {
        await fillOrigin(page);
        await openFromButton(page);

        await page.goBack();

        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeVisible();
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expectOriginKept(page);
        await page.goForward();
        await expect(title(page)).toBeVisible();
        await expect(page).toHaveURL(/\?ecran=remboursements$/);
        await expect(page).toHaveTitle(TAB_TITLE);
    });
});

test.describe("an address that asks for the screen without a loan", () => {
    const historyLength = (page: Page) => page.evaluate(() => window.history.length);

    test("without a result, the screen of the loan shows and replaces the address", async ({ page }) => {
        await openFromButton(page);
        await page.goBack();
        await field(page, "Taux d’intérêt").fill("");
        const length = await historyLength(page);

        await page.goForward();

        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeVisible();
        await expect(results(page).getByRole("group", { name: /^Résultat non calculé/ })).toBeVisible();
        await expect(page).toHaveTitle(/^(?!Simuler)/);
        expect(await historyLength(page)).toBe(length);
    });

    test("the purchase opens its screen and replaces the address", async ({ page }) => {
        await page.goto("./?objectif=achat&ecran=remboursements");

        await expect(originTitle(page, "Comment financer votre achat ?")).toBeVisible();
        await expect(page).toHaveURL(/\/pret-immo\/\?objectif=achat$/);
        await expect(title(page)).toHaveCount(0);
    });
});

test.describe("page quality", () => {
    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, axe finds no defect and nothing goes beyond the screen, on the button and on the screen`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });

            expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            await openFromButton(page);

            expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            // The chart and the table have their own tests: here, the two zones of the screen.
            expect(await clippedElements(page.getByRole("main").locator("#loan-capacity > div").first())).toEqual([]);
            expect((await box(backLink(page))).height).toBeGreaterThanOrEqual(44);
        });

        test(`at ${width} px, with a text of 200 %, the button and the screen show all their text`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await doubleTextSize(page);

            expect(await clippedElements(openButton(page))).toEqual([]);
            const card = await box(resultCard(page));
            const button = await box(openButton(page));
            expect(button.x + button.width).toBeLessThanOrEqual(card.x + card.width + 1);
            await openFromButton(page);

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            expect(await clippedElements(backLink(page))).toEqual([]);
            expect(await clippedElements(results(page))).toEqual([]);
        });
    }
});
