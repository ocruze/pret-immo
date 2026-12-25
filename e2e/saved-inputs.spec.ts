import { expect, test, type Page } from "@playwright/test";

import {
    addButton,
    addFinancedGuarantee,
    addPayment,
    amountField,
    backToLoan,
    chooseInsuranceRate,
    detailTitle,
    field,
    header,
    increaseField,
    numberField,
    openDetail,
    openSection,
    openSimulation,
    payment,
    paymentButton,
    results,
    section,
    startField,
    tableButton,
} from "./helpers";

// The amounts of the screen have no-break spaces: a space of the text matches any of them.
const spaced = (text: string) => new RegExp(text.replace(/[.?*+()|[\]\\]/g, "\\$&").replace(/ /g, "\\s"));

const income = (page: Page) => field(page, "Revenu mensuel");
const duration = (page: Page) => page.getByRole("slider", { name: "Durée du prêt" });
const resultCard = (page: Page) => results(page).locator("[data-surface=result]").first();
const reminder = (page: Page) => page.getByText(/^Votre prêt\s:/);
const feeField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Indemnités de remboursement anticipé", exact: true });
const objectiveLink = (page: Page, name: string) =>
    header(page).getByRole("navigation", { name: "Que voulez-vous calculer ?" }).getByRole("link", { name, exact: true });
// The purchase: its table, a cell by the start of its name, a rate, and the selected cell.
const table = (page: Page) => results(page).getByRole("table", { name: "Carte de l’apport et de la durée" });
const cell = (page: Page, name: string) => table(page).getByRole("button", { name: spaced(name) });
const selected = (page: Page) => table(page).getByRole("button", { pressed: true });
const rate = (page: Page, years: number) => field(page, `Taux d’intérêt sur ${years} ans, en % par an`);

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("inputs of the forms after a reload", () => {
    test("an income of 3 000 € and its capacity of 203 151 € stay", async ({ page }) => {
        await income(page).fill("3000");
        await expect(resultCard(page)).toContainText(spaced("203 151 €"));

        await page.reload();

        await expect(income(page)).toHaveValue("3000");
        await expect(resultCard(page)).toContainText(spaced("203 151 €"));
    });

    test("every field and choice of the capacity stays, with the same result", async ({ page }) => {
        await field(page, "Crédits en cours").fill("300");
        await duration(page).fill("22");
        await field(page, "Taux d’intérêt").fill("4,1");
        await chooseInsuranceRate(page);
        await page.getByRole("radio", { name: "capital restant dû" }).check();
        await addFinancedGuarantee(page, "2000");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("500");
        await page.getByRole("radio", { name: "mon budget" }).check();
        await field(page, "Budget mensuel").fill("1200");
        const result = await resultCard(page).innerText();

        await page.reload();

        await expect(page.getByRole("radio", { name: "mon budget" })).toBeChecked();
        await expect(field(page, "Budget mensuel")).toHaveValue("1200");
        await expect(duration(page)).toHaveValue("22");
        await expect(field(page, "Taux d’intérêt")).toHaveValue("4,1");
        await expect(resultCard(page)).toHaveText(result, { useInnerText: true });
        await openSection(page, "Assurance emprunteur");
        await expect(page.getByRole("radio", { name: "le taux annuel" })).toBeChecked();
        await expect(page.getByRole("radio", { name: "capital restant dû" })).toBeChecked();
        await openSection(page, "Garantie");
        await expect(page.getByRole("radio", { name: "caution" })).toBeChecked();
        await expect(field(page, "Frais de garantie")).toHaveValue("2000");
        await expect(page.getByRole("radio", { name: "avec le prêt" })).toBeChecked();
        await openSection(page, "Frais de dossier et de courtage");
        await expect(field(page, "Frais de dossier et de courtage")).toHaveValue("500");
        await page.getByRole("radio", { name: "mon revenu" }).check();
        await expect(field(page, "Crédits en cours")).toHaveValue("300");
    });

    test("the capital of the amount stays, with its debt ratio", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await field(page, "Capital à emprunter").fill("150000");
        await expect(resultCard(page)).toContainText(spaced("29,8 %"));

        await page.reload();

        await expect(field(page, "Capital à emprunter")).toHaveValue("150000");
        await expect(resultCard(page)).toContainText(spaced("29,8 %"));
    });

    test("an emptied income stays empty, with its error", async ({ page }) => {
        await income(page).fill("");

        await page.reload();

        await expect(income(page)).toHaveValue("");
        await expect(income(page)).toHaveAttribute("aria-invalid", "true");
        await expect(page.getByText("Le revenu mensuel doit être supérieur à 0")).toBeVisible();
    });
});

