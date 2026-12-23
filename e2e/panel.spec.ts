import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    backToLoan,
    box,
    clippedElements,
    detailButton,
    detailTitle,
    detailZones,
    doubleTextSize,
    field,
    fillFullExample,
    horizontalOverflow,
    openDetail,
    earlyRepaymentButton,
    openSection,
    results,
    section,
    addFinancedGuarantee,
} from "./helpers";

const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const capacity = (page: Page) => results(page).getByText("Capacité d’emprunt maximale", { exact: true }).locator("xpath=following-sibling::*[1]");
// The box that sticks: the card is its only child.
const stickyBox = (page: Page) => capacity(page).locator("xpath=../..");
const assumptionsButton = (page: Page) => page.getByRole("button", { name: "Comment c’est calculé" });
// A line of a list of a zone: the term (with its note), then its value.
const lineIn = (page: Page, zone: Locator, term: RegExp) => zone.locator("dl > div").filter({ has: page.locator("dt", { hasText: term }) });
const line = (page: Page, term: RegExp) => lineIn(page, results(page), term);
// On the detail, the fees are in the zone on the left.
const feeLine = (page: Page, term: RegExp) => lineIn(page, detailZones(page).locator("> div").first(), term);
// The line of the insurance in the list of origin has a note. The line of the chart “Vous rembourserez” has none.
const insuranceLine = /^Assurance .+/;
const amount = (page: Page, term: RegExp) => line(page, term).locator("dd");

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("capacity card", () => {
    test("shows the label, the amount, a dimension line, then the duration, in this order", async ({ page }) => {
        const card = capacity(page).locator("xpath=..");

        await expect(card.locator("> *")).toHaveCount(4);
        await expect(card.locator("> *").nth(0)).toHaveText("Capacité d’emprunt maximale");
        await expect(card.locator("> *").nth(1)).toHaveText("176 064 €");
        await expect(card.locator("> svg")).toHaveCount(1);
        await expect(card.locator("> *").nth(3)).toHaveText("Sans assurance, sur 25 ans");
    });

    test("says that the insurance is included, over the chosen duration", async ({ page }) => {
        await fillFullExample(page);

        await expect(capacity(page)).toHaveText("104 363 €");
        await expect(results(page).getByText("Assurance comprise, sur 22 ans", { exact: true })).toBeVisible();
    });

    test("says “sur 1 an” for a duration of one year", async ({ page }) => {
        await page.getByRole("slider", { name: "Durée du prêt" }).fill("1");

        await expect(results(page).getByText("Sans assurance, sur 1 an", { exact: true })).toBeVisible();
    });

    for (const [name, prepare] of Object.entries({
        "a premium of 0 €": async (current: Page) => {
            await openSection(current, "Assurance emprunteur");
            await field(current, "Prime d’assurance").fill("0");
        },
        "a rate of 0 %": async (current: Page) => {
            await openSection(current, "Assurance emprunteur");
            await current.getByRole("radio", { name: "le taux annuel" }).check();
            await field(current, "Taux d’assurance").fill("0");
        },
    })) {
        test(`${name} counts as an insurance that is not entered: card, list and rate`, async ({ page }) => {
            await prepare(page);

            await expect(capacity(page)).toHaveText("176 064 €");
            await expect(results(page).getByText("Sans assurance, sur 25 ans", { exact: true })).toBeVisible();
            await expect(amount(page, /^Assurance/)).toHaveText("0,00 €");
            await expect(line(page, /^Assurance/).locator("dt")).toContainText("non saisie");
            await expect(line(page, /^TAEG/).locator("dt")).toContainText("TAEG partiel");
            await expect(line(page, /^TAEG/).locator("dt")).toContainText("assurance et frais de dossier et de courtage non saisis");
            await expect(section(page, "Assurance emprunteur")).toHaveAccessibleName("Assurance emprunteur non saisie");
        });
    }
});

