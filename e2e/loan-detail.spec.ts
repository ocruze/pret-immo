import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    addFinancedGuarantee,
    backToLoan,
    box,
    chooseInsuranceRate,
    clippedElements,
    compareButton,
    detailButton,
    detailHeader,
    detailTitle,
    detailZones,
    doubleTextSize,
    earlyRepaymentButton,
    expectOpened,
    field,
    header,
    horizontalOverflow,
    openDetail,
    openSection,
    results,
    viewLink,
} from "./helpers";

const DETAIL_TAB_TITLE = "Votre prêt en détail – Prêt immo";
const EARLY_REPAYMENT_TAB_TITLE = "Simuler des remboursements anticipés – Prêt immo";

const costsLink = (page: Page) => viewLink(page, "Coûts du prêt");
const earlyRepaymentLink = (page: Page) => viewLink(page, "Remboursements anticipés");
const chartTitle = (page: Page) => page.getByRole("heading", { level: 2, name: "Votre prêt, année par année" });
const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const assumptionsButton = (page: Page) => page.getByRole("button", { name: "Comment c’est calculé" });
const repaymentTitle = (page: Page) => page.getByRole("heading", { name: /^Vous rembourserez/ });
const addButton = (page: Page) => page.getByRole("button", { name: "Ajouter un versement" });
const increaseField = (page: Page) => field(page, "Augmenter ma mensualité de");
const paymentAmount = (page: Page) => page.getByRole("region", { name: /^Versement 1/ }).getByRole("textbox", { name: "Montant", exact: true });
const paymentNumber = (page: Page) => page.getByRole("textbox", { name: "Avec la mensualité n°", exact: true });
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

// A line of a list: the term with its note, then its value. The amounts have no-break spaces.
const line = (...parts: string[]) => new RegExp(`^${parts.map((part) => part.replace(/[.()]/g, "\\$&").replace(/ /g, "\\s")).join("\\s*")}$`);
const rows = (page: Page) => results(page).locator("dl > div");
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
            await expect(repaymentTitle(page)).toHaveCount(0);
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
        [768, "the two buttons of the views side by side"],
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
            await expect(costsLink(page)).toHaveAttribute("aria-current", "page");
            await expect(earlyRepaymentLink(page)).not.toHaveAttribute("aria-current", /.+/);
            await expect(header(page).locator("[aria-current]")).toHaveAttribute("aria-current", "true");
        });

        test(`from ${path}: the address of the view opens it again after a reload`, async ({ page }) => {
            await page.goto(path);
            await openDetail(page);

            await page.reload();

            await expect(detailTitle(page)).toBeVisible();
            await expect(costsLink(page)).toHaveAttribute("aria-current", "page");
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

    test("the focus outline of a view goes over the link at its side", async ({ page }) => {
        await openDetail(page);
        await costsLink(page).focus();
        await page.keyboard.press("Tab");
        await page.keyboard.press("Shift+Tab");

        await expect(costsLink(page)).toBeFocused();
        await expect(costsLink(page)).toHaveCSS("z-index", "1");
        await expect(earlyRepaymentLink(page)).toHaveCSS("z-index", "auto");
    });

    test("a green line of 4 px marks the current view, and stays when the system forces its palette", async ({ page }) => {
        await openDetail(page);
        const textMiddle = (link: Locator) =>
            link.evaluate((element) => {
                const range = document.createRange();
                range.selectNodeContents(element);
                const { top, height } = range.getBoundingClientRect();
                return top + height / 2;
            });

        await expect(costsLink(page)).toHaveCSS("border-bottom", "4px solid rgb(15, 90, 82)");
        await expect(earlyRepaymentLink(page)).toHaveCSS("border-bottom-width", "0px");
        // The line takes the place of the padding: the two names stay on the same line, in links of the same height.
        expect(await textMiddle(costsLink(page))).toBeCloseTo(await textMiddle(earlyRepaymentLink(page)), 1);
        expect((await box(costsLink(page))).height).toBeCloseTo((await box(earlyRepaymentLink(page))).height, 1);

        await earlyRepaymentLink(page).click();
        await page.emulateMedia({ forcedColors: "active" });

        await expect(earlyRepaymentLink(page)).toHaveCSS("border-bottom-width", "4px");
        await expect(costsLink(page)).toHaveCSS("border-bottom-width", "0px");
    });
});

