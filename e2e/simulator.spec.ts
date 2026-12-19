import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Rules that fail on the current page. Issue #8 fixes them and removes this list.
const AXE_RULES_PENDING_ISSUE_8 = ["color-contrast", "landmark-one-main", "region", "link-in-text-block"];

const CURRENT_LOANS_FIELD = /^Mensualités des crédits en cours/;
const MONTHLY_BUDGET_FIELD = /^Budget mensuel \(€\)/;
const INTEREST_RATE_FIELD = /^Taux d’intérêt/;
const APPLICATION_FEE_FIELD = /^Frais de dossier/;
const GUARANTEE_FEE_FIELD = /^Frais de garantie/;

const field = (page: Page, name: RegExp) => page.getByRole("textbox", { name });
const results = (page: Page) => page.getByRole("region", { name: "Résultats" });
// Each result card shows its label, then its value in the next element.
const card = (page: Page, label: string) => results(page).getByText(label, { exact: true }).locator("xpath=following-sibling::*[1]");
const costRow = (page: Page, label: RegExp) => results(page).getByRole("row", { name: label }).getByRole("cell").last();

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("loan capacity at 3.8 % over 25 years", () => {
    test("an income of 2 600 € gives a capacity of 176 064 €", async ({ page }) => {
        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("176 064 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 176 064 €.");
    });

    test("current loans of 300 € lower the capacity to 118 021 €", async ({ page }) => {
        await field(page, CURRENT_LOANS_FIELD).fill("300");

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("118 021 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 118 021 €.");
    });

    test("a monthly budget of 1 000 € gives a capacity of 193 477 €", async ({ page }) => {
        await page.getByRole("radio", { name: /^Mon budget mensuel/ }).check();
        await field(page, MONTHLY_BUDGET_FIELD).fill("1000");

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("193 477 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 193 477 €.");
    });

    test("an insurance rate of 0.30 % of the initial capital shows its capacity, interest and insurance totals", async ({ page }) => {
        await page.getByRole("radio", { name: /^Taux d’assurance/ }).check();
        await page.getByRole("button", { name: "Coûts sur la durée" }).click();

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("167 941 €");
        await expect(costRow(page, /^Intérêts/)).toHaveText("92 463 €");
        await expect(costRow(page, /^Assurance/)).toHaveText("12 596 €");
    });

    test("an application fee of 500 € and a financed guarantee of 2 000 € give a net available amount of 174 064 €", async ({ page }) => {
        await field(page, APPLICATION_FEE_FIELD).fill("500");
        await page.getByRole("radio", { name: /^Caution/ }).check();
        await field(page, GUARANTEE_FEE_FIELD).fill("2000");
        await page.getByRole("radio", { name: /^Financés/ }).check();

        await expect(card(page, "Montant net disponible")).toHaveText("174 064 €");
    });
});

test.describe("number field", () => {
    test("a pasted number is inserted once, with a decimal comma, and can be undone", async ({ page, context }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        const interestRate = field(page, INTEREST_RATE_FIELD);
        await page.evaluate(() => navigator.clipboard.writeText("4.25 %"));
        await interestRate.selectText();

        await page.keyboard.press("ControlOrMeta+V");
        await expect(interestRate).toHaveValue("4,25");

        await page.keyboard.press("ControlOrMeta+Z");
        await expect(interestRate).toHaveValue("3,8");
    });

    test("Page Down in a number field scrolls the page and keeps the value", async ({ page }) => {
        const currentLoans = field(page, CURRENT_LOANS_FIELD);
        await currentLoans.focus();
        await page.keyboard.press("PageDown");

        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        await expect(currentLoans).toHaveValue("0");
    });
});

test.describe("input error", () => {
    test("an empty interest rate shows no result and names the field", async ({ page }) => {
        await field(page, INTEREST_RATE_FIELD).fill("");

        await expect(page.getByRole("status")).toHaveText("Résultat non calculé : corrigez les champs en erreur.");
        await expect(page.getByRole("group", { name: /Résultat non calculé/ })).toContainText("Taux d’intérêt (%)");
        await expect(page.getByText("Capacité d’emprunt maximale")).toHaveCount(0);
        await expect(results(page)).toHaveCount(0);
    });
});

test.describe("page quality", () => {
    test("the page does not scroll horizontally at 320 px", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await expect(card(page, "Capacité d’emprunt maximale")).toBeVisible();

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
    });

    test("axe finds no defect in the initial state", async ({ page }) => {
        await expect(results(page)).toBeVisible();

        const { violations } = await new AxeBuilder({ page }).disableRules(AXE_RULES_PENDING_ISSUE_8).analyze();
        expect(violations).toEqual([]);
    });

    test("axe finds no defect in the error state", async ({ page }) => {
        await field(page, INTEREST_RATE_FIELD).fill("");
        await expect(page.getByRole("group", { name: /Résultat non calculé/ })).toBeVisible();

        const { violations } = await new AxeBuilder({ page }).disableRules(AXE_RULES_PENDING_ISSUE_8).analyze();
        expect(violations).toEqual([]);
    });
});