test.describe("where the amount comes from", () => {
    test("the title is a level 3 heading, and the list explains the full example", async ({ page }) => {
        await fillFullExample(page);

        await expect(results(page).getByRole("heading", { level: 3, name: "D’où vient ce montant" })).toBeVisible();
        const rows = results(page).locator("dl").first().locator("> div");
        await expect(rows).toHaveCount(5);
        const expected: [RegExp, string, string | null][] = [
            [/^Revenu mensuel/, "2 600,00 €", null],
            [/^Crédits en cours/, "300,00 €", null],
            [/^Budget mensuel/, "610,00 €", "35 % du revenu, moins les crédits en cours"],
            [/^Assurance/, "26,09 €", "0,3 % par an du capital initial"],
            [/^Mensualité de crédit/, "583,91 €", "264 mensualités, au taux de 3,8 %"],
        ];
        for (const [index, [term, value, note]] of expected.entries()) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(rows.nth(index).locator("dt")).toHaveText(term);
            // oxlint-disable-next-line no-await-in-loop -- idem
            await expect(rows.nth(index).locator("dd")).toHaveText(value);
            if (note !== null) {
                // oxlint-disable-next-line no-await-in-loop -- idem
                await expect(rows.nth(index).locator("dt")).toContainText(note);
            }
        }
        await expect(amount(page, /^TAEG estimé/)).toHaveText("4,62 %");
    });

    test("the current loans are absent without loans, and the budget is 35 % of the income", async ({ page }) => {
        await expect(line(page, /^Revenu mensuel/)).toBeVisible();
        await expect(line(page, /^Crédits en cours/)).toHaveCount(0);
        await expect(line(page, /^Budget mensuel/).locator("dt")).toContainText("35 % du revenu");
        await expect(amount(page, /^Budget mensuel/)).toHaveText("910,00 €");
    });

    test("the list starts at the budget, which is the user’s input, in the mode “mon budget”", async ({ page }) => {
        await page.getByRole("radio", { name: "mon budget" }).check();
        await field(page, "Budget mensuel").fill("1000");

        const first = results(page).locator("dl").first().locator("> div").first();
        await expect(first.locator("dt")).toHaveText(/^Budget mensuel\s+votre saisie$/);
        await expect(first.locator("dd")).toHaveText("1 000,00 €");
        await expect(line(page, /^Revenu mensuel/)).toHaveCount(0);
        await expect(line(page, /^Crédits en cours/)).toHaveCount(0);
        await expect(capacity(page)).toHaveText("193 477 €");
        await expect(line(page, /^TAEG/).locator("dt")).toHaveText(/^TAEG partiel\s+assurance et frais de dossier et de courtage non saisis$/);
        await expect(amount(page, /^TAEG/)).toHaveText("3,87 %");
    });

    test("without a guarantee, the TAEG is estimated when insurance and application fees are entered", async ({ page }) => {
        // The example of the issue #29: no guarantee, insurance of 30 € per month, 1 000 € of application fees.
        await openSection(page, "Assurance emprunteur");
        await field(page, "Prime d’assurance").fill("30");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");

        await expect(line(page, /^TAEG/).locator("dt")).toHaveText(/^TAEG estimé$/);
    });

    test("an insurance on the remaining capital gives the premium of the first month: 41,99 € for a budget of 910 €", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await page.getByRole("radio", { name: "le taux annuel" }).check();
        await page.getByRole("radio", { name: "capital restant dû" }).check();

        await expect(amount(page, insuranceLine)).toHaveText("41,99 €");
        await expect(line(page, insuranceLine).locator("dt")).toContainText("0,3 % par an du capital restant dû");
        await expect(line(page, insuranceLine).locator("dt")).toContainText("Prime du premier mois, elle baisse ensuite.");
    });

    test("a fixed premium is the user’s input", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await field(page, "Prime d’assurance").fill("40");

        await expect(amount(page, insuranceLine)).toHaveText("40,00 €");
        await expect(line(page, insuranceLine).locator("dt")).toContainText("prime fixe, votre saisie");
        await expect(capacity(page)).toHaveText("168 325 €");
    });
});

