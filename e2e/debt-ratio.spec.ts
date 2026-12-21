import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { box, chooseInsuranceRate, clippedElements, costsButton, expectOpened, field, header, horizontalOverflow, openCosts, results } from "./helpers";

const WIDTHS = [320, 768, 1280];

const AMOUNT_TITLE = "Pouvez-vous emprunter ce montant ?";
const CAPACITY_TITLE = "Combien pouvez-vous emprunter ?";
// The title of the browser tab follows the objective. The capacity keeps the title of index.html.
const AMOUNT_TAB_TITLE = "Pouvez-vous emprunter ce montant\u00A0? – Prêt immo";
const CAPACITY_TAB_TITLE = "Simulateur de capacité d’emprunt – Prêt immo";

const objectives = (page: Page) => header(page).getByRole("navigation", { name: "Que voulez-vous calculer ?" });
const capacityLink = (page: Page) => objectives(page).getByRole("link", { name: /^(Ma capacité maximale|Capacité)$/ });
const amountLink = (page: Page) => objectives(page).getByRole("link", { name: /^(Un montant précis|Montant)$/ });
const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const principalField = (page: Page) => field(page, "Capital à emprunter");

const gotoAmount = async (page: Page, width = 1280) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./?objectif=montant");
    await expect(title(page, AMOUNT_TITLE)).toBeVisible();
};

// The card: its label, then the rate in the next element.
const rate = (page: Page) => results(page).getByText("Taux d’endettement", { exact: true }).first().locator("xpath=following-sibling::*[1]");
const card = (page: Page) => rate(page).locator("xpath=..");
const gauge = (page: Page) => results(page).getByRole("img");
// A line of a list of the panel: the term (with its note), then its value.
const line = (page: Page, term: RegExp) =>
    results(page)
        .locator("dl > div")
        .filter({ has: page.locator("dt", { hasText: term }) });
const amount = (page: Page, term: RegExp) => line(page, term).locator("dd");
const blockTitle = (page: Page, name: string) => results(page).getByRole("heading", { level: 3, name, exact: true });
const remedy = (page: Page) => blockTitle(page, "Pour rester à 35 %");

