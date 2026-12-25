import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import {
    addFinancedGuarantee,
    backToLoan,
    box,
    chooseInsuranceRate,
    clippedElements,
    compareButton,
    costsList,
    costsTable,
    costsZone,
    detailButton,
    detailHeader,
    detailTitle,
    doubleTextSize,
    earlyRepaymentButton,
    expectOpened,
    field,
    header,
    horizontalOverflow,
    openDetail,
    openSection,
    results,
    simulationSwitch,
    simulationZone,
} from "./helpers";

const DETAIL_TAB_TITLE = "Votre prêt en détail – Prêt immo";

const chartTitle = (page: Page) => page.getByRole("heading", { level: 2, name: "Votre prêt, année par année" });
const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const assumptionsButton = (page: Page) => page.getByRole("button", { name: "Comment c’est calculé" });
const repaidSentence = (page: Page) => costsZone(page).getByText(/^Vous rembourserez/);
const views = (page: Page) => page.getByRole("navigation", { name: "Vues du prêt" });
const addButton = (page: Page) => page.getByRole("button", { name: "Ajouter un versement" });
const increaseField = (page: Page) => field(page, "Montant de la hausse");
const paymentAmount = (page: Page) => page.getByRole("region", { name: /^Versement 1/ }).getByRole("textbox", { name: "Montant", exact: true });
const paymentNumber = (page: Page) => page.getByRole("textbox", { name: "Avec la mensualité n°", exact: true });
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
// The rates are the last list of the costs.
const rates = (page: Page) => costsZone(page).locator("dl").last().locator("> div");
// The rows of a compared table, without its headers of column: the label with its note, then “Sans” and “Avec”.
const comparedRows = (page: Page, title: "Ce que vous remboursez" | "Ce que le prêt coûte") => costsTable(page, title).locator("tbody tr");
// A line of a list: the term with its note, then its value. The amounts have no-break spaces.
const line = (...parts: string[]) => new RegExp(`^${parts.map((part) => part.replace(/[.()]/g, "\\$&").replace(/ /g, "\\s")).join("\\s*")}$`);
// The list under a title of level 3 of the panel.
const block = (page: Page, name: string) => results(page).getByRole("heading", { level: 3, name, exact: true }).locator("xpath=..");

// The loan of the mockup: 4 200 € of income, 250 € of loans, insurance of 0,30 % of the remaining capital,
// 1 000 € of application fee, a guarantee of 2 000 € paid with the loan.
const fillMockup = async (page: Page) => {
    await field(page, "Revenu mensuel").fill("4200");
    await field(page, "Crédits en cours").fill("250");
    await chooseInsuranceRate(page);
    await page.getByRole("radio", { name: "capital restant dû" }).check();
    await addFinancedGuarantee(page, "2000");
    await openSection(page, "Frais de dossier et de courtage");
    await field(page, "Frais de dossier et de courtage").fill("1000");
};