test.describe("card of the purchase after a reload", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("./?objectif=achat");
        await income(page).fill("3600");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");
    });

    test("the prices, the rates and the selected cell stay", async ({ page }) => {
        await field(page, "Prix du bien").fill("200000");
        await field(page, "Frais d’achat").fill("16000");
        await field(page, "Apport disponible").fill("60000");
        await rate(page, 15).fill("3,11");
        await rate(page, 20).fill("3,27");
        await rate(page, 25).fill("3,53");
        await cell(page, "40 000 € d’apport, 20 ans").click();

        await page.reload();

        await expect(rate(page, 15)).toHaveValue("3,11");
        await expect(rate(page, 20)).toHaveValue("3,27");
        await expect(rate(page, 25)).toHaveValue("3,53");
        await expect(selected(page)).toHaveAccessibleName(spaced("40 000 € d’apport, 20 ans : 1 000,05 € par mois"));
    });

    test("the free contribution, duration and rate stay, with their selected cell", async ({ page }) => {
        await field(page, "Autre apport").fill("42500");
        await field(page, "Autre durée").fill("22");
        await field(page, "Taux d’intérêt sur l’autre durée, en % par an").fill("3,30");
        await expect(selected(page)).toHaveAccessibleName(spaced("42 500 € d’apport, 22 ans à 3,30 %"));
        const name = (await selected(page).textContent())!;

        await page.reload();

        await expect(field(page, "Autre apport")).toHaveValue("42500");
        await expect(field(page, "Autre durée")).toHaveValue("22");
        await expect(field(page, "Taux d’intérêt sur l’autre durée, en % par an")).toHaveValue("3,30");
        await expect(selected(page)).toHaveText(name);
    });
});

test.describe("loan in detail after a reload", () => {
    test("?ecran=detail shows the loan of the inputs", async ({ page }) => {
        await income(page).fill("3000");
        await openDetail(page);

        await page.reload();

        await expect(page).toHaveURL(/\?ecran=detail$/);
        await expect(reminder(page)).toHaveText(spaced("Votre prêt : 203 151 € à 3,8 % sur 25 ans, 1 050,00 € par mois, sans assurance."));
    });

    test("?ecran=remboursements shows the same simulation: start of the loan, increase and payment", async ({ page }) => {
        await openSimulation(page);
        await page.getByRole("combobox", { name: "Mois" }).selectOption("3");
        await field(page, "Année").fill("2028");
        await increaseField(page).fill("100");
        await startField(page).fill("24");
        await addPayment(page, "20000", "60");
        await feeField(page, 1).fill("100");
        await payment(page, 1).getByRole("radio", { name: "Payer moins chaque mois" }).check();
        const gain = await resultCard(page).innerText();

        await page.reload();

        await expect(page).toHaveURL(/\?ecran=remboursements$/);
        await expect(page.getByRole("combobox", { name: "Mois" })).toHaveValue("3");
        await expect(field(page, "Année")).toHaveValue("2028");
        await expect(increaseField(page)).toHaveValue("100");
        await expect(startField(page)).toHaveValue("24");
        await expect(resultCard(page)).toHaveText(gain, { useInnerText: true });
        await paymentButton(page, 1).click();
        await expect(amountField(page, 1)).toHaveValue("20000");
        // The installment 60 from March 2028.
        await expect(numberField(page, 1)).toHaveAccessibleDescription("Après 5 ans, en février 2033.");
        await expect(feeField(page, 1)).toHaveValue("100");
        await expect(payment(page, 1).getByRole("radio", { name: "Payer moins chaque mois" })).toBeChecked();
    });

    test("a payment added after a reload changes no other payment", async ({ page }) => {
        await openSimulation(page);
        await addPayment(page, "20000", "60");
        await page.reload();
        await expect(detailTitle(page)).toBeVisible();

        await addPayment(page, "5000", "120");

        await expect(paymentButton(page, 1)).toContainText(spaced("20 000 €, mensualité n° 60"));
        await expect(paymentButton(page, 2)).toContainText(spaced("5 000 €, mensualité n° 120"));
    });

    test("a Tab through the unchanged fields leaves them following the loan", async ({ page }) => {
        await openSimulation(page);
        // Once while the field of the fee is empty, once with the legal maximum in it.
        await addButton(page).click();
        await feeField(page, 1).focus();
        await page.keyboard.press("Tab");
        await amountField(page, 1).fill("20000");
        await numberField(page, 1).fill("60");
        await expect(feeField(page, 1)).toHaveValue("380");
        await feeField(page, 1).focus();
        await page.keyboard.press("Tab");
        await startField(page).focus();
        await page.keyboard.press("Tab");

        await page.reload();
        await paymentButton(page, 1).click();
        await amountField(page, 1).fill("30000");

        await expect(feeField(page, 1)).toHaveValue("570");
        await backToLoan(page);
        await duration(page).fill("1");
        await openSimulation(page);
        await expect(startField(page)).toHaveValue("11");
    });
});

