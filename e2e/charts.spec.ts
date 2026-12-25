import { expect, test, type Locator, type Page } from "@playwright/test";

import { box, chooseInsuranceRate, clippedElements, costsList, costsZone, doubleTextSize, earlyRepaymentButton, field, onLoan, openDetail } from "./helpers";

const repaidSentence = (page: Page) => costsZone(page).getByText(/^Vous rembourserez/);
// The bars are pictures: they are the only hidden elements of the costs.
const bars = (page: Page) => costsZone(page).locator("[aria-hidden='true']");
const bar = (page: Page) => bars(page).first();
const segments = (page: Page) => bar(page).locator("> *");
const legendRows = (page: Page) => costsList(page, "Ce que vous remboursez");

// A line of a list: its parts, in order. The amounts have no-break spaces, and a term has no space before its amount in the text of the page.
const row = (...parts: string[]) => new RegExp(`^${parts.map((part) => part.replace(/[()]/g, "\\$&").replace(/ /g, "\\s")).join("\\s*")}$`);

const chooseInitialCapital = (page: Page) => onLoan(page, () => chooseInsuranceRate(page));

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await openDetail(page);
});

test.describe("what you will repay", () => {
    test("without insurance, the sentence gives the total and the bar has two parts", async ({ page }) => {
        await expect(repaidSentence(page)).toHaveText("Vous rembourserez 273 000 €.");
        await expect(legendRows(page)).toHaveText([row("Capital", "176 064 €"), row("Intérêts", "96 936 €"), row("Total remboursé", "273 000 €")]);
        await expect(segments(page)).toHaveCount(2);
    });

    test("with an insurance of 0,30 %, the bar and the list have the capital, the interest and the insurance", async ({ page }) => {
        await chooseInitialCapital(page);

        await expect(repaidSentence(page)).toHaveText("Vous rembourserez 273 000 €.");
        await expect(legendRows(page)).toHaveText([
            row("Capital", "167 941 €"),
            row("Intérêts", "92 463 €"),
            row("Assurance", "12 596 €"),
            row("Total remboursé", "273 000 €"),
        ]);
        await expect(segments(page)).toHaveCount(3);
    });

    test("the bar is hidden from screen readers, and the list says everything", async ({ page }) => {
        await expect(bar(page)).toHaveAttribute("aria-hidden", "true");
        await expect(legendRows(page).getByRole("term")).toHaveText(["Capital", "Intérêts", "Total remboursé"]);
        await expect(legendRows(page).getByRole("definition")).toHaveText(["176 064 €", "96 936 €", "273 000 €"]);
    });

    test("the parts are as wide as the amounts, 2 px apart", async ({ page }) => {
        await chooseInitialCapital(page);

        const [first, second, third] = await Promise.all([box(segments(page).nth(0)), box(segments(page).nth(1)), box(segments(page).nth(2))]);
        const barBox = await box(bar(page));
        // The proportions come from the amounts before rounding: 167 941,xx, 92 463,xx and 12 596,xx.
        const free = barBox.width - 4;
        expect(first.width / free).toBeCloseTo(167941.4 / 273000, 2);
        expect(second.width / free).toBeCloseTo(92463.2 / 273000, 2);
        expect(third.width / free).toBeCloseTo(12596.2 / 273000, 2);
        expect(second.x - (first.x + first.width)).toBeCloseTo(2, 0);
        expect(third.x - (second.x + second.width)).toBeCloseTo(2, 0);
        expect(first.width + second.width + third.width + 4).toBeCloseTo(barBox.width, 0);
    });

    test("the parts use the colors of the charts, and each swatch of the list matches its part", async ({ page }) => {
        await chooseInitialCapital(page);

        const background = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);
        const swatch = (line: Locator) => line.locator("dt").evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
        const colors = ["rgb(0, 137, 123)", "rgb(183, 121, 0)", "rgb(90, 106, 214)"];
        const parts = await Promise.all(colors.map((_, index) => background(segments(page).nth(index))));
        const swatches = await Promise.all(colors.map((_, index) => swatch(legendRows(page).nth(index))));
        expect(parts).toEqual(colors);
        expect(swatches).toEqual(colors);
    });

    test("at a rate of 0 %, the bar shows the capital alone and the list still says “Intérêts 0 €”", async ({ page }) => {
        await onLoan(page, () => field(page, "Taux d’intérêt").fill("0"));

        await expect(repaidSentence(page)).toHaveText("Vous rembourserez 273 000 €.");
        await expect(segments(page)).toHaveCount(1);
        await expect(legendRows(page)).toHaveText([row("Capital", "273 000 €"), row("Intérêts", "0 €"), row("Total remboursé", "273 000 €")]);
        expect((await box(segments(page).first())).width).toBeCloseTo((await box(bar(page))).width, 0);
    });

    test("an insurance rate of 0 % or a premium of 0 € gives no part and no line", async ({ page }) => {
        await onLoan(page, async () => {
            await chooseInsuranceRate(page);
            await field(page, "Taux d’assurance").fill("0");
        });

        await expect(legendRows(page)).toHaveCount(3);
        await expect(costsZone(page).getByText("Assurance", { exact: true })).toHaveCount(0);
        await expect(segments(page)).toHaveCount(2);
    });
});

test.describe("layout of the costs", () => {
    test("the title of the costs is 20 px", async ({ page }) => {
        await expect(costsZone(page).getByRole("heading", { level: 2, name: "Coûts du prêt" })).toHaveCSS("font-size", "20px");
    });

    test("the bar is 28 px high, on all the width of the costs", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        const area = await box(bar(page));

        expect(area.height).toBe(28);
        expect([area.x, area.width]).toEqual([48, 1184]);
    });

    test("with a simulation, two bars at the same scale: the second is shorter", async ({ page }) => {
        await page.getByRole("link", { name: "Modifier ce prêt" }).click();
        await earlyRepaymentButton(page).click();
        await field(page, "Augmenter ma mensualité de").fill("100");

        await expect(bars(page)).toHaveCount(2);
        const [without, withIncrease] = await Promise.all([box(bars(page).nth(0)), box(bars(page).nth(1))]);
        // 273 000 € without the increase, and 15 040 € less with it.
        expect(withIncrease.width / without.width).toBeCloseTo((273000 - 15040) / 273000, 3);
        expect(withIncrease.x).toBe(without.x);
        expect(withIncrease.y).toBeGreaterThan(without.y + without.height);
    });

    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, a text size of 200 % does not overflow the costs`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await doubleTextSize(page);
            await onLoan(page, async () => {
                await chooseInsuranceRate(page);
                await page.getByRole("slider", { name: "Durée du prêt" }).fill("22");
            });

            expect(await clippedElements(costsZone(page))).toEqual([]);
        });
    }
});

test.describe("without a result", () => {
    test("the costs come back with the result", async ({ page }) => {
        await onLoan(page, async () => {
            await field(page, "Taux d’intérêt").fill("");
            await field(page, "Taux d’intérêt").fill("3,8");
        });

        await expect(repaidSentence(page)).toHaveText("Vous rembourserez 273 000 €.");
    });
});

test.describe("forced colors", () => {
    test("the parts keep their colors when the system forces its palette", async ({ page }) => {
        await page.emulateMedia({ forcedColors: "active" });

        const background = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);
        expect(await background(segments(page).nth(0))).toBe("rgb(0, 137, 123)");
        expect(await background(segments(page).nth(1))).toBe("rgb(183, 121, 0)");
    });
});