const addPayment = async (page: Page, amount: string, installmentNumber: string) => {
    await addButton(page).click();
    await paymentAmount(page).fill(amount);
    await paymentNumber(page).fill(installmentNumber);
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("screens of the answer", () => {
    for (const path of ["./", "./?objectif=montant"]) {
        test(`${path} has no repayment chart, no fees section, no yearly chart and no table`, async ({ page }) => {
            await page.goto(path);

            await expect(results(page).getByRole("heading", { level: 3, name: "Votre prêt" })).toBeVisible();
            await expect(costsZone(page)).toHaveCount(0);
            await expect(page.getByRole("button", { name: /Frais et coûts/ })).toHaveCount(0);
            await expect(chartTitle(page)).toHaveCount(0);
            await expect(tableButton(page)).toHaveCount(0);
            await expect(assumptionsButton(page)).toBeVisible();
        });
    }

    test("“Votre prêt” gives the debt ratio, the total cost, then the TAEG", async ({ page }) => {
        await fillMockup(page);

        await expect(block(page, "Votre prêt").locator("dl > div")).toHaveText([
            line("Taux d’endettement", "1 470,00 € par mois sur un revenu de 4 200,00 €", "35,0 %"),
            line("Coût total", "intérêts, assurance et frais", "136 748 €"),
            line("TAEG estimé", "4,31 %"),
        ]);
        await expect(results(page).getByText(/Les frais atteignent|^Sans les frais/)).toHaveCount(0);
    });

    test("from the budget, “Votre prêt” says that the debt ratio is not calculated, and why", async ({ page }) => {
        await page.getByRole("radio", { name: "mon budget" }).check();
        await field(page, "Budget mensuel").fill("1000");

        await expect(block(page, "Votre prêt").locator("dl > div")).toHaveText([
            line("Taux d’endettement", "il dépend de votre revenu, non saisi", "non calculé"),
            line("Coût total", "intérêts et assurance", "106 523 €"),
            line("TAEG partiel", "assurance et frais de dossier et de courtage non saisis", "3,87 %"),
        ]);
    });

    test("for an amount, “Votre prêt” starts with the entered capital, and does not repeat the debt ratio of the card", async ({ page }) => {
        await page.goto("./?objectif=montant");

        await expect(block(page, "Votre prêt").locator("dl > div")).toHaveText([
            line("Capital emprunté", "votre saisie", "200 000 €"),
            line("Coût total", "intérêts et assurance", "110 114 €"),
            line("TAEG partiel", "assurance et frais de dossier et de courtage non saisis", "3,87 %"),
        ]);
    });

    test("fees of 1 000 € on 1 000 € give the reason why there is no TAEG, under the block", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await field(page, "Capital à emprunter").fill("1000");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");

        await expect(block(page, "Votre prêt").locator("dl > div").last()).toContainText("—");
        await expect(
            block(page, "Votre prêt").getByText(
                "Les frais atteignent ou dépassent le capital à emprunter : le TAEG et le taux effectif hors assurance ne sont pas calculables.",
                { exact: true }
            )
        ).toBeVisible();
    });

    test("two buttons without help, then the comparison, follow “Votre prêt”", async ({ page }) => {
        const compare = compareButton(page);
        const cost = await box(block(page, "Votre prêt"));
        const [detail, early, comparison] = await Promise.all([box(detailButton(page)), box(earlyRepaymentButton(page)), box(compare)]);

        expect(detail.y).toBeCloseTo(cost.y + cost.height + 16, 0);
        for (const button of [detail, early, comparison]) expect(button.height).toBeGreaterThanOrEqual(48);
        expect(comparison.y).toBeGreaterThanOrEqual(Math.max(detail.y + detail.height, early.y + early.height) + 12);
        for (const button of [detailButton(page), earlyRepaymentButton(page), compare]) {
            // oxlint-disable-next-line no-await-in-loop -- one button after the other
            await expect(button).not.toHaveAttribute("aria-describedby", /.+/);
        }
        await expect(detailButton(page).locator("svg.tabler-icon-arrow-right")).toHaveAttribute("aria-hidden", "true");
        await expect(detailButton(page)).toHaveCSS("background-color", "rgb(15, 90, 82)");
        await expect(earlyRepaymentButton(page)).toHaveCSS("background-color", "rgb(255, 255, 255)");
    });

    for (const [width, expected] of [
        [320, "as wide as the panel, one under the other"],
        [768, "the two buttons of the detail side by side"],
    ] as const) {
        test(`at ${width} px, the buttons are ${expected}`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            const compare = compareButton(page);
            const [detail, early, comparison] = await Promise.all([box(detailButton(page)), box(earlyRepaymentButton(page)), box(compare)]);

            if (width === 320) {
                for (const button of [detail, early, comparison]) expect([button.x, button.width]).toEqual([16, 288]);
                expect(early.y).toBeCloseTo(detail.y + detail.height + 12, 0);
            } else {
                expect(early.y).toBeCloseTo(detail.y, 0);
                expect(early.x).toBeCloseTo(detail.x + detail.width + 12, 0);
                expect(comparison.x).toBeCloseTo(detail.x, 0);
                expect(comparison.width).toBeLessThan(width / 2 + 60);
            }
        });
    }
});