test.describe("fees and costs", () => {
    test("the answer screen gives the total cost, and has no list of tiles or old accordions", async ({ page }) => {
        await expect(amount(page, /^Coût total/)).toHaveText("96 936 €");
        await expect(page.getByRole("button", { name: /Frais et coûts|Frais & montant net|Coûts sur la durée/ })).toHaveCount(0);
        await expect(results(page).getByText("Budget mensuel (crédit + assurance)")).toHaveCount(0);
    });

    test("without fees, the list has no fee line, no total paid and no cost with fees", async ({ page }) => {
        await openDetail(page);

        await expect(amount(page, /^Total remboursé/)).toHaveText("273 000 €");
        await expect(amount(page, /^Coût total/)).toHaveText("96 936 €");
        await expect(amount(page, /^Taux effectif hors assurance/)).toBeVisible();
        for (const term of [/^Frais de dossier et de courtage/, /^Frais de garantie/, /^Montant net disponible/]) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(feeLine(page, term)).toHaveCount(0);
        }
        await expect(line(page, /^Total payé/)).toHaveCount(0);
        await expect(line(page, /^Coût total avec les frais/)).toHaveCount(0);
    });

    test("the full example gives the net amount, the totals, the costs and the rate without insurance", async ({ page }) => {
        await fillFullExample(page);

        await expect(amount(page, /^Coût total avec les frais/)).toHaveText("59 176 €");
        await openDetail(page);
        await expect(feeLine(page, /^Frais de dossier et de courtage/).locator("dd")).toHaveText("500,00 €");
        await expect(feeLine(page, /^Frais de dossier et de courtage/).locator("dt")).toContainText("payés comptant");
        await expect(feeLine(page, /^Frais de garantie/).locator("dd")).toHaveText("2 000,00 €");
        await expect(feeLine(page, /^Frais de garantie/).locator("dt")).toContainText("payés avec le prêt");
        await expect(feeLine(page, /^Montant net disponible/).locator("dd")).toHaveText("102 363 €");
        await expect(amount(page, /^Total remboursé/)).toHaveText("161 040 €");
        await expect(amount(page, /^Total payé/)).toHaveText("161 540 €");
        await expect(amount(page, /^Coût total(?! avec)/)).toHaveText("56 676 €");
        await expect(amount(page, /^Coût total avec les frais/)).toHaveText("59 176 €");
        await expect(amount(page, /^Taux effectif hors assurance/)).toHaveText("4,13 %");
    });

    test("a hidden guarantee paid with the loan, without guarantee, shows no net amount", async ({ page }) => {
        await addFinancedGuarantee(page, "2000");
        await page.getByRole("radio", { name: "aucune" }).check();
        await openDetail(page);

        await expect(feeLine(page, /^Montant net disponible/)).toHaveCount(0);
        await expect(feeLine(page, /^Frais de garantie/)).toHaveCount(0);
    });

    test("fees that reach the capacity give “—” for both rates, and a sentence that says why", async ({ page }) => {
        const reason = "Les frais atteignent ou dépassent la capacité d’emprunt : le TAEG et le taux effectif hors assurance ne sont pas calculables.";
        // 2 600 € of income, 900 € of loans, 25 years, 3.8 %, a guarantee of 2 000 € paid with the loan: a budget of 10,00 €.
        await field(page, "Crédits en cours").fill("900");
        await addFinancedGuarantee(page, "2000");

        await expect(amount(page, /^Budget mensuel/)).toHaveText("10,00 €");
        await expect(capacity(page)).toHaveText("1 934 €");
        await expect(page.getByRole("status")).toContainText("Les frais atteignent ou dépassent la capacité d’emprunt");
        await expect(amount(page, /^TAEG/)).toHaveText("—");
        await expect(results(page).getByText(reason, { exact: true })).toBeVisible();
        await openDetail(page);
        await expect(page.getByRole("heading", { level: 2, name: /^Vous rembourserez/ })).toBeVisible();
        await expect(feeLine(page, /^Montant net disponible/).locator("dd")).toHaveText("0 €");
        await expect(amount(page, /^TAEG/)).toHaveText("—");
        await expect(amount(page, /^Taux effectif hors assurance/)).toHaveText("—");
        await expect(detailZones(page).getByText(reason, { exact: true })).toBeVisible();
        await expect(detailZones(page).getByText(/^Sans les frais|payés avec le prêt, sont dans le capital/)).toHaveCount(0);
    });
});

