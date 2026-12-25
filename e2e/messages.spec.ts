import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    addButton,
    addPayment,
    amountField,
    box,
    detailTitle,
    earlyRepaymentButton,
    field,
    increaseField,
    openSection,
    payment,
    paymentButton,
    results,
    section,
} from "./helpers";

const ATTENTION = "rgb(122, 75, 0)";
const ERROR = "rgb(168, 32, 26)";

const HIGH_RATE = "Ce taux est très élevé. Vérifiez votre saisie.";
const REFUSABLE = "Votre contrat peut refuser ce versement : il ne dépasse pas 17 606 €, soit 10 % du capital emprunté.";
const NO_EFFECT = "Le prêt est déjà remboursé : cette hausse ne compte pas";

const startField = (page: Page) => field(page, "À partir de la mensualité n°");
// The amounts have no-break spaces: a space of the text matches any of them. The parts of a description can touch each other.
const inOrder = (...texts: string[]) => new RegExp(texts.map((text) => text.replace(/[.?*+()|[\]\\]/g, "\\$&").replace(/ /g, "\\s")).join("\\s*"));

// The message of a value to check: an icon that screen readers skip, then its text.
const warning = (target: Locator, text: string) =>
    target
        .locator("span")
        .filter({ has: target.page().locator("svg.tabler-icon-alert-circle") })
        .filter({ hasText: inOrder(text) })
        .last();

const expectWarningStyle = async (message: Locator) => {
    await expect(message).toHaveCSS("color", ATTENTION);
    await expect(message).toHaveCSS("font-size", "14px");
    await expect(message).toHaveCSS("font-weight", "600");
    await expect(message).toHaveCSS("column-gap", "6px");
    const icon = message.locator("svg.tabler-icon-alert-circle");
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    const size = await box(icon);
    expect([size.width, size.height]).toEqual([20, 20]);
};

// The message is under its field, and over the help.
const expectBetween = async (message: Locator, input: Locator, help: Locator) => {
    const [over, shown, under] = [await box(input), await box(message), await box(help)];
    expect(shown.y).toBeGreaterThanOrEqual(over.y + over.height);
    expect(under.y + under.height).toBeGreaterThan(shown.y + shown.height);
};

const openSimulation = async (page: Page) => {
    await earlyRepaymentButton(page).click();
    await expect(detailTitle(page)).toBeVisible();
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
});

test.describe("a value to check under its field", () => {
    test("a very high rate: the message is between the field and its help, and describes the field", async ({ page }) => {
        const rate = field(page, "Taux d’intérêt");
        await rate.fill("12");

        await expect(rate).toHaveAccessibleDescription(inOrder(HIGH_RATE, "Taux nominal, sans l’assurance."));
        const message = warning(page.locator("form"), HIGH_RATE);
        await expectWarningStyle(message);
        await expect(message).toHaveText(HIGH_RATE);
        const description = page.locator(".mantine-InputWrapper-description", { hasText: "Taux nominal" });
        await expectBetween(message, rate, description);
        await expect(rate).not.toHaveAttribute("aria-invalid", "true");
    });

    test("a field in error has no message of a value to check", async ({ page }) => {
        const rate = field(page, "Taux d’intérêt");
        await rate.fill("101");

        await expect(rate).toHaveAttribute("aria-invalid", "true");
        await expect(rate).toHaveAccessibleDescription(inOrder("Le taux d’intérêt ne peut pas dépasser 100 %", "% par an.", "Taux nominal, sans l’assurance."));
        await expect(page.getByText(HIGH_RATE)).toHaveCount(0);
    });

    test("a payment that the contract can refuse: the message is under its amount", async ({ page }) => {
        await openSimulation(page);
        await addPayment(page, "10000", "60");

        const amount = amountField(page, 1);
        await expect(amount).toHaveAccessibleDescription(inOrder(REFUSABLE, "Vérifiez si votre contrat fixe un montant minimum."));
        const message = warning(payment(page, 1), REFUSABLE);
        await expectWarningStyle(message);
        await expectBetween(message, amount, payment(page, 1).locator(".mantine-InputWrapper-description", { hasText: "montant minimum" }));
        await expect(message).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

        await amountField(page, 1).fill("20000");
        await expect(payment(page, 1).getByText("Votre contrat peut refuser", { exact: false })).toHaveCount(0);
    });

    test("an increase without effect: the message is under the number from which it applies", async ({ page }) => {
        await openSimulation(page);
        await addPayment(page, "60000", "60");
        await increaseField(page).fill("100");
        await startField(page).fill("250");

        await expect(startField(page)).toHaveAccessibleDescription(inOrder(NO_EFFECT, "De 1 à 299."));
        const message = warning(page.locator("#simulation"), NO_EFFECT);
        await expectWarningStyle(message);
        await expect(message).toHaveText(NO_EFFECT);
        await expectBetween(message, startField(page), page.locator(".mantine-InputWrapper-description", { hasText: "De 1 à 299." }));
    });

    test("a problem in the title of a payment has the same message", async ({ page }) => {
        await openSimulation(page);
        await addPayment(page, "10000", "60");
        await addButton(page).click();

        const message = warning(paymentButton(page, 1), "10 % du capital ou moins : à vérifier");
        await expectWarningStyle(message);
        // The message is in a button, which holds no block element of its own.
        await expect(message).toHaveJSProperty("tagName", "SPAN");
        await expect(message.locator("div, p")).toHaveCount(0);
    });
});

test.describe("errors", () => {
    test("an error in the title of a section is red and semi-bold", async ({ page }) => {
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("-1");

        const value = section(page, "Frais de dossier et de courtage").getByText("à corriger", { exact: true });
        await expect(value).toHaveCSS("color", ERROR);
        await expect(value).toHaveCSS("font-weight", "600");
    });

    test("an error in the title of a payment is red and semi-bold", async ({ page }) => {
        await openSimulation(page);
        await addPayment(page, "20000", "600");

        const summary = paymentButton(page, 1).getByText("à corriger", { exact: false });
        await expect(summary).toHaveCSS("color", ERROR);
        await expect(summary).toHaveCSS("font-weight", "600");
    });

    test("a link to a field to correct is semi-bold", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("");

        await expect(results(page).getByRole("link", { name: "Taux d’intérêt" })).toHaveCSS("font-weight", "600");
    });
});