test.describe("opening of the detail", () => {
    for (const [path, address] of [
        ["./", /\/pret-immo\/\?ecran=detail$/],
        ["./?objectif=montant", /\/pret-immo\/\?objectif=montant&ecran=detail$/],
    ] as const) {
        test(`from ${path}: the address, the tab title, the top of the page and the focus on the title`, async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 500 });
            await page.goto(path);
            await detailButton(page).focus();
            expect(await scrollY(page)).toBeGreaterThan(0);

            await page.keyboard.press("Enter");

            await expect(detailTitle(page)).toBeFocused();
            expect(await scrollY(page)).toBe(0);
            await expect(page).toHaveURL(address);
            await expect(page).toHaveTitle(DETAIL_TAB_TITLE);
            await expect(views(page)).toHaveCount(0);
            await expect(simulationSwitch(page)).not.toBeChecked();
            await expect(header(page).locator("[aria-current]")).toHaveAttribute("aria-current", "true");
        });

        test(`from ${path}: the address of the detail opens it again after a reload`, async ({ page }) => {
            await page.goto(path);
            await openDetail(page);

            await page.reload();

            await expect(detailTitle(page)).toBeVisible();
            await expect(page).toHaveURL(address);
            await expect(page).toHaveTitle(DETAIL_TAB_TITLE);
        });
    }

    const withoutLoan: [string, string, string, RegExp][] = [
        ["an error", "Taux d’intérêt", "", /^Résultat non calculé/],
        ["no budget left", "Crédits en cours", "1000", /^Aucune capacité d’emprunt calculable/],
    ];
    for (const [cause, name, value, message] of withoutLoan) {
        test(`with ${cause}, an address of the detail shows the screen of the objective, and loses “ecran”`, async ({ page }) => {
            await openDetail(page);
            await page.goBack();
            await field(page, name).fill(value);
            const length = await page.evaluate(() => window.history.length);

            await page.goForward();

            await expect(page).toHaveURL(/\/pret-immo\/$/);
            await expect(page.getByRole("heading", { level: 1, name: "Combien pouvez-vous emprunter ?" })).toBeVisible();
            await expect(results(page).getByRole("group", { name: message })).toBeVisible();
            expect(await page.evaluate(() => window.history.length)).toBe(length);
        });
    }

    test("the Back button goes back to the screen of the objective, and Forward opens the detail again", async ({ page }) => {
        await openDetail(page);

        await page.goBack();
        await expect(page.getByRole("heading", { level: 1, name: "Combien pouvez-vous emprunter ?" })).toBeFocused();
        await page.goForward();

        await expect(detailTitle(page)).toBeFocused();
        await expect(page).toHaveURL(/\?ecran=detail$/);
    });
});