test.describe("sticky card", () => {
    const longPage = async (page: Page) => {
        await fillFullExample(page);
    };

    test("the card sticks to the top of the screen while the panel scrolls, and the rest of the panel scrolls", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await longPage(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(stickyBox(page)).toHaveCSS("position", "sticky");
        const title = results(page).getByRole("heading", { level: 2, name: "Votre capacité d’emprunt" });
        const startTitle = (await box(title)).y;
        const startButton = (await box(detailButton(page))).y;

        await page.evaluate(() => window.scrollTo(0, 300));

        await expect.poll(async () => (await box(stickyBox(page))).y).toBeCloseTo(0, 0);
        expect((await box(title)).y).toBeLessThan(startTitle - 250);
        expect((await box(detailButton(page))).y).toBeCloseTo(startButton - 300, 0);
    });

    test("the card stays in the panel: it does not go over the zone below", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await longPage(page);

        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

        const bottomZone = await box(page.locator("#loan-capacity > div").last());
        const card = await box(stickyBox(page));
        expect(card.y + card.height).toBeLessThanOrEqual(bottomZone.y);
    });

    for (const [width, height, position] of [
        [992, 800, "sticky"],
        [991, 800, "static"],
        [768, 1024, "static"],
        [320, 700, "static"],
        [1280, 480, "sticky"],
        [1280, 479, "static"],
    ] as const) {
        test(`at ${width} × ${height} px, the card is ${position}`, async ({ page }) => {
            await page.setViewportSize({ width, height });

            await expect(stickyBox(page)).toHaveCSS("position", position);
        });
    }

    // The card is sticky: no element that takes the focus may be under it.
    const isFocusUnderCard = (page: Page) =>
        page.evaluate(() => {
            const active = document.activeElement;
            const card = document.querySelector("[data-surface=result]")?.parentElement;
            // Outside the page, the focus is on the document: no element has it.
            if (!active || active === document.body || active === document.documentElement || !card || getComputedStyle(card).position !== "sticky")
                return false;
            const a = active.getBoundingClientRect();
            const c = card.getBoundingClientRect();
            return a.bottom > c.top && a.top < c.bottom && a.right > c.left && a.left < c.right;
        });

    const compareButton = (page: Page) => results(page).getByRole("button", { name: "Comparer avec un autre apport ou une autre durée" });

    const focusWithoutScroll = (target: Locator) => target.evaluate((element) => element.focus({ preventScroll: true }));

    // Scrolls the page until the top of the target is at `top` pixels from the top of the screen.
    const scrollTargetTo = (target: Locator, top: number) =>
        target.evaluate((element, wanted) => window.scrollTo(0, window.scrollY + element.getBoundingClientRect().top - wanted), top);

    for (const textSize of ["normal", "200 %"]) {
        test.describe(`with a text size of ${textSize}`, () => {
            test.beforeEach(async ({ page }) => {
                await page.setViewportSize({ width: 1280, height: 800 });
                if (textSize === "200 %") await doubleTextSize(page);
                await longPage(page);
            });

            test("Tab never puts the focus under the card, even when the target is just under it", async ({ page }) => {
                await focusWithoutScroll(field(page, "Frais de dossier et de courtage"));
                // The three elements of the panel that take the focus, in their order.
                /* oxlint-disable no-await-in-loop -- the keys must go one after the other */
                for (const target of [detailButton(page), earlyRepaymentButton(page), compareButton(page)]) {
                    await scrollTargetTo(target, 20);
                    // The setup: the target is under the card before the key.
                    expect((await box(target)).y).toBeLessThan((await box(stickyBox(page))).height);

                    await page.keyboard.press("Tab");

                    await expect(target).toBeFocused();
                    expect(await isFocusUnderCard(page)).toBe(false);
                    await expect(target).toBeInViewport({ ratio: 1 });
                }
                /* oxlint-enable no-await-in-loop */
            });

            test("Shift+Tab never puts the focus under the card, even when the target is just under it", async ({ page }) => {
                // The first element after the panel.
                await focusWithoutScroll(assumptionsButton(page));
                // The last element of the panel.
                await scrollTargetTo(compareButton(page), 20);

                await page.keyboard.press("Shift+Tab");

                await expect(compareButton(page)).toBeFocused();
                expect(await isFocusUnderCard(page)).toBe(false);
                await expect(compareButton(page)).toBeInViewport({ ratio: 1 });
            });

            test("a whole round of the page with Tab, then back with Shift+Tab, never puts the focus under the card", async ({ page }) => {
                const visited: string[] = [];
                /* oxlint-disable no-await-in-loop -- the keys must go one after the other */
                for (let presses = 0; presses < 70; presses++) {
                    await page.keyboard.press("Tab");
                    expect(await isFocusUnderCard(page)).toBe(false);
                    visited.push(await page.evaluate(() => document.activeElement?.textContent?.slice(0, 20) ?? ""));
                }
                for (let presses = 0; presses < 70; presses++) {
                    await page.keyboard.press("Shift+Tab");
                    expect(await isFocusUnderCard(page)).toBe(false);
                }
                /* oxlint-enable no-await-in-loop */
                expect(visited.some((text) => text.startsWith("Voir ce prêt"))).toBe(true);
            });
        });
    }
});