test.describe("objectives in the header", () => {
    test("at 1280 px, two links with the long names, and the capacity is the current page", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("./");

        await expect(objectives(page).getByRole("link")).toHaveText(["Ma capacité maximale", "Un montant précis"], { useInnerText: true });
        await expect(capacityLink(page)).toHaveAttribute("aria-current", "page");
        await expect(amountLink(page)).not.toHaveAttribute("aria-current", /.+/);
        await expect(title(page, CAPACITY_TITLE)).toBeVisible();
    });

    test("at 1280 px, the header stays on one line: the logo, the objectives, then “Comment c’est calculé”", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("./");

        const logo = await box(header(page).getByRole("link", { name: "Prêt immo" }));
        const nav = await box(objectives(page));
        const link = await box(header(page).getByRole("link", { name: "Comment c’est calculé" }));
        expect(nav.x).toBeGreaterThanOrEqual(logo.x + logo.width);
        expect(link.x).toBeGreaterThanOrEqual(nav.x + nav.width);
        expect(nav.y + nav.height / 2).toBeCloseTo(logo.y + logo.height / 2, -1);
        expect((await box(header(page))).height).toBeLessThanOrEqual(65);
    });

    test("at 768 px, the long names fit on the same line as the logo and the link", async ({ page }) => {
        await page.setViewportSize({ width: 768, height: 900 });
        await page.goto("./");

        await expect(objectives(page).getByRole("link")).toHaveText(["Ma capacité maximale", "Un montant précis"], { useInnerText: true });
        const logo = await box(header(page).getByRole("link", { name: "Prêt immo" }));
        const link = await box(header(page).getByRole("link", { name: "Comment c’est calculé" }));
        const nav = await box(objectives(page));
        expect(nav.y).toBeLessThan(logo.y + logo.height);
        expect(link.y).toBeLessThan(logo.y + logo.height);
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });

    test("at 320 px, the objectives are two tabs, “Capacité” and “Montant”, on a second line", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 900 });
        await page.goto("./");

        await expect(objectives(page).getByRole("link")).toHaveText(["Capacité", "Montant"], { useInnerText: true });
        const logo = await box(header(page).getByRole("link", { name: "Prêt immo" }));
        const nav = await box(objectives(page));
        const [first, second] = await Promise.all((await objectives(page).getByRole("link").all()).map(async (link) => box(link)));
        expect(nav.y).toBeGreaterThanOrEqual(logo.y + logo.height);
        expect(nav.width).toBe(320);
        expect(first.width).toBeCloseTo(second.width, 0);
        expect(first.height).toBeGreaterThanOrEqual(44);
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });

    test("the objectives are real links, and the link of the amount has the address ?objectif=montant", async ({ page }) => {
        await page.goto("./");

        await expect(amountLink(page)).toHaveAttribute("href", /\?objectif=montant$/);
        await expect(capacityLink(page)).not.toHaveAttribute("href", /objectif/);
    });

    test("a click on “Un montant précis” opens the objective, changes the address and keeps the page", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("./");
        await page.evaluate(() => {
            // A full load would drop this mark.
            (window as unknown as { sameDocument: boolean }).sameDocument = true;
        });

        await amountLink(page).click();

        await expect(page).toHaveURL(/\/pret-immo\/\?objectif=montant$/);
        await expect(title(page, AMOUNT_TITLE)).toBeVisible();
        await expect(amountLink(page)).toHaveAttribute("aria-current", "page");
        await expect(capacityLink(page)).not.toHaveAttribute("aria-current", /.+/);
        expect(await page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument)).toBe(true);
    });

    test("the Back button goes back to the capacity, and Forward to the amount", async ({ page }) => {
        await page.goto("./");
        await amountLink(page).click();
        await expect(title(page, AMOUNT_TITLE)).toBeVisible();

        await page.goBack();
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(title(page, CAPACITY_TITLE)).toBeVisible();
        await expect(capacityLink(page)).toHaveAttribute("aria-current", "page");

        await page.goForward();
        await expect(page).toHaveURL(/\?objectif=montant$/);
        await expect(title(page, AMOUNT_TITLE)).toBeVisible();
        await expect(amountLink(page)).toHaveAttribute("aria-current", "page");
    });

    test("the title of the tab follows the objective: on a direct load, on a click and with the Back button", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await expect(page).toHaveTitle(AMOUNT_TAB_TITLE);
        expect(await page.title()).toBe(AMOUNT_TAB_TITLE);

        await capacityLink(page).click();
        await expect(title(page, CAPACITY_TITLE)).toBeVisible();
        expect(await page.title()).toBe(CAPACITY_TAB_TITLE);

        await amountLink(page).click();
        await expect(title(page, AMOUNT_TITLE)).toBeVisible();
        expect(await page.title()).toBe(AMOUNT_TAB_TITLE);

        await page.goBack();
        await expect(title(page, CAPACITY_TITLE)).toBeVisible();
        expect(await page.title()).toBe(CAPACITY_TAB_TITLE);

        await page.goto("./?objectif=achat");
        expect(await page.title()).toBe(CAPACITY_TAB_TITLE);
    });

    test("a click on the capacity goes back to the address without a query, and a click on the current objective adds nothing to the history", async ({
        page,
    }) => {
        await gotoAmount(page);
        const before = await page.evaluate(() => history.length);

        await amountLink(page).click();
        expect(await page.evaluate(() => history.length)).toBe(before);

        await capacityLink(page).click();
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(title(page, CAPACITY_TITLE)).toBeVisible();
    });

    test("a direct load of ?objectif=montant opens the amount", async ({ page }) => {
        await gotoAmount(page);

        await expect(amountLink(page)).toHaveAttribute("aria-current", "page");
        await expect(results(page).getByRole("heading", { level: 2, name: "Votre taux d’endettement" })).toBeVisible();
    });

    test("an unknown value, like ?objectif=achat, opens the capacity", async ({ page }) => {
        await page.goto("./?objectif=achat");

        await expect(title(page, CAPACITY_TITLE)).toBeVisible();
        await expect(capacityLink(page)).toHaveAttribute("aria-current", "page");
        await expect(results(page).getByText("Capacité d’emprunt maximale", { exact: true })).toBeVisible();
    });

    test("the inputs stay when the objective changes, and go away after a reload", async ({ page }) => {
        await page.goto("./");
        await field(page, "Revenu mensuel").fill("3000");
        await field(page, "Taux d’intérêt").fill("4,1");
        await page.getByRole("slider", { name: "Durée du prêt" }).fill("20");

        await amountLink(page).click();
        await expect(field(page, "Revenu mensuel")).toHaveValue("3000");
        await expect(field(page, "Taux d’intérêt")).toHaveValue("4,1");
        await expect(page.getByRole("slider", { name: "Durée du prêt" })).toHaveValue("20");
        await principalField(page).fill("150000");

        await capacityLink(page).click();
        await expect(field(page, "Revenu mensuel")).toHaveValue("3000");
        await amountLink(page).click();
        await expect(principalField(page)).toHaveValue("150000");

        await page.reload();
        await expect(principalField(page)).toHaveValue("200000");
        await expect(field(page, "Revenu mensuel")).toHaveValue("2600");
        await expect(field(page, "Taux d’intérêt")).toHaveValue("3,8");
    });

    test("a choice of “mon budget” stays for the capacity, while the amount asks for the income", async ({ page }) => {
        await page.goto("./");
        await page.getByRole("radio", { name: "mon budget" }).check();

        await amountLink(page).click();
        await expect(field(page, "Revenu mensuel")).toBeVisible();
        await expect(field(page, "Budget mensuel")).toHaveCount(0);

        await capacityLink(page).click();
        await expect(page.getByRole("radio", { name: "mon budget" })).toBeChecked();
        await expect(field(page, "Budget mensuel")).toBeVisible();
    });

    test("the objectives come after the logo in the order of the keyboard, before “Comment c’est calculé”", async ({ page }) => {
        await page.goto("./");
        const names: string[] = [];
        /* oxlint-disable no-await-in-loop -- the keys must go one after the other */
        for (let presses = 0; presses < 5; presses++) {
            await page.keyboard.press("Tab");
            names.push(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.innerText.trim() ?? ""));
        }
        /* oxlint-enable no-await-in-loop */

        expect(names.slice(0, 5)).toEqual(["Aller au contenu principal", "Prêt immo", "Ma capacité maximale", "Un montant précis", "Comment c’est calculé"]);
    });

    test("the legal notice has the same objectives, and none of them is the current page", async ({ page }) => {
        await page.goto("mentions-legales.html");

        await expect(objectives(page).getByRole("link")).toHaveCount(2);
        await expect(objectives(page).locator("[aria-current]")).toHaveCount(0);
        await amountLink(page).click();
        await expect(page).toHaveURL(/\/pret-immo\/\?objectif=montant$/);
        await expect(title(page, AMOUNT_TITLE)).toBeVisible();
    });
});