test.describe("costs of the loan", () => {
    test("fees that reach the capital: the reason is under the missing rates, once", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await field(page, "Capital à emprunter").fill("1000");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");
        await openDetail(page);

        await expect(costsZone(page).getByText(/^Les frais atteignent ou dépassent le capital à emprunter/)).toBeVisible();
        await expect(page.getByText(/^Les frais atteignent/)).toHaveCount(1);
    });

    test("shows what is repaid, what the loan costs and its rates, then the chart and the table, as in the mockup", async ({ page }) => {
        await fillMockup(page);
        await openDetail(page);

        await expect(costsZone(page).getByRole("heading")).toHaveText(["Coûts du prêt", "Ce que vous remboursez", "Ce que le prêt coûte"]);
        await expect(repaidSentence(page)).toHaveText(/^Vous rembourserez\s358\s900\s€\.$/);
        await expect(costsList(page, "Ce que vous remboursez")).toHaveText([
            line("Capital", "225 151 €"),
            line("Intérêts", "123 962 €"),
            line("Assurance", "9 786 €"),
            line("Total remboursé", "358 900 €"),
        ]);
        await expect(costsList(page, "Ce que le prêt coûte")).toHaveText([
            line("Intérêts et assurance", "133 748 €"),
            line("Frais de dossier et de courtage", "payés comptant", "1 000 €"),
            line("Frais de garantie", "payés avec le prêt : il vous reste 223 151 € pour votre projet", "2 000 €"),
            line("Coût total", "intérêts, assurance et frais", "136 748 €"),
        ]);
        await expect(rates(page)).toHaveText([line("TAEG estimé", "4,31 %"), line("Taux effectif hors assurance", "intérêts et frais", "4,00 %")]);
        await expect(costsZone(page).getByRole("table")).toHaveCount(0);
        await expect(chartTitle(page)).toBeVisible();
        await expect(tableButton(page)).toBeVisible();
    });

    test("without fees or insurance, has no line of fee and names the interest alone", async ({ page }) => {
        await openDetail(page);

        await expect(costsList(page, "Ce que vous remboursez")).toHaveText([
            line("Capital", "176 064 €"),
            line("Intérêts", "96 936 €"),
            line("Total remboursé", "273 000 €"),
        ]);
        await expect(costsList(page, "Ce que le prêt coûte")).toHaveText([
            line("Intérêts", "96 936 €"),
            line("Coût total", "intérêts et assurance", "96 936 €"),
        ]);
    });

    test("the chart is not in an accordion, and only the table and the assumptions are accordions", async ({ page }) => {
        await openDetail(page);

        await expect(page.locator(".mantine-Accordion-item").filter({ has: chartTitle(page) })).toHaveCount(0);
        await expect(page.locator("#loan-capacity .mantine-Accordion-control")).toHaveText(["Tableau d’amortissement", "Comment c’est calculé"]);
        expect((await box(chartTitle(page))).y).toBeLessThan((await box(tableButton(page))).y);
    });
});