test.describe("error", () => {
    test("the panel stays, with “Résultat non calculé”, the instruction and one link per field in screen order", async ({ page }) => {
        await field(page, "Revenu mensuel").fill("");
        await field(page, "Taux d’intérêt").fill("");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("-5");

        const alert = results(page).getByRole("group", { name: "Résultat non calculé" });
        await expect(alert.getByText("Corrigez ces champs pour voir votre capacité d’emprunt :")).toBeVisible();
        await expect(alert.getByRole("link")).toHaveText(["Revenu mensuel", "Taux d’intérêt", "Frais de dossier et de courtage"]);
        await expect(results(page).getByText("Capacité d’emprunt maximale")).toHaveCount(0);
        // No details: the title of the panel is the only one.
        await expect(results(page).getByRole("heading")).toHaveText(["Votre capacité d’emprunt"]);
        await expect(detailButton(page)).toHaveCount(0);
        await expect(tableButton(page)).toHaveCount(0);
        await expect(assumptionsButton(page)).toBeVisible();
    });

    test("a link puts the focus on its field and shows it", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 500 });
        await field(page, "Taux d’intérêt").fill("");
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await expect(field(page, "Taux d’intérêt")).not.toBeInViewport();

        await results(page).getByRole("link", { name: "Taux d’intérêt" }).click();

        await expect(field(page, "Taux d’intérêt")).toBeFocused();
        await expect(field(page, "Taux d’intérêt")).toBeInViewport({ ratio: 1 });
    });

    test("the Enter key follows a link", async ({ page }) => {
        await field(page, "Revenu mensuel").fill("");
        await results(page).getByRole("link", { name: "Revenu mensuel" }).focus();

        await page.keyboard.press("Enter");

        await expect(field(page, "Revenu mensuel")).toBeFocused();
    });

    test("a link opens the closed section of its field, then puts the focus on the field and shows it", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 500 });
        await openSection(page, "Assurance emprunteur");
        await page.getByRole("radio", { name: "le taux annuel" }).check();
        await field(page, "Taux d’assurance").fill("");
        await section(page, "Assurance emprunteur").click();
        await expect(section(page, "Assurance emprunteur")).toHaveAttribute("aria-expanded", "false");
        await expect(section(page, "Assurance emprunteur")).toHaveAccessibleName("Assurance emprunteur à corriger");

        await results(page).getByRole("link", { name: "Taux d’assurance" }).click();

        await expect(section(page, "Assurance emprunteur")).toHaveAttribute("aria-expanded", "true");
        await expect(field(page, "Taux d’assurance")).toBeFocused();
        await expect(field(page, "Taux d’assurance")).toBeInViewport({ ratio: 1 });
    });

    for (const [name, prepare, label] of [
        [
            "the guarantee fee",
            async (page: Page) => {
                await openSection(page, "Garantie");
                await page.getByRole("radio", { name: "caution" }).check();
                await field(page, "Frais de garantie").fill("-1");
                await section(page, "Garantie").click();
            },
            "Frais de garantie",
        ],
        [
            "the application fee",
            async (page: Page) => {
                await openSection(page, "Frais de dossier et de courtage");
                await field(page, "Frais de dossier et de courtage").fill("-1");
                await section(page, "Frais de dossier et de courtage").click();
            },
            "Frais de dossier et de courtage",
        ],
        [
            "the premium",
            async (page: Page) => {
                await openSection(page, "Assurance emprunteur");
                await field(page, "Prime d’assurance").fill("-1");
                await section(page, "Assurance emprunteur").click();
            },
            "Prime d’assurance",
        ],
    ] as const) {
        test(`the link of ${name} opens its closed section`, async ({ page }) => {
            await prepare(page);

            await results(page).getByRole("link", { name: label, exact: true }).click();

            await expect(field(page, label)).toBeFocused();
            await expect(field(page, label)).toBeInViewport();
        });
    }

    test("a link does not change the address, and keeps #hypotheses and the Back button", async ({ page }) => {
        await page.goto("about:blank");
        await page.goto("./#hypotheses");
        const historyLength = await page.evaluate(() => window.history.length);
        await field(page, "Taux d’intérêt").fill("");

        await results(page).getByRole("link", { name: "Taux d’intérêt" }).click();

        await expect(field(page, "Taux d’intérêt")).toBeFocused();
        await expect(page).toHaveURL(/#hypotheses$/);
        expect(await page.evaluate(() => window.history.length)).toBe(historyLength);
        await expect(results(page).getByRole("link", { name: "Taux d’intérêt" })).toHaveAttribute("href", "#interest-rate");
    });

    test("the screen readers get one message, and the alert is not announced twice", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("");

        await expect(page.getByRole("status")).toHaveCount(1);
        await expect(page.getByRole("status")).toHaveText("Résultat non calculé. Champs à corriger : Taux d’intérêt.");
        await expect(page.getByRole("alert")).toHaveCount(0);
        await expect(page.locator("[role=status], [role=alert], [aria-live]")).toHaveCount(1);
    });
});