test.describe("form of the amount", () => {
    test.beforeEach(async ({ page }) => {
        await gotoAmount(page);
    });

    test("the fields come in this order: capital, income, current loans, duration, rate", async ({ page }) => {
        const form = page.locator("form");
        const labels = await form.locator("label, legend").allInnerTexts();

        expect(labels.map((label) => label.replace(/\s*\*$/, "").trim()).slice(0, 5)).toEqual([
            "Capital à emprunter",
            "Revenu mensuel",
            "Crédits en cours",
            "Durée du prêt",
            "Taux d’intérêt",
        ]);
        await expect(page.getByRole("group", { name: "Partir de" })).toHaveCount(0);
    });

    test("“Capital à emprunter” is required, starts at 200 000 € and has its help", async ({ page }) => {
        await expect(principalField(page)).toHaveAttribute("required");
        await expect(principalField(page)).toHaveValue("200000");
        await expect(principalField(page)).toHaveAccessibleDescription(/€\. La somme que vous demandez à la banque\./);
        await expect(page.getByText("Les champs marqués d’un * sont obligatoires.")).toBeVisible();
    });

    for (const [name, value] of [
        ["empty", ""],
        ["0 €", "0"],
        ["negative", "-500"],
    ] as const) {
        test(`a capital that is ${name} is an error under the field, and the panel shows no rate`, async ({ page }) => {
            await principalField(page).fill(value);

            await expect(principalField(page)).toHaveAttribute("aria-invalid", "true");
            await expect(principalField(page)).toHaveAccessibleDescription(/Le capital à emprunter doit être supérieur à 0/);
            await expect(results(page).getByRole("group", { name: /^Résultat non calculé/ })).toBeVisible();
            await expect(gauge(page)).toHaveCount(0);
        });
    }

    test("one field in error: “Corrigez ce champ…” and a link that puts the focus on the field", async ({ page }) => {
        await principalField(page).fill("");
        const alert = results(page).getByRole("group", { name: /^Résultat non calculé/ });

        await expect(alert).toContainText("Corrigez ce champ pour voir votre taux d’endettement :");
        await expect(alert.getByRole("listitem")).toHaveText(["Capital à emprunter"]);
        await alert.getByRole("link", { name: "Capital à emprunter" }).click();
        await expect(principalField(page)).toBeFocused();
    });

    test("several fields in error: “Corrigez ces champs…” and a link for each", async ({ page }) => {
        await principalField(page).fill("");
        await field(page, "Taux d’intérêt").fill("");
        const alert = results(page).getByRole("group", { name: /^Résultat non calculé/ });

        await expect(alert).toContainText("Corrigez ces champs pour voir votre taux d’endettement :");
        await expect(alert.getByRole("listitem")).toHaveText(["Capital à emprunter", "Taux d’intérêt"]);
    });

    test("the error is announced to screen readers with the name of the field", async ({ page }) => {
        await principalField(page).fill("");

        await expect(page.getByRole("status")).toHaveText("Résultat non calculé. Champs à corriger : Capital à emprunter.");
    });

    test("the result comes back when the capital is valid again, and the section of the costs stays open", async ({ page }) => {
        await openCosts(page);
        await principalField(page).fill("");
        await expect(gauge(page)).toHaveCount(0);

        await principalField(page).fill("150000");
        await expect(rate(page)).toHaveText("29,8 %");
        await expectOpened(costsButton(page));
    });

    test("an invalid income is an error for the amount too", async ({ page }) => {
        await field(page, "Revenu mensuel").fill("0");

        await expect(results(page).getByRole("group", { name: /^Résultat non calculé/ })).toBeVisible();
        await expect(results(page).getByRole("group")).toContainText("Revenu mensuel");
    });

    test("the capacity page keeps its form: no capital field, and the choice “Partir de”", async ({ page }) => {
        await page.getByRole("link", { name: /^(Ma capacité maximale|Capacité)$/ }).click();

        await expect(principalField(page)).toHaveCount(0);
        await expect(page.getByRole("group", { name: "Partir de" })).toBeVisible();
    });
});