test.describe("view of the costs", () => {
    test("fees that reach the capital: the reason is under the missing rates, not under the chart", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await field(page, "Capital à emprunter").fill("1000");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");
        await openDetail(page);

        await expect(results(page).getByText(/^Les frais atteignent ou dépassent le capital à emprunter/)).toBeVisible();
        await expect(page.getByText(/^Les frais atteignent/)).toHaveCount(1);
        await expect(page.getByText("Sans les frais de dossier et de courtage.", { exact: true })).toBeVisible();
    });

    test("shows what is repaid, the fees, then the costs and rates, and the chart and the table", async ({ page }) => {
        await fillMockup(page);
        await openDetail(page);

        await expect(detailZones(page).getByRole("heading")).toHaveText([/^Vous rembourserez\s358\s900\s€$/, "Frais", "Coûts et taux"]);
        await expect(detailZones(page).locator("> div").locator("dl").last().locator("> div")).toHaveText([
            line("Frais de dossier et de courtage", "payés comptant", "1 000,00 €"),
            line("Frais de garantie", "payés avec le prêt", "2 000,00 €"),
            line("Montant net disponible", "capital emprunté, moins les frais payés avec le prêt", "223 151 €"),
        ]);
        await expect(rows(page)).toHaveText([
            line("Total remboursé", "crédit et assurance", "358 900 €"),
            line("Total payé", "crédit, assurance et frais", "359 900 €"),
            line("Coût total", "intérêts et assurance", "133 748 €"),
            line("Coût total avec les frais", "intérêts, assurance et frais", "136 748 €"),
            line("TAEG estimé", "4,31 %"),
            line("Taux effectif hors assurance", "intérêts et frais", "4,00 %"),
        ]);
        await expect(chartTitle(page)).toBeVisible();
        await expect(tableButton(page)).toBeVisible();
    });

    test("has no section “Frais” without fees", async ({ page }) => {
        await openDetail(page);

        await expect(detailZones(page).getByRole("heading")).toHaveText([/^Vous rembourserez/, "Coûts et taux"]);
    });

    test("the chart is not in an accordion, and only the table and the assumptions are accordions", async ({ page }) => {
        await openDetail(page);

        await expect(page.locator(".mantine-Accordion-item").filter({ has: chartTitle(page) })).toHaveCount(0);
        await expect(page.locator("#loan-capacity .mantine-Accordion-control")).toHaveText(["Tableau d’amortissement", "Comment c’est calculé"]);
        expect((await box(chartTitle(page))).y).toBeLessThan((await box(tableButton(page))).y);
    });

    test("ignores the payments, and an error of the early repayment leaves it whole", async ({ page }) => {
        await detailButton(page).click();
        await earlyRepaymentLink(page).click();
        await addPayment(page, "20000", "60");
        await costsLink(page).click();

        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
        await expect(chartTitle(page).locator("xpath=..").getByText("Versements en une fois")).toHaveCount(0);

        await earlyRepaymentLink(page).click();
        await paymentNumber(page).fill("320");
        await expect(results(page).getByRole("group", { name: "Résultat non calculé" })).toBeVisible();
        await expect(chartTitle(page)).toHaveCount(0);
        await expect(tableButton(page)).toHaveCount(0);

        await costsLink(page).click();

        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
        await expect(chartTitle(page)).toBeVisible();
        await expect(tableButton(page)).toBeVisible();
    });
});

test.describe("view of the early repayment, before any entry", () => {
    test("shows the loan without early repayment, as in the mockup", async ({ page }) => {
        await page.clock.setFixedTime(new Date("2026-12-15T12:00:00"));
        await page.goto("./");
        await fillMockup(page);
        await earlyRepaymentButton(page).click();

        await expect(results(page).getByText("Saisissez une hausse ou un versement pour voir la nouvelle date de fin et l’argent économisé.")).toBeVisible();
        await expect(results(page).getByText("Le graphique et le tableau montrent", { exact: false })).toHaveCount(0);
        await expect(block(page, "Sans remboursement anticipé").locator("dl > div")).toHaveText([
            line("Durée", "25 ans"),
            line("Fin du prêt", "novembre 2051"),
            line("Mensualité de crédit", "1 163,71 €"),
            line("Intérêts", "123 962 €"),
            line("Assurance", "9 786 €"),
        ]);
        await expect(results(page).getByRole("status")).toHaveText(/^Aucun remboursement anticipé compté\. Fin du prêt : \S+ \d{4}\.$/);
    });

    test("has no insurance line without insurance, and the block leaves with the first entry", async ({ page }) => {
        await earlyRepaymentButton(page).click();
        await expect(block(page, "Sans remboursement anticipé").locator("dt")).toHaveText(["Durée", "Fin du prêt", "Mensualité de crédit", "Intérêts"]);

        await increaseField(page).fill("100");

        await expect(results(page).getByRole("heading", { name: "Sans remboursement anticipé", exact: true })).toHaveCount(0);
    });
});