test.describe("no capacity", () => {
    test("keeps the message, and hides the details, the costs and the way to the detail", async ({ page }) => {
        await field(page, "Crédits en cours").fill("1000");

        await expect(results(page).getByText("Aucune capacité d’emprunt calculable", { exact: true })).toBeVisible();
        await expect(
            results(page)
                .getByRole("group", { name: "Aucune capacité d’emprunt calculable" })
                .getByText("Vos crédits en cours (1 000,00 € par mois) atteignent ou dépassent 35 % de votre revenu (910,00 €).")
        ).toBeVisible();
        // No details: the title of the panel is the only one.
        await expect(results(page).getByRole("heading")).toHaveText(["Votre capacité d’emprunt"]);
        await expect(detailButton(page)).toHaveCount(0);
        await expect(tableButton(page)).toHaveCount(0);
        await expect(assumptionsButton(page)).toBeVisible();
        await expect(page.getByRole("status")).toContainText("Aucune capacité d’emprunt calculable.");
    });

    test("an insurance premium above the budget keeps its message", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await field(page, "Prime d’assurance").fill("950");

        await expect(
            results(page)
                .getByRole("group", { name: "Aucune capacité d’emprunt calculable" })
                .getByText("La prime d’assurance (950,00 € par mois) atteint ou dépasse le budget mensuel (910,00 €).")
        ).toBeVisible();
    });
});

test.describe("open sections are kept", () => {
    const openTableByMonth = async (page: Page) => {
        await openDetail(page);
        await tableButton(page).click();
        await page.getByRole("radio", { name: "mois par mois" }).check();
        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "true");
        await backToLoan(page);
    };

    const expectTableByMonth = async (page: Page) => {
        await openDetail(page);
        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(page.getByRole("radio", { name: "mois par mois" })).toBeChecked();
    };

    test("the table with its view and the sections of the form stay open when the result comes back after an error", async ({ page }) => {
        await openSection(page, "Frais de dossier et de courtage");
        await openTableByMonth(page);

        await field(page, "Taux d’intérêt").fill("");
        await expect(detailButton(page)).toHaveCount(0);
        await field(page, "Taux d’intérêt").fill("3,8");

        await expect(section(page, "Frais de dossier et de courtage")).toHaveAttribute("aria-expanded", "true");
        await expectTableByMonth(page);
    });

    test("they stay open when there is no capacity, too", async ({ page }) => {
        await openTableByMonth(page);

        await field(page, "Crédits en cours").fill("1000");
        await expect(detailButton(page)).toHaveCount(0);
        await field(page, "Crédits en cours").fill("0");

        await expectTableByMonth(page);
    });
});