test.describe("costs with a simulation", () => {
    // 20 000 € paid with the installment n° 60: the board “versement” of the mockup.
    const simulate = async (page: Page) => {
        await fillMockup(page);
        await earlyRepaymentButton(page).click();
        await addPayment(page, "20000", "60");
    };

    test("compares the loan without and with the simulation, in two bars and two tables", async ({ page }) => {
        await simulate(page);

        await expect(repaidSentence(page)).toHaveText(/^Vous rembourserez\s336\s811\s€ au lieu de 358\s900\s€\.$/);
        await expect(costsZone(page).getByText("Sans remboursement anticipé", { exact: true }).locator("xpath=..")).toHaveText(
            line("Sans remboursement anticipé", "358 900 €")
        );
        await expect(costsZone(page).getByText("Avec votre simulation", { exact: true }).locator("xpath=..")).toHaveText(
            line("Avec votre simulation", "336 811 €")
        );
        for (const title of ["Ce que vous remboursez", "Ce que le prêt coûte"] as const) {
            // oxlint-disable-next-line no-await-in-loop -- one table after the other
            await expect(costsTable(page, title).getByRole("columnheader")).toHaveText(["Sans", "Avec"]);
        }
        await expect(comparedRows(page, "Ce que vous remboursez")).toHaveText([
            line("Capital", "225 151 €", "225 151 €"),
            line("Intérêts", "123 962 €", "103 489 €"),
            line("Assurance", "9 786 €", "8 170 €"),
            line("Total remboursé", "358 900 €", "336 811 €"),
        ]);
        await expect(comparedRows(page, "Ce que le prêt coûte")).toHaveText([
            line("Intérêts et assurance", "133 748 €", "111 660 €"),
            line("Frais de dossier et de courtage", "payés comptant", "1 000 €", "1 000 €"),
            line("Frais de garantie", "payés avec le prêt : il vous reste 223 151 € pour votre projet", "2 000 €", "2 000 €"),
            line("Indemnités de remboursement anticipé", "maximum légal", "0 €", "380 €"),
            line("Coût total", "intérêts, assurance et frais", "136 748 €", "115 040 €"),
        ]);
        await expect(costsTable(page, "Ce que le prêt coûte").getByRole("rowheader", { name: /^Coût total/ })).toBeVisible();
        await expect(rates(page)).toHaveText([
            line("TAEG estimé", "pour le prêt d’origine, sans la simulation", "4,31 %"),
            line("Taux effectif hors assurance", "intérêts et frais", "4,00 %"),
        ]);
    });

    test("an empty payment changes nothing: the costs have one column", async ({ page }) => {
        await earlyRepaymentButton(page).click();
        await addButton(page).click();

        await expect(repaidSentence(page)).toHaveText(/^Vous rembourserez\s273\s000\s€\.$/);
        await expect(costsZone(page).getByRole("table")).toHaveCount(0);
        await expect(chartTitle(page).locator("xpath=..").getByText("Versements en une fois")).toHaveCount(0);
    });

    test("a wrong field shows the loan itself again, in the costs, the chart and the table", async ({ page }) => {
        await simulate(page);
        const paymentsInChart = chartTitle(page).locator("xpath=..").locator("dl:visible").getByText("Versements en une fois");
        await expect(paymentsInChart).toBeVisible();

        await paymentNumber(page).fill("320");

        await expect(results(page).getByRole("group", { name: "Résultat non calculé" })).toBeVisible();
        await expect(repaidSentence(page)).toHaveText(/^Vous rembourserez\s358\s900\s€\.$/);
        await expect(costsZone(page).getByRole("table")).toHaveCount(0);
        await expect(chartTitle(page)).toBeVisible();
        await expect(paymentsInChart).toHaveCount(0);
        await expect(tableButton(page)).toBeVisible();

        await paymentNumber(page).fill("60");

        await expect(repaidSentence(page)).toContainText("au lieu de");
        await expect(paymentsInChart).toBeVisible();
    });

    test("the detail without the simulation ignores the entries, which stay for the next simulation", async ({ page }) => {
        await simulate(page);
        await backToLoan(page);

        await openDetail(page);

        await expect(simulationSwitch(page)).not.toBeChecked();
        await expect(repaidSentence(page)).toHaveText(/^Vous rembourserez\s358\s900\s€\.$/);
        await expect(costsZone(page).getByRole("table")).toHaveCount(0);
        await backToLoan(page);
        await earlyRepaymentButton(page).click();
        await expect(paymentAmount(page)).toHaveValue("20000");
        await expect(repaidSentence(page)).toContainText("au lieu de");
    });

    test("before any entry, invites to enter one, and says when the loan ends", async ({ page }) => {
        await page.clock.setFixedTime(new Date("2026-12-15T12:00:00"));
        await page.goto("./");
        await fillMockup(page);
        await earlyRepaymentButton(page).click();

        await expect(
            results(page).getByText("Saisissez une hausse ou ajoutez un versement pour voir la nouvelle date de fin et l’argent économisé.")
        ).toBeVisible();
        await expect(results(page).getByRole("heading", { level: 3 })).toHaveCount(0);
        await expect(results(page).getByRole("status")).toHaveText(/^Aucun remboursement anticipé compté\. Fin du prêt : \S+ \d{4}\.$/);
        await expect(costsZone(page).getByRole("table")).toHaveCount(0);
    });

    test("the table stays open with its view and the entries stay, when the screen changes", async ({ page }) => {
        await detailButton(page).click();
        await tableButton(page).click();
        await page.getByRole("radio", { name: "mois par mois" }).check();
        await backToLoan(page);
        await earlyRepaymentButton(page).click();
        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(page.getByRole("radio", { name: "mois par mois" })).toBeChecked();
        await increaseField(page).fill("100");

        await backToLoan(page);
        await earlyRepaymentButton(page).click();

        await expect(increaseField(page)).toHaveValue("100");
        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(page.getByRole("radio", { name: "mois par mois" })).toBeChecked();
    });
});