test.describe("the six boards", () => {
    for (const width of WIDTHS) {
        test.describe(`at ${width} px`, () => {
            test.beforeEach(async ({ page }) => {
                await gotoAmount(page, width);
            });

            test("“dessus”: 200 000 € gives 39,8 %, over the limit, with the way back", async ({ page }) => {
                await expect(results(page).getByRole("heading", { level: 2, name: "Votre taux d’endettement" })).toBeVisible();
                await expect(results(page).getByText("Taux d’endettement", { exact: true }).first()).toBeVisible();
                await expect(rate(page)).toHaveText("39,8 %");
                await expect(card(page).locator("> *")).toHaveText([
                    "Taux d’endettement",
                    "39,8 %",
                    "",
                    "Au-dessus de la limite de 35 %",
                    "Sans assurance, sur 25 ans",
                ]);
                await expect(page.getByRole("status")).toHaveText("Taux d’endettement : 39,8 %. Au-dessus de la limite de 35 %.");

                await expect(remedy(page)).toBeVisible();
                await expect(amount(page, /^Emprunter au plus/)).toHaveText("176 064 €");
                await expect(line(page, /^Emprunter au plus/).locator("dt")).toContainText("même durée, même taux d’intérêt");
                await expect(amount(page, /^Ou gagner au moins/)).toHaveText("2 954 €");
                await expect(line(page, /^Ou gagner au moins/).locator("dt")).toContainText("par mois, net avant impôt");
                await expect(
                    results(page).getByText("Une banque peut accepter un dossier au-dessus de la limite, mais pour une part réduite de ses prêts.")
                ).toBeVisible();
                await expect(results(page).getByText(/Vos crédits en cours atteignent déjà/)).toHaveCount(0);

                await expect(amount(page, /^Mensualité de crédit/)).toHaveText("1 033,71 €");
                await expect(amount(page, /^Assurance/).first()).toHaveText("0,00 €");
                await expect(amount(page, /^Total des crédits par mois/)).toHaveText("1 033,71 €");
                await expect(line(page, /^Total des crédits par mois/).locator("dt")).toContainText("39,8 % de votre revenu de 2 600,00 €");
                await expect(amount(page, /^Limite d’endettement/)).toHaveText("910,00 €");
                await expect(line(page, /^Limite d’endettement/).locator("dt")).toContainText("35 % du revenu");
                await expect(amount(page, /^Dépassement/)).toHaveText("123,71 €");
                await expect(line(page, /^Marge/)).toHaveCount(0);
            });

            test("“dessous”: 150 000 € gives 29,8 %, under the limit, with a margin of 134,72 €", async ({ page }) => {
                await principalField(page).fill("150000");

                await expect(rate(page)).toHaveText("29,8 %");
                await expect(card(page)).toContainText("Sous la limite de 35 %");
                await expect(amount(page, /^Marge/)).toHaveText("134,72 €");
                await expect(line(page, /^Marge/).locator("dt")).toContainText("par mois, avant la limite");
                await expect(remedy(page)).toHaveCount(0);
                await expect(results(page).getByText("Emprunter au plus")).toHaveCount(0);
                await expect(results(page).getByText("Ou gagner au moins")).toHaveCount(0);
                await expect(line(page, /^Dépassement/)).toHaveCount(0);
            });

            test("“complet”: insurance of 0,30 % and current loans of 200 € give 49,4 %, and the costs are open", async ({ page }) => {
                await field(page, "Crédits en cours").fill("200");
                await chooseInsuranceRate(page);
                await openCosts(page);

                await expect(rate(page)).toHaveText("49,4 %");
                await expect(card(page)).toContainText("Assurance comprise, sur 25 ans");
                await expect(amount(page, /^Emprunter au plus/)).toHaveText("131 030 €");
                await expect(amount(page, /^Ou gagner au moins/)).toHaveText("3 668 €");
                await expect(amount(page, /^Crédits en cours/)).toHaveText("200,00 €");
                await expect(line(page, /^Crédits en cours/).locator("dt")).toContainText("votre saisie");
                await expect(amount(page, /^Assurance .+/).first()).toHaveText("50,00 €");
                await expect(amount(page, /^Total des crédits par mois/)).toHaveText("1 283,71 €");
                await expect(amount(page, /^Dépassement/)).toHaveText("373,71 €");

                await expect(amount(page, /^Total remboursé/)).toHaveText("325 114 €");
                await expect(amount(page, /^Coût total/)).toHaveText("125 114 €");
                await expect(amount(page, /^TAEG partiel/)).toHaveText("4,34 %");
                await expect(line(page, /^TAEG partiel/).locator("dt")).toContainText("frais de dossier et de garantie non saisis");
                await expect(amount(page, /^Taux effectif hors assurance/)).toHaveText("3,87 %");
            });

            test("“credits”: current loans of 910 € give 74,8 %, a capacity of 0 € and the sentence of the blocker", async ({ page }) => {
                await field(page, "Crédits en cours").fill("910");

                await expect(rate(page)).toHaveText("74,8 %");
                await expect(card(page)).toContainText("Au-dessus de la limite de 35 %");
                await expect(amount(page, /^Emprunter au plus/)).toHaveText("0 €");
                await expect(amount(page, /^Ou gagner au moins/)).toHaveText("5 554 €");
                await expect(remedy(page).locator("xpath=..")).toContainText(
                    "Vos crédits en cours atteignent déjà 35 % de votre revenu. Il ne reste rien pour un nouveau prêt."
                );
                await expect(amount(page, /^Total des crédits par mois/)).toHaveText("1 943,71 €");
                await expect(amount(page, /^Dépassement/)).toHaveText("1 033,71 €");
                await expect(results(page).getByText("80 % du revenu", { exact: true })).toBeVisible();
            });

            test("“credits” with an insurance of 910 € a month: the insurance takes what is left under the limit", async ({ page }) => {
                await page.getByRole("button", { name: /^Assurance emprunteur\s/ }).click();
                await field(page, "Prime d’assurance").fill("910");

                await expect(amount(page, /^Ou gagner au moins/)).toBeVisible();
                await expect(remedy(page).locator("xpath=..")).toContainText(
                    "Votre assurance prend déjà tout ce qui reste sous la limite de 35 %. Il ne reste rien pour la mensualité de crédit."
                );
            });

            test("“erreur”: an empty capital gives an alert with a link, and no result", async ({ page }) => {
                await principalField(page).fill("");

                const alert = results(page).getByRole("group", { name: /^Résultat non calculé/ });
                await expect(alert).toBeVisible();
                await expect(alert).toContainText("Corrigez ce champ pour voir votre taux d’endettement :");
                await expect(results(page).getByRole("heading", { level: 2, name: "Votre taux d’endettement" })).toBeVisible();
                await expect(results(page).getByRole("heading", { level: 3 })).toHaveCount(0);
                await expect(gauge(page)).toHaveCount(0);
                await expect(results(page).getByText("Au-dessus de la limite de 35 %")).toHaveCount(0);
            });

            test("“capacité”: the capacity page changes only in its header", async ({ page }) => {
                await capacityLink(page).click();

                await expect(title(page, CAPACITY_TITLE)).toBeVisible();
                await expect(results(page).getByRole("heading", { level: 2, name: "Votre capacité d’emprunt" })).toBeVisible();
                await expect(results(page).getByText("Capacité d’emprunt maximale", { exact: true }).locator("xpath=following-sibling::*[1]")).toHaveText(
                    "176 064 €"
                );
                await expect(results(page).getByRole("heading", { level: 3 })).toHaveText([
                    "D’où vient ce montant",
                    "Vous rembourserez 273 000 €",
                    "Capacité selon la durée",
                    /^Frais et coûts/,
                ]);
                await expect(gauge(page)).toHaveCount(0);
                // The rate is in the list of origin of the capacity page.
                await expect(line(page, /^TAEG/)).toBeVisible();
            });

            test("no horizontal scroll, and no clipped text, in the panel", async ({ page }) => {
                await openCosts(page);

                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
                expect(await clippedElements(results(page))).toEqual([]);
            });
        });
    }
});