test.describe("style of the mockup", () => {
    test("the titles “Pour affiner” and “Votre capacité d’emprunt” are 20 px at 1280 px", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });

        await expect(page.getByRole("heading", { level: 2, name: "Pour affiner" })).toHaveCSS("font-size", "20px");
        await expect(results(page).getByRole("heading", { level: 2, name: "Votre capacité d’emprunt" })).toHaveCSS("font-size", "20px");
    });

    test("the links “En savoir plus” are semi-bold", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await openSection(page, "Garantie");

        await expect(page.getByRole("link", { name: /^En savoir plus sur l’assurance/ })).toHaveCSS("font-weight", "600");
        await expect(page.getByRole("link", { name: /^En savoir plus sur les garanties/ })).toHaveCSS("font-weight", "600");
    });

    test("the side margins of the three zones are 16 px at 320 px", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 700 });

        const form = page.getByRole("heading", { level: 1 }).locator("xpath=..");
        const bottom = page.locator("#loan-capacity > div").last();
        for (const zone of [form, results(page), bottom]) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(zone).toHaveCSS("padding-left", "16px");
            // oxlint-disable-next-line no-await-in-loop -- idem
            await expect(zone).toHaveCSS("padding-right", "16px");
        }
    });

    test("the title of the table stays in its button at 320 px, with a text size of 200 %", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await openDetail(page);
        await doubleTextSize(page);

        const textLeft = await tableButton(page)
            .getByText("Tableau d’amortissement")
            .evaluate((element) => {
                const range = document.createRange();
                range.selectNodeContents(element);
                return range.getBoundingClientRect().left;
            });
        expect(textLeft).toBeGreaterThanOrEqual((await box(tableButton(page))).x);
    });

    test("the table and the assumptions are separated by lines, without a frame", async ({ page }) => {
        await openDetail(page);
        const item = tableButton(page).locator("xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' mantine-Accordion-item ')]");

        await expect(item).toHaveCSS("border-left-width", "0px");
        await expect(item).toHaveCSS("border-bottom-width", "1px");
        await expect(item).toHaveCSS("border-top-width", "1px");
    });
});