const bottomZone = (page: Page) => page.locator("#loan-capacity > div").last();
const GREEN_LINE = "2px solid rgb(15, 90, 82)";

test.describe("layout of the detail", () => {
    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, the header, the costs, the simulation and the chart follow one another, each under a green line`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await earlyRepaymentButton(page).click();

            const zones = [detailHeader(page), costsZone(page), simulationZone(page), bottomZone(page)];
            const [head, costs, simulation, bottom] = await Promise.all(zones.map(box));
            expect([head, costs, simulation, bottom].map(({ x, width: zoneWidth }) => [x, zoneWidth])).toEqual(Array(4).fill([0, width]));
            expect(costs.y).toBeCloseTo(head.y + head.height, 0);
            expect(simulation.y).toBeCloseTo(costs.y + costs.height, 0);
            expect(bottom.y).toBeCloseTo(simulation.y + simulation.height, 0);
            await expect(detailHeader(page)).toHaveCSS("border-bottom-width", "0px");
            for (const zone of zones.slice(1)) {
                // oxlint-disable-next-line no-await-in-loop -- one zone after the other
                await expect(zone).toHaveCSS("border-top", GREEN_LINE);
            }
            await expect(results(page)).toHaveCSS(width === 1280 ? "border-left" : "border-top", GREEN_LINE);
            expect((await box(page.getByRole("link", { name: "Modifier ce prêt" }))).height).toBeGreaterThanOrEqual(44);
        });
    }

    for (const [width, place] of [
        [320, "one under the other"],
        [768, "side by side"],
        [1280, "side by side"],
    ] as const) {
        test(`at ${width} px, the two tables of the costs are ${place}`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await openDetail(page);

            const [repaid, cost] = await Promise.all(
                (["Ce que vous remboursez", "Ce que le prêt coûte"] as const).map((name) =>
                    box(costsZone(page).getByRole("heading", { level: 3, name, exact: true }))
                )
            );
            if (width === 320) {
                expect(cost.x).toBeCloseTo(repaid.x, 0);
                expect(cost.y).toBeGreaterThan(repaid.y);
            } else {
                expect(cost.y).toBeCloseTo(repaid.y, 0);
                expect(cost.x).toBeGreaterThan(repaid.x);
            }
        });
    }

    const expectWhole = async (page: Page) => {
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        expect(await clippedElements(detailHeader(page))).toEqual([]);
        expect(await clippedElements(costsZone(page))).toEqual([]);
        expect(await clippedElements(simulationZone(page))).toEqual([]);
    };

    for (const width of [320, 768, 1280]) {
        for (const [name, open] of [
            ["the detail", (page: Page) => detailButton(page).click()],
            ["the simulation without entry", (page: Page) => earlyRepaymentButton(page).click()],
            [
                "the simulation with a result",
                async (page: Page) => {
                    await earlyRepaymentButton(page).click();
                    await increaseField(page).fill("100");
                    await addPayment(page, "20000", "60");
                },
            ],
        ] as const) {
            test(`${name} at ${width} px: no axe defect, no horizontal scroll, no cut text`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await fillMockup(page);
                await open(page);
                await tableButton(page).click();
                await expectOpened(tableButton(page));

                expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
                await expectWhole(page);
            });

            test(`${name} at ${width} px, with a text of 200 %: no horizontal scroll, no cut text`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await fillMockup(page);
                await open(page);
                await doubleTextSize(page);

                await expectWhole(page);
            });
        }
    }
});