test.describe("panel of the amount", () => {
    test.beforeEach(async ({ page }) => {
        await gotoAmount(page);
    });

    test("the blocks come in this order: the way back, the origin, the repayment, the durations, the costs", async ({ page }) => {
        await expect(results(page).getByRole("heading", { level: 3 })).toHaveText([
            "Pour rester à 35 %",
            "D’où vient ce taux",
            "Vous rembourserez 310 114 €",
            "Taux d’endettement selon la durée",
            /^Frais et coûts/,
        ]);
    });

    test("under the limit, the way back is not in the panel", async ({ page }) => {
        await principalField(page).fill("150000");

        await expect(results(page).getByRole("heading", { level: 3 })).toHaveText([
            "D’où vient ce taux",
            "Vous rembourserez 232 585 €",
            "Taux d’endettement selon la durée",
            /^Frais et coûts/,
        ]);
    });

    test("the TAEG is not in the list of origin: it is in the costs", async ({ page }) => {
        // The costs are closed: their lines are in the page, but hidden.
        await expect(line(page, /^TAEG/)).toBeHidden();
        await expect(results(page).locator("dl").first().locator("dt", { hasText: /^TAEG/ })).toHaveCount(0);

        await openCosts(page);
        await expect(line(page, /^TAEG/)).toBeVisible();
    });

    test("the sentence of the fees says “le capital à emprunter”, not the capacity", async ({ page }) => {
        await principalField(page).fill("1000");
        await page.getByRole("button", { name: /^Frais de dossier\s/ }).click();
        await field(page, "Frais de dossier").fill("1500");

        await expect(
            results(page).getByText(
                "Les frais atteignent ou dépassent le capital à emprunter : le TAEG et le taux effectif hors assurance ne sont pas calculables."
            )
        ).toBeVisible();
        await expect(results(page).getByText(/la capacité d’emprunt/)).toHaveCount(0);
    });

    test("the repayment chart, the yearly chart and the amortization table show the capital that was entered", async ({ page }) => {
        const legend = results(page)
            .getByRole("heading", { level: 3, name: /^Vous rembourserez/ })
            .locator("xpath=..");
        await expect(legend.locator("dl > div").first()).toContainText("200 000 €");
        await expect(page.getByRole("heading", { name: "Votre prêt, année par année" })).toBeVisible();
        await expect(page.getByText("4 889 € la première année")).toBeVisible();
        await expect(page.getByRole("button", { name: "Tableau d’amortissement" })).toBeVisible();
    });

    test("the card sticks to the top of the screen, as on the capacity page", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await expect(card(page).locator("xpath=..")).toHaveCSS("position", "sticky");
    });
});