test.describe("accordions", () => {
    const HOVER_COLOR = "rgb(238, 244, 242)";
    const OPEN_COLOR = "rgb(221, 232, 229)";
    const OPEN_HOVER_COLOR = "rgb(207, 218, 215)";

    for (const width of [320, 1280]) {
        test(`at ${width} px, the hover background and the lines go 8 px beyond the text on each side`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            const title = await box(page.getByRole("heading", { level: 2, name: "Pour affiner" }));
            const expectHover = async (button: Locator) => {
                await button.hover();
                await expect(button).toHaveCSS("background-color", HOVER_COLOR);
                await expect(button).toHaveCSS("padding-left", "8px");
            };

            await expectHover(section(page, "Garantie"));
            const button = await box(section(page, "Garantie"));
            const item = await box(page.locator(".mantine-Accordion-item").filter({ has: section(page, "Garantie") }));
            expect(button.x).toBeCloseTo(title.x - 8, 0);
            expect(button.x + button.width).toBeCloseTo(title.x + title.width + 8, 0);
            expect([item.x, item.width]).toEqual([button.x, button.width]);
            await expectHover(assumptionsButton(page));
            await openDetail(page);
            await expectHover(tableButton(page));
        });

        test(`at ${width} px, the four states of an accordion have four distinct backgrounds`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            const button = section(page, "Garantie");

            // 1. Closed, no hover: transparent
            await page.mouse.move(10, 10);
            await expect(button).not.toHaveCSS("background-color", HOVER_COLOR);
            await expect(button).not.toHaveCSS("background-color", OPEN_COLOR);
            await expect(button).not.toHaveCSS("background-color", OPEN_HOVER_COLOR);

            // 2. Closed, hover: gray-0
            await button.hover();
            await expect(button).toHaveCSS("background-color", HOVER_COLOR);

            // 3. Open, no hover: gray-1
            await button.click();
            await page.mouse.move(10, 10);
            await expect(button).toHaveCSS("background-color", OPEN_COLOR);

            // 4. Open, hover: gray-3
            await button.hover();
            await expect(button).toHaveCSS("background-color", OPEN_HOVER_COLOR);
        });
    }

    test("the focus outline of every accordion stays on screen at 320 px, with a text size of 200 %", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await doubleTextSize(page);

        const expectOutlineOnScreen = async (button: Locator) => {
            const area = await box(button);
            // The outline is 3 px wide, 2 px away from the button.
            expect(area.x - 5).toBeGreaterThanOrEqual(0);
            expect(area.x + area.width + 5).toBeLessThanOrEqual(320);
        };

        await expectOutlineOnScreen(section(page, "Garantie"));
        await expectOutlineOnScreen(assumptionsButton(page));
        await openDetail(page);
        await expectOutlineOnScreen(tableButton(page));
    });

    test("the content of an open section stays aligned with the rest of the form", async ({ page }) => {
        await openSection(page, "Frais de dossier et de courtage");

        const [inside, outside] = await Promise.all([box(field(page, "Frais de dossier et de courtage")), box(field(page, "Revenu mensuel"))]);
        expect(inside.x).toBeCloseTo(outside.x, 0);
    });

    test("the chevrons are hidden from screen readers", async ({ page }) => {
        const chevrons = page.locator(".mantine-Accordion-chevron svg");
        const expectHidden = async (count: number) => {
            await expect(chevrons).toHaveCount(count);
            expect(await chevrons.evaluateAll((icons) => icons.map((icon) => icon.getAttribute("aria-hidden")))).toEqual(Array(count).fill("true"));
        };

        await expectHidden(4);
        await openDetail(page);
        await expectHidden(2);
    });
});

test.describe("page quality of the panel", () => {
    const states: Record<string, (page: Page) => Promise<void>> = {
        "the full example": async (page) => {
            await fillFullExample(page);
        },
        "the mode “mon budget”": async (page) => {
            await page.getByRole("radio", { name: "mon budget" }).check();
        },
        "fees above the capacity, on the screen of the answer": async (page) => {
            await field(page, "Crédits en cours").fill("900");
            await addFinancedGuarantee(page, "2000");
        },
        "fees above the capacity, in the detail": async (page) => {
            await field(page, "Crédits en cours").fill("900");
            await addFinancedGuarantee(page, "2000");
            await openDetail(page);
        },
        "two fields in error, with a closed section": async (page) => {
            await openSection(page, "Frais de dossier et de courtage");
            await field(page, "Frais de dossier et de courtage").fill("-1");
            await section(page, "Frais de dossier et de courtage").click();
            await field(page, "Taux d’intérêt").fill("");
        },
        "the table open": async (page) => {
            await openDetail(page);
            await tableButton(page).click();
        },
    };

    for (const [name, prepare] of Object.entries(states)) {
        test(`axe finds no defect in ${name}`, async ({ page }) => {
            await prepare(page);

            const { violations } = await new AxeBuilder({ page }).analyze();
            expect(violations).toEqual([]);
        });
    }

    for (const width of [320, 768, 1280]) {
        for (const [name, prepare] of Object.entries(states)) {
            test(`${name}: no horizontal scroll and no clipped text at ${width} px, with a text size of 200 %`, async ({ page }) => {
                await page.setViewportSize({ width, height: 800 });
                await doubleTextSize(page);
                await prepare(page);

                const isDetail = (await detailTitle(page).count()) > 0;
                expect(await clippedElements(isDetail ? detailZones(page) : results(page))).toEqual([]);
                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            });
        }
    }
});
