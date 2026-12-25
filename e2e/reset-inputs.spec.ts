import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import {
    COLORS,
    addButton,
    addPayment,
    backToLoan,
    box,
    clippedElements,
    compareButton,
    doubleTextSize,
    field,
    header,
    horizontalOverflow,
    income,
    increaseField,
    openDetail,
    openSection,
    openSimulation,
    paymentButton,
    rate,
    resultCard,
    results,
    section,
    selectedCell,
    startField,
    tableButton,
} from "./helpers";

const resetButton = (page: Page) => page.getByRole("button", { name: "Réinitialiser", exact: true });
const payments = (page: Page) => page.getByRole("button", { name: /^Versement \d/ });
const objectiveLink = (page: Page, name: string) =>
    header(page).getByRole("navigation", { name: "Que voulez-vous calculer ?" }).getByRole("link", { name, exact: true });
const monthField = (page: Page) => page.getByRole("combobox", { name: "Mois" });
const sentence = (page: Page) => page.locator("form").getByText("Toutes les saisies sont réinitialisées.", { exact: true });
const undoLink = (page: Page) => page.getByRole("button", { name: "Annuler", exact: true });

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("what the reset changes", () => {
    test("an income of 3 000 € and a payment of 20 000 €: a click in “Un montant précis” resets the three forms and the simulation", async ({ page }) => {
        await income(page).fill("3000");
        await openSimulation(page);
        await addPayment(page, "20000", "60");
        await backToLoan(page);
        await objectiveLink(page, "Un montant précis").click();

        await resetButton(page).click();

        for (const name of ["Un montant précis", "Financer un achat", "Ma capacité maximale"]) {
            // oxlint-disable-next-line no-await-in-loop -- one objective after the other
            await objectiveLink(page, name).click();
            // oxlint-disable-next-line no-await-in-loop
            await expect(income(page)).toHaveValue("2600");
        }
        await openSimulation(page);
        await expect(payments(page)).toHaveCount(0);
    });

    test("after a reload, it brings back the values of a first visit, not those of before the reload", async ({ page }) => {
        await income(page).fill("3000");
        await page.getByRole("slider", { name: "Durée du prêt" }).fill("10");
        await page.reload();
        await expect(income(page)).toHaveValue("3000");

        await resetButton(page).click();

        await expect(income(page)).toHaveValue("2600");
        await expect(page.getByRole("slider", { name: "Durée du prêt" })).toHaveValue("25");
        await expect(resultCard(page)).toContainText(/176\s064\s€/);
    });

    test("the rates, the free fields and the selected cell of the card come back", async ({ page }) => {
        await objectiveLink(page, "Financer un achat").click();
        const name = (await selectedCell(page).textContent())!;
        await rate(page, 20).fill("5");
        await field(page, "Autre apport").fill("42500");
        await field(page, "Autre durée").fill("22");

        await resetButton(page).click();

        await expect(rate(page, 20)).toHaveValue("3,69");
        await expect(field(page, "Autre apport")).toHaveValue("");
        await expect(field(page, "Autre durée")).toHaveValue("");
        await expect(selectedCell(page)).toHaveText(name);
    });

    test("the start of the loan comes back to the month of the click, with no increase", async ({ page }) => {
        await page.clock.setFixedTime(new Date("2027-02-15T12:00:00"));
        // The tab keeps the start of the loan of its first visit, before the clock was set.
        await page.evaluate(() => window.sessionStorage.clear());
        await page.goto("./");
        await openSimulation(page);
        await monthField(page).selectOption("septembre");
        await field(page, "Année").fill("2030");
        await increaseField(page).fill("100");
        await startField(page).fill("24");
        await backToLoan(page);
        await page.clock.setFixedTime(new Date("2028-05-15T12:00:00"));

        await resetButton(page).click();

        await openSimulation(page);
        await expect(monthField(page).locator("option:checked")).toHaveText("mai");
        await expect(field(page, "Année")).toHaveValue("2028");
        await expect(increaseField(page)).toHaveValue("");
        // The unchanged field follows the duration of the loan again.
        await expect(startField(page)).toHaveValue("13");
    });

    test("the objective, the address, the open sections and the view of the table stay", async ({ page }) => {
        await objectiveLink(page, "Un montant précis").click();
        await openDetail(page);
        await tableButton(page).click();
        await page.getByRole("radio", { name: "mois par mois" }).check({ force: true });
        await backToLoan(page);
        await openSection(page, "Assurance emprunteur");
        const address = page.url();

        await resetButton(page).click();

        await expect(page).toHaveURL(address);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pouvez-vous emprunter ce montant ?");
        await expect(section(page, "Assurance emprunteur")).toHaveAttribute("aria-expanded", "true");
        await openDetail(page);
        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(page.getByRole("radio", { name: "mois par mois" })).toBeChecked();
    });
});

test.describe("sentence and “Annuler”", () => {
    test("show under the button after the click, which keeps the focus, and not before", async ({ page }) => {
        await expect(sentence(page)).toHaveCount(0);
        await expect(undoLink(page)).toHaveCount(0);

        await resetButton(page).click();

        await expect(sentence(page)).toBeVisible();
        await expect(undoLink(page)).toBeVisible();
        await expect(resetButton(page)).toBeFocused();
        // Not a second message for screen readers.
        await expect(sentence(page).locator("xpath=ancestor-or-self::*[@role='status']")).toHaveCount(0);
    });
});