test.describe("what the page does not keep", () => {
    test("the open sections, the view of the table and the value of the card come back to their start", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await openDetail(page);
        await tableButton(page).click();
        await page.getByRole("radio", { name: "mois par mois" }).check({ force: true });

        await page.reload();

        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "false");
        await tableButton(page).click();
        await expect(page.getByRole("radio", { name: "par année" })).toBeChecked();
        await backToLoan(page);
        await expect(section(page, "Assurance emprunteur")).toHaveAttribute("aria-expanded", "false");
    });

    test("a new tab starts with the values of a first visit", async ({ page, context }) => {
        await income(page).fill("3000");

        const newTab = await context.newPage();
        await newTab.goto("./");

        await expect(income(newTab)).toHaveValue("2600");
        await expect(resultCard(newTab)).toContainText(spaced("176 064 €"));
    });

    test("saved data that the page cannot read gives the values of a first visit", async ({ page }) => {
        await income(page).fill("3000");
        const saved = await page.evaluate(() => {
            const keys = Object.keys(window.sessionStorage);
            for (const key of keys) window.sessionStorage.setItem(key, "{“unreadable”");
            return keys.length;
        });
        expect(saved).toBe(1);

        await page.reload();

        await expect(income(page)).toHaveValue("2600");
        await expect(resultCard(page)).toContainText(spaced("176 064 €"));
    });
});

test.describe("storage that the browser refuses", () => {
    for (const [name, refuse] of [
        [
            "its access",
            () =>
                Object.defineProperty(window, "sessionStorage", {
                    get: () => {
                        throw new DOMException("refused", "SecurityError");
                    },
                }),
        ],
        [
            "its reading and its writing",
            () => {
                const fail = () => {
                    throw new DOMException("refused", "QuotaExceededError");
                };
                Storage.prototype.getItem = fail;
                Storage.prototype.setItem = fail;
            },
        ],
    ] as const) {
        test(`with a refusal of ${name}, the simulator works as without saved inputs`, async ({ page }) => {
            const errors: string[] = [];
            page.on("pageerror", (error) => errors.push(error.message));
            await page.addInitScript(refuse);
            await page.goto("./");

            await income(page).fill("3000");
            await expect(resultCard(page)).toContainText(spaced("203 151 €"));
            await objectiveLink(page, "Un montant précis").click();
            await expect(income(page)).toHaveValue("3000");
            await page.reload();

            await expect(income(page)).toHaveValue("2600");
            expect(errors).toEqual([]);
        });
    }
});