test.describe("gauge", () => {
    test.beforeEach(async ({ page }) => {
        await gotoAmount(page);
    });

    test("is a picture with a text: the rate, the parts per month and the limit", async ({ page }) => {
        await expect(gauge(page)).toHaveCount(1);
        await expect(gauge(page)).toHaveAccessibleName(
            "Taux d’endettement de 39,8 %. Par mois : crédits en cours 0,00 €, mensualité de crédit 1 033,71 €, assurance 0,00 €. Limite : 35 %."
        );
    });

    test("names the three parts when there are three", async ({ page }) => {
        await field(page, "Crédits en cours").fill("200");
        await chooseInsuranceRate(page);

        await expect(gauge(page)).toHaveAccessibleName(
            "Taux d’endettement de 49,4 %. Par mois : crédits en cours 200,00 €, mensualité de crédit 1 033,71 €, assurance 50,00 €. Limite : 35 %."
        );
    });

    test("gives each part of the gauge its color in the list “D’où vient ce taux”", async ({ page }) => {
        await field(page, "Crédits en cours").fill("200");
        await chooseInsuranceRate(page);

        const partColor = (key: string) =>
            gauge(page)
                .locator(`[data-part="${key}"]`)
                .evaluate((element) => getComputedStyle(element).backgroundColor);
        // The repayment chart has its own “Assurance” line: the list is the one under the title “D’où vient ce taux”.
        const origin = blockTitle(page, "D’où vient ce taux").locator("xpath=..");
        const swatchColor = (term: RegExp) =>
            origin.locator("dt", { hasText: term }).evaluate((element) => getComputedStyle(element, "::before").backgroundColor);

        expect(await swatchColor(/^Crédits en cours/)).toBe(await partColor("currentLoans"));
        expect(await swatchColor(/^Mensualité de crédit/)).toBe(await partColor("installment"));
        expect(await swatchColor(/^Assurance/)).toBe(await partColor("insurance"));
        expect(await swatchColor(/^Assurance/)).not.toBe(await swatchColor(/^Mensualité de crédit/));
    });

    test("draws the credit up to 79,5 % of the scale of 50 %, with the limit mark at 70 % and its label", async ({ page }) => {
        const picture = await box(gauge(page));
        const parts = gauge(page).locator("[data-part]");
        await expect(parts).toHaveCount(1);
        const part = await box(parts.first());
        const mark = await box(gauge(page).locator("[data-limit-mark]"));

        const track = await box(gauge(page).locator("[data-track]"));
        expect(part.width / track.width).toBeCloseTo(0.3976 / 0.5, 2);
        expect((mark.x + mark.width / 2 - track.x) / track.width).toBeCloseTo(0.7, 2);
        expect(picture.width).toBeGreaterThan(0);
        await expect(gauge(page).getByText("Limite : 35 %", { exact: true })).toBeVisible();
        await expect(gauge(page).getByText("0 %", { exact: true })).toBeVisible();
        await expect(gauge(page).getByText("50 % du revenu", { exact: true })).toBeVisible();
    });

    test("puts the label of the limit on the left of the mark when the mark is on the right half, and on the right otherwise", async ({ page }) => {
        const label = gauge(page).getByText("Limite : 35 %", { exact: true });
        const mark = gauge(page).locator("[data-limit-mark]");
        expect((await box(label)).x + (await box(label)).width).toBeLessThanOrEqual((await box(mark)).x);

        await field(page, "Crédits en cours").fill("910");
        await expect(gauge(page).getByText("80 % du revenu", { exact: true })).toBeVisible();
        expect((await box(label)).x).toBeGreaterThanOrEqual((await box(mark)).x + (await box(mark)).width);
    });

    test("extends its scale to 80 % for a rate of 74,8 %, and draws the current loans in a first part", async ({ page }) => {
        await field(page, "Crédits en cours").fill("910");

        const parts = gauge(page).locator("[data-part]");
        await expect(parts).toHaveCount(2);
        await expect(parts.first()).toHaveAttribute("data-part", "currentLoans");
        const track = await box(gauge(page).locator("[data-track]"));
        const first = await box(parts.first());
        expect(first.width / track.width).toBeCloseTo(0.35 / 0.8, 1);
    });

    test("is not drawn when the capital is wrong", async ({ page }) => {
        await principalField(page).fill("0");

        await expect(gauge(page)).toHaveCount(0);
    });
});