test.describe("“Annuler”", () => {
    test("brings back all the inputs of before the first of two clicks, then leaves with the sentence", async ({ page }) => {
        await income(page).fill("3000");
        await openSimulation(page);
        await monthField(page).selectOption("mars");
        await increaseField(page).fill("100");
        await startField(page).fill("24");
        await addPayment(page, "20000", "60");
        await backToLoan(page);
        await objectiveLink(page, "Financer un achat").click();
        await rate(page, 20).fill("5");
        await results(page)
            .getByRole("table")
            .getByRole("button", { name: /40\s000\s€ d’apport, 25 ans/ })
            .click();
        const name = (await selectedCell(page).textContent())!;

        await resetButton(page).click();
        await resetButton(page).click();
        await undoLink(page).click();

        await expect(sentence(page)).toHaveCount(0);
        await expect(undoLink(page)).toHaveCount(0);
        await expect(resetButton(page)).toBeFocused();
        await expect(income(page)).toHaveValue("3000");
        await expect(rate(page, 20)).toHaveValue("5");
        await expect(selectedCell(page)).toHaveText(name);
        await objectiveLink(page, "Ma capacité maximale").click();
        await openSimulation(page);
        await expect(monthField(page).locator("option:checked")).toHaveText("mars");
        await expect(increaseField(page)).toHaveValue("100");
        await expect(startField(page)).toHaveValue("24");
        await expect(payments(page)).toHaveCount(1);
        await expect(payments(page)).toContainText(/20\s000\s€, mensualité n° 60/);
    });

    test("a payment added after “Annuler” has a new identifier and changes no other payment", async ({ page }) => {
        await openSimulation(page);
        await addPayment(page, "20000", "60");
        await backToLoan(page);
        await resetButton(page).click();
        await undoLink(page).click();
        await openSimulation(page);

        await addPayment(page, "5000", "120");

        await expect(paymentButton(page, 1)).toContainText(/20\s000\s€, mensualité n° 60/);
        await expect(paymentButton(page, 2)).toContainText(/5\s000\s€, mensualité n° 120/);
    });
});

test.describe("next entry after the reset", () => {
    const expectGone = async (page: Page) => {
        await expect(sentence(page)).toHaveCount(0);
        await expect(undoLink(page)).toHaveCount(0);
    };

    test.beforeEach(async ({ page }) => {
        await resetButton(page).click();
        await expect(sentence(page)).toBeVisible();
    });

    test("removes the sentence, which does not come back with the value of the start", async ({ page }) => {
        await income(page).fill("3000");
        await expectGone(page);

        await income(page).fill("2600");

        await expectGone(page);
    });

    test("the value of the start typed over itself is an entry", async ({ page }) => {
        await field(page, "Crédits en cours").selectText();
        await page.keyboard.press("0");

        await expect(field(page, "Crédits en cours")).toHaveValue("0");
        await expectGone(page);
    });

    test("a change of the shown value of the card is not an entry", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await objectiveLink(page, "Achat").click();
        await page.getByRole("radio", { name: "Intérêts" }).check({ force: true });

        await expect(page.getByRole("radio", { name: "Intérêts" })).toBeChecked();
        await expect(sentence(page)).toBeVisible();
    });

    test("a choice is an entry", async ({ page }) => {
        await page.getByRole("radio", { name: "mon budget" }).check();

        await expectGone(page);
    });

    test("a cell of the card is an entry", async ({ page }) => {
        await objectiveLink(page, "Financer un achat").click();
        await expect(sentence(page)).toBeVisible();

        await results(page)
            .getByRole("table")
            .getByRole("button", { name: /40\s000\s€ d’apport, 25 ans/ })
            .click();

        await expectGone(page);
    });

    test("“Comparer avec un autre apport ou une autre durée” is an entry", async ({ page }) => {
        await compareButton(page).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Comment financer votre achat ?");

        await expectGone(page);
    });

    test("an added payment is an entry", async ({ page }) => {
        await openSimulation(page);
        await addButton(page).click();
        await backToLoan(page);

        await expectGone(page);
    });

    test("a change of objective or of screen is not an entry", async ({ page }) => {
        for (const name of ["Un montant précis", "Financer un achat", "Ma capacité maximale"]) {
            // oxlint-disable-next-line no-await-in-loop -- one objective after the other
            await objectiveLink(page, name).click();
            // oxlint-disable-next-line no-await-in-loop
            await expect(sentence(page)).toBeVisible();
        }

        await openDetail(page);
        await backToLoan(page);

        await expect(sentence(page)).toBeVisible();
    });

    // A number field can give back its value as a text when it loses the focus.
    for (const objective of ["Ma capacité maximale", "Un montant précis", "Financer un achat"]) {
        test(`a Tab through the unchanged fields of “${objective}” is not an entry`, async ({ page }) => {
            await objectiveLink(page, objective).click();
            await openSection(page, "Assurance emprunteur");
            await openSection(page, "Frais de dossier et de courtage");
            // The fields of the form, then those of the card of the purchase.
            const fields = page.locator("form input[type=text], table input[type=text]");
            expect(await fields.count()).toBeGreaterThan(3);

            for (const input of await fields.all()) {
                // oxlint-disable-next-line no-await-in-loop -- one field after the other
                await input.focus();
                // oxlint-disable-next-line no-await-in-loop
                await page.keyboard.press("Tab");
            }

            await expect(sentence(page)).toBeVisible();
        });
    }

    test("a Tab through the unchanged fields of the simulation is not an entry", async ({ page }) => {
        await openSimulation(page);
        for (const input of [field(page, "Année"), increaseField(page), startField(page)]) {
            // oxlint-disable-next-line no-await-in-loop -- one field after the other
            await input.focus();
            // oxlint-disable-next-line no-await-in-loop
            await page.keyboard.press("Tab");
        }

        await backToLoan(page);

        await expect(sentence(page)).toBeVisible();
    });

    test("after a reload, the sentence and “Annuler” do not come back", async ({ page }) => {
        await page.reload();
        await expect(income(page)).toHaveValue("2600");

        await expectGone(page);
    });
});