test.describe("change of view", () => {
    test("adds an entry to the history, keeps the focus on the chosen link and does not scroll", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 500 });
        await openDetail(page);
        await earlyRepaymentLink(page).evaluate((element) => element.focus({ preventScroll: true }));
        await page.evaluate(() => window.scrollTo(0, 100));
        const length = await page.evaluate(() => window.history.length);

        await page.keyboard.press("Enter");

        await expect(earlyRepaymentLink(page)).toHaveAttribute("aria-current", "page");
        await expect(earlyRepaymentLink(page)).toBeFocused();
        expect(await scrollY(page)).toBe(100);
        await expect(page).toHaveURL(/\/pret-immo\/\?ecran=remboursements$/);
        await expect(page).toHaveTitle(EARLY_REPAYMENT_TAB_TITLE);
        await expect(detailTitle(page)).toBeVisible();
        expect(await page.evaluate(() => window.history.length)).toBe(length + 1);

        await costsLink(page).click();

        await expect(costsLink(page)).toBeFocused();
        expect(await scrollY(page)).toBe(100);
        await expect(page).toHaveTitle(DETAIL_TAB_TITLE);
    });

    test("the links of the views are real links, and a click with Ctrl opens a new tab", async ({ page, context }) => {
        await openDetail(page);
        await expect(costsLink(page)).toHaveAttribute("href", "/pret-immo/?ecran=detail");
        await expect(earlyRepaymentLink(page)).toHaveAttribute("href", "/pret-immo/?ecran=remboursements");

        const newPage = context.waitForEvent("page");
        await earlyRepaymentLink(page).click({ modifiers: ["ControlOrMeta"] });

        await expect(await newPage).toHaveURL(/\?ecran=remboursements$/);
        await expect(page).toHaveURL(/\?ecran=detail$/);
    });

    test("the Back button goes back to the previous view, then to the screen of the objective", async ({ page }) => {
        await openDetail(page);
        await earlyRepaymentLink(page).click();

        await page.goBack();

        await expect(costsLink(page)).toHaveAttribute("aria-current", "page");
        await expect(page).toHaveURL(/\?ecran=detail$/);
        // The focus does not jump: it stays on the link that had it.
        await expect(earlyRepaymentLink(page)).toBeFocused();

        await page.goBack();
        await expect(page.getByRole("heading", { level: 1, name: "Combien pouvez-vous emprunter ?" })).toBeFocused();
        await page.goForward();
        await expect(detailTitle(page)).toBeFocused();
        await page.goForward();
        await expect(earlyRepaymentLink(page)).toHaveAttribute("aria-current", "page");
    });

    test("the Back button puts the focus on the title when the focused element leaves with its view", async ({ page }) => {
        await openDetail(page);
        await earlyRepaymentLink(page).click();
        await increaseField(page).focus();

        await page.goBack();

        await expect(costsLink(page)).toHaveAttribute("aria-current", "page");
        await expect(detailTitle(page)).toBeFocused();
    });

    test("the table stays open with its view and the entries stay, when the view or the screen changes", async ({ page }) => {
        await detailButton(page).click();
        await tableButton(page).click();
        await page.getByRole("radio", { name: "mois par mois" }).check();
        await earlyRepaymentLink(page).click();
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

test.describe("layout of the detail", () => {
    test("at 1280 px, the header is over the two zones, closed by a green line", async ({ page }) => {
        await openDetail(page);

        const [head, zones] = await Promise.all([box(detailHeader(page)), box(detailZones(page))]);
        expect([head.x, head.width]).toEqual([0, 1280]);
        expect(zones.y).toBeCloseTo(head.y + head.height, 0);
        await expect(detailHeader(page)).toHaveCSS("border-bottom", "2px solid rgb(15, 90, 82)");
        await expect(results(page)).toHaveCSS("border-left", "2px solid rgb(15, 90, 82)");
        expect((await box(page.getByRole("link", { name: "Modifier ce prêt" }))).height).toBeGreaterThanOrEqual(44);
    });

    for (const width of [320, 768]) {
        test(`at ${width} px, there is no line between the header and the first zone`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await openDetail(page);

            await expect(detailHeader(page)).toHaveCSS("border-bottom-width", "0px");
            await expect(detailZones(page).locator("> div").first()).toHaveCSS("border-top-width", "0px");
            await expect(results(page)).toHaveCSS("border-top", "2px solid rgb(15, 90, 82)");
        });
    }

    for (const width of [320, 768, 1280]) {
        for (const [view, open] of [
            ["costs", detailButton],
            ["early repayment", earlyRepaymentButton],
        ] as const) {
            test(`the view of the ${view} at ${width} px: no axe defect, no horizontal scroll, no cut text`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await fillMockup(page);
                await open(page).click();
                await tableButton(page).click();
                await expectOpened(tableButton(page));

                expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
                expect(await clippedElements(detailHeader(page))).toEqual([]);
                expect(await clippedElements(detailZones(page))).toEqual([]);
            });

            test(`the view of the ${view} at ${width} px, with a text of 200 %: no horizontal scroll, no cut text`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await fillMockup(page);
                await open(page).click();
                await doubleTextSize(page);

                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
                expect(await clippedElements(detailHeader(page))).toEqual([]);
                expect(await clippedElements(detailZones(page))).toEqual([]);
            });
        }
    }
});
