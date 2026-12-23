import { expect, test, type Locator, type Page } from "@playwright/test";

import { box, clippedElements, detailZones, doubleTextSize, field, fillFullExample, onLoan, openDetail, chooseInsuranceRate } from "./helpers";

const repaymentTitle = (page: Page) => detailZones(page).getByRole("heading", { level: 2, name: /^Vous rembourserez/ });
// The block of a chart: its title and what follows.
const repayment = (page: Page) => repaymentTitle(page).locator("xpath=..");
const bar = (page: Page) => repayment(page).locator("[aria-hidden='true']").first();
const segments = (page: Page) => bar(page).locator("> *");
const legendRows = (page: Page) => repayment(page).locator("dl > div");

// A line of a list: its parts, in order. The amounts have no-break spaces, and a term has no space before its amount in the text of the page.
const row = (...parts: string[]) => new RegExp(`^${parts.map((part) => part.replace(/[()]/g, "\\$&").replace(/ /g, "\\s")).join("\\s*")}$`);

const chooseInitialCapital = (page: Page) => onLoan(page, () => chooseInsuranceRate(page));

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await openDetail(page);
});

test.describe("what you will repay", () => {
    test("without insurance, the title gives the total and the list has two parts", async ({ page }) => {
        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
        await expect(legendRows(page)).toHaveCount(2);
        await expect(legendRows(page).nth(0)).toHaveText(row("Capital", "176 064 €"));
        await expect(legendRows(page).nth(1)).toHaveText(row("Intérêts", "96 936 €"));
        await expect(segments(page)).toHaveCount(2);
    });

    test("with an insurance of 0,30 %, the list has the capital, the interest and the insurance", async ({ page }) => {
        await chooseInitialCapital(page);

        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
        await expect(legendRows(page)).toHaveCount(3);
        await expect(legendRows(page).nth(0)).toHaveText(row("Capital", "167 941 €"));
        await expect(legendRows(page).nth(1)).toHaveText(row("Intérêts", "92 463 €"));
        await expect(legendRows(page).nth(2)).toHaveText(row("Assurance", "12 596 €"));
        await expect(segments(page)).toHaveCount(3);
    });

    test("the title of the chart is a level 2 heading, like the title of the costs", async ({ page }) => {
        await expect(detailZones(page).getByRole("heading", { level: 2 })).toHaveText(["Vous rembourserez 273 000 €", "Coûts et taux"]);
    });

    test("the bar is hidden from screen readers, and the list says everything", async ({ page }) => {
        await expect(bar(page)).toHaveAttribute("aria-hidden", "true");
        await expect(repayment(page).getByRole("term")).toHaveText(["Capital", "Intérêts"]);
        await expect(repayment(page).getByRole("definition")).toHaveText(["176 064 €", "96 936 €"]);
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
        const swatch = (row: Locator) => row.locator("dt").evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
        const colors = ["rgb(0, 137, 123)", "rgb(183, 121, 0)", "rgb(90, 106, 214)"];
        const parts = await Promise.all(colors.map((_, index) => background(segments(page).nth(index))));
        const swatches = await Promise.all(colors.map((_, index) => swatch(legendRows(page).nth(index))));
        expect(parts).toEqual(colors);
        expect(swatches).toEqual(colors);
    });

    test("at a rate of 0 %, the bar shows the capital alone and the list still says “Intérêts 0 €”", async ({ page }) => {
        await onLoan(page, () => field(page, "Taux d’intérêt").fill("0"));

        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
        await expect(segments(page)).toHaveCount(1);
        await expect(legendRows(page)).toHaveText([row("Capital", "273 000 €"), row("Intérêts", "0 €")]);
        expect((await box(segments(page).first())).width).toBeCloseTo((await box(bar(page))).width, 0);
    });

    test("an insurance rate of 0 % or a premium of 0 € gives no part and no line", async ({ page }) => {
        await onLoan(page, async () => {
            await chooseInsuranceRate(page);
            await field(page, "Taux d’assurance").fill("0");
        });

        await expect(legendRows(page)).toHaveCount(2);
        await expect(repayment(page).getByText("Assurance", { exact: true })).toHaveCount(0);
        await expect(segments(page)).toHaveCount(2);
    });
});

test.describe("the sentence about the fees", () => {
    test("comes under the chart, with the example of the full case", async ({ page }) => {
        await onLoan(page, () => fillFullExample(page));

        const sentence = detailZones(page).getByText(
            "Sans les frais de dossier et de courtage. Les frais de garantie, payés avec le prêt, sont dans le capital.",
            {
                exact: true,
            }
        );
        await expect(sentence).toBeVisible();
        const [sentenceBox, legendBox, titleBox] = await Promise.all([box(sentence), box(legendRows(page).last()), box(repaymentTitle(page))]);
        expect(sentenceBox.y).toBeGreaterThanOrEqual(legendBox.y + legendBox.height);
        expect(sentenceBox.y).toBeGreaterThan(titleBox.y);
        await expect(repayment(page).getByText(/^Sans les frais/)).toHaveCount(1);
    });

    test("there is no sentence without fees", async ({ page }) => {
        await expect(repayment(page).locator("p")).toHaveCount(0);
    });
});

test.describe("layout of the chart", () => {
    test("the title of the chart is 20 px", async ({ page }) => {
        const size = (target: Locator) => target.evaluate((element) => getComputedStyle(element).fontSize);
        expect(await size(repaymentTitle(page))).toBe("20px");
    });

    test("the bar is 28 px high", async ({ page }) => {
        expect((await box(bar(page))).height).toBe(28);
    });

    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, a text size of 200 % does not overflow the chart`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await doubleTextSize(page);
            await onLoan(page, async () => {
                await chooseInsuranceRate(page);
                await page.getByRole("slider", { name: "Durée du prêt" }).fill("22");
            });

            expect(await clippedElements(repayment(page))).toEqual([]);
        });
    }
});

test.describe("without a result", () => {
    test("the chart comes back with the result", async ({ page }) => {
        await onLoan(page, async () => {
            await field(page, "Taux d’intérêt").fill("");
            await field(page, "Taux d’intérêt").fill("3,8");
        });

        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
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