test.describe("rates by duration", () => {
    test.beforeEach(async ({ page }) => {
        await gotoAmount(page);
    });

    const durationItems = (page: Page) =>
        results(page).getByRole("heading", { level: 3, name: "Taux d’endettement selon la durée" }).locator("xpath=..").getByRole("listitem");

    test("shows 56,1 %, 45,8 % and 39,8 % for 15, 20 and 25 years, with the chosen duration in bold", async ({ page }) => {
        const items = durationItems(page);

        await expect(items).toHaveCount(3);
        await expect(items.nth(0)).toContainText("15 ans");
        await expect(items.nth(0)).toContainText("56,1 %");
        await expect(items.nth(1)).toContainText("20 ans");
        await expect(items.nth(1)).toContainText("45,8 %");
        await expect(items.nth(2)).toContainText("25 ans (votre choix)");
        await expect(items.nth(2)).toContainText("39,8 %");
        await expect(items.nth(2)).toHaveCSS("font-weight", "700");
    });

    test("each duration says “au-dessus de la limite” or “sous la limite”", async ({ page }) => {
        await expect(durationItems(page).getByText("au-dessus de la limite")).toHaveCount(3);

        await principalField(page).fill("150000");
        await expect(durationItems(page).getByText("au-dessus de la limite")).toHaveCount(1);
        await expect(durationItems(page).getByText("sous la limite", { exact: true })).toHaveCount(2);
    });

    test("every bar has the same scale, 60 % here, and the mark of the limit is at 35 / 60 of each track", async ({ page }) => {
        const shares = [0.561 / 0.6, 0.458 / 0.6, 0.3976 / 0.6];

        for (const [index, expected] of shares.entries()) {
            const item = durationItems(page).nth(index);
            // oxlint-disable-next-line no-await-in-loop -- one duration after the other
            const track = await box(item.locator("[data-track]"));
            // oxlint-disable-next-line no-await-in-loop -- idem
            const bar = await box(item.locator("[data-bar]"));
            // oxlint-disable-next-line no-await-in-loop -- idem
            const mark = await box(item.locator("[data-limit-mark]"));
            expect(bar.width / track.width).toBeCloseTo(expected, 1);
            expect((mark.x + mark.width / 2 - track.x) / track.width).toBeCloseTo(0.35 / 0.6, 2);
        }
    });

    test("the scale follows the highest rate: 74,8 % with current loans of 910 € gives a scale of 100 %", async ({ page }) => {
        await field(page, "Crédits en cours").fill("910");

        const item = durationItems(page).nth(0);
        const track = await box(item.locator("[data-track]"));
        const bar = await box(item.locator("[data-bar]"));
        const mark = await box(item.locator("[data-limit-mark]"));
        // 91,1 % on a scale of 100 %.
        expect(bar.width / track.width).toBeCloseTo(0.911, 1);
        expect((mark.x + mark.width / 2 - track.x) / track.width).toBeCloseTo(0.35, 2);
    });

    test("the bars are only a picture: the texts say everything", async ({ page }) => {
        await expect(durationItems(page).first().locator("[data-track]")).toHaveAttribute("aria-hidden", "true");
        await expect(results(page).getByText("Même capital, même taux d’intérêt. Seule la durée change. Le trait marque la limite de 35 %.")).toBeVisible();
    });
});

test.describe("page quality of the amount", () => {
    for (const [name, prepare] of Object.entries({
        "over the limit": async () => {},
        "under the limit": async (page: Page) => {
            await principalField(page).fill("150000");
        },
        "with current loans that take the whole limit": async (page: Page) => {
            await field(page, "Crédits en cours").fill("910");
        },
        "in error": async (page: Page) => {
            await principalField(page).fill("");
        },
    })) {
        test(`axe finds no defect ${name}`, async ({ page }) => {
            await gotoAmount(page);
            await prepare(page);
            await expect(results(page)).toBeVisible();

            const { violations } = await new AxeBuilder({ page }).analyze();
            expect(violations).toEqual([]);
        });
    }

    test("at text 200 %, the panel shows all its text without overflow at 320 px", async ({ page }) => {
        await gotoAmount(page, 320);
        await page.addStyleTag({ content: "html { font-size: 32px; }" });
        await field(page, "Crédits en cours").fill("200");

        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        expect(await clippedElements(results(page))).toEqual([]);
    });
});