test.describe("message for screen readers", () => {
    const status = (page: Page) => page.getByRole("status");
    const MESSAGE = "Toutes les saisies sont réinitialisées.";

    for (const [objective, result] of [
        ["Ma capacité maximale", /^Capacité d’emprunt : 176\s064\s€\. Sans assurance, sur 25 ans\.$/],
        ["Un montant précis", /^Taux d’endettement : 39,8\s%\. Au-dessus de la limite de 35\s%\.$/],
        ["Financer un achat", /20 ans/],
    ] as const) {
        test(`in “${objective}”, the only message starts with the sentence, then gives the result`, async ({ page }) => {
            await objectiveLink(page, objective).click();
            await expect(status(page)).toHaveText(result);
            const before = (await status(page).textContent())!;

            await resetButton(page).click();

            await expect(status(page)).toHaveCount(1);
            await expect(status(page)).toHaveText(`${MESSAGE} ${before}`, { useInnerText: false });
            await income(page).fill("3000");
            await expect(status(page)).not.toContainText(MESSAGE);
        });
    }
});

test.describe("button, sentence and “Annuler” on the screen", () => {
    for (const objective of ["Ma capacité maximale", "Un montant précis", "Financer un achat"]) {
        test(`in “${objective}”, the outlined red button is the end of the form, aligned to the left`, async ({ page }) => {
            await objectiveLink(page, objective).click();
            const form = await box(page.locator("form"));
            const button = await box(resetButton(page));

            await expect(page.locator("form").getByRole("button").last()).toHaveText("Réinitialiser");
            await expect(resetButton(page)).toHaveCSS("color", COLORS.error);
            await expect(resetButton(page)).toHaveCSS("border-top-color", COLORS.error);
            await expect(resetButton(page)).toHaveAttribute("type", "button");
            expect(button.x).toBeCloseTo(form.x, 0);
            expect(button.width).toBeLessThan(form.width);
            expect(button.y + button.height).toBeCloseTo(form.y + form.height, 0);
        });
    }

    test("the detail has no button to reset", async ({ page }) => {
        await openDetail(page);
        await expect(resetButton(page)).toHaveCount(0);
        await page.getByRole("switch").check();
        await expect(addButton(page)).toBeVisible();
        await expect(resetButton(page)).toHaveCount(0);
    });

    test("the sentence is 8 px under the button, and “Annuler” 12 px after it, with a height of 44 px", async ({ page }) => {
        await resetButton(page).click();

        const button = await box(resetButton(page));
        const line = await box(sentence(page).locator("xpath=.."));
        const text = await box(sentence(page));
        const link = await box(undoLink(page));

        expect(line.y - (button.y + button.height)).toBeCloseTo(8, 0);
        expect(link.x - (text.x + text.width)).toBeCloseTo(12, 0);
        expect(link.height).toBeGreaterThanOrEqual(44);
        expect(text.y + text.height / 2).toBeCloseTo(link.y + link.height / 2, 0);
    });

    for (const [objective, address] of [
        ["Ma capacité maximale", "./"],
        ["Un montant précis", "./?objectif=montant"],
        ["Financer un achat", "./?objectif=achat"],
    ]) {
        test(`axe finds no defect in “${objective}” with the sentence`, async ({ page }) => {
            await page.goto(address);
            await resetButton(page).click();
            await expect(sentence(page)).toBeVisible();

            expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
        });

        test(`at 320 px and a text of 200 %, the form of “${objective}” cuts nothing with the sentence`, async ({ page }) => {
            await page.setViewportSize({ width: 320, height: 800 });
            await doubleTextSize(page);
            // On a narrow screen, the objectives of the header have shorter names.
            await page.goto(address);
            await resetButton(page).click();
            await expect(sentence(page)).toBeVisible();

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            expect(await clippedElements(page.locator("form"))).toEqual([]);
        });
    }
});
