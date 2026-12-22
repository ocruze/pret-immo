import { expect, test, type Locator, type Page } from "@playwright/test";

import { box, clippedElements, doubleTextSize, field, fillFullExample, results, chooseInsuranceRate } from "./helpers";

const repaymentTitle = (page: Page) => results(page).getByRole("heading", { level: 3, name: /^Vous rembourserez/ });
const durationTitle = (page: Page) => results(page).getByRole("heading", { level: 3, name: "Capacité selon la durée", exact: true });
// The block of a chart: its title and what follows.
const repayment = (page: Page) => repaymentTitle(page).locator("xpath=..");
const durations = (page: Page) => durationTitle(page).locator("xpath=..");
const bar = (page: Page) => repayment(page).locator("[aria-hidden='true']").first();
const segments = (page: Page) => bar(page).locator("> *");
const legendRows = (page: Page) => repayment(page).locator("dl > div");
const durationRows = (page: Page) => durations(page).locator("li");

// A line of a list: its parts, in order. The amounts have no-break spaces, and a term has no space before its amount in the text of the page.
const row = (...parts: string[]) => new RegExp(`^${parts.map((part) => part.replace(/[()]/g, "\\$&").replace(/ /g, "\\s")).join("\\s*")}$`);

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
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
        await chooseInsuranceRate(page);

        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
        await expect(legendRows(page)).toHaveCount(3);
        await expect(legendRows(page).nth(0)).toHaveText(row("Capital", "167 941 €"));
        await expect(legendRows(page).nth(1)).toHaveText(row("Intérêts", "92 463 €"));
        await expect(legendRows(page).nth(2)).toHaveText(row("Assurance", "12 596 €"));
        await expect(segments(page)).toHaveCount(3);
    });

    test("the title of the chart is a level 3 heading, under the level 2 title of the panel", async ({ page }) => {
        await expect(results(page).getByRole("heading", { level: 2 })).toHaveText("Votre capacité d’emprunt");
        await expect(results(page).getByRole("heading", { level: 3 })).toHaveText([
            "D’où vient ce montant",
            "Vous rembourserez 273 000 €",
            "Capacité selon la durée",
            /^Frais et coûts/,
        ]);
    });

    test("the bar is hidden from screen readers, and the list says everything", async ({ page }) => {
        await expect(bar(page)).toHaveAttribute("aria-hidden", "true");
        await expect(repayment(page).getByRole("term")).toHaveText(["Capital", "Intérêts"]);
        await expect(repayment(page).getByRole("definition")).toHaveText(["176 064 €", "96 936 €"]);
    });

    test("the parts are as wide as the amounts, 2 px apart", async ({ page }) => {
        await chooseInsuranceRate(page);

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
        await chooseInsuranceRate(page);

        const background = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);
        const swatch = (row: Locator) => row.locator("dt").evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
        const colors = ["rgb(0, 137, 123)", "rgb(183, 121, 0)", "rgb(90, 106, 214)"];
        const parts = await Promise.all(colors.map((_, index) => background(segments(page).nth(index))));
        const swatches = await Promise.all(colors.map((_, index) => swatch(legendRows(page).nth(index))));
        expect(parts).toEqual(colors);
        expect(swatches).toEqual(colors);
    });

    test("at a rate of 0 %, the bar shows the capital alone and the list still says “Intérêts 0 €”", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("0");

        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
        await expect(segments(page)).toHaveCount(1);
        await expect(legendRows(page)).toHaveText([row("Capital", "273 000 €"), row("Intérêts", "0 €")]);
        expect((await box(segments(page).first())).width).toBeCloseTo((await box(bar(page))).width, 0);
    });

    test("an insurance rate of 0 % or a premium of 0 € gives no part and no line", async ({ page }) => {
        await chooseInsuranceRate(page);
        await field(page, "Taux d’assurance").fill("0");

        await expect(legendRows(page)).toHaveCount(2);
        await expect(repayment(page).getByText("Assurance", { exact: true })).toHaveCount(0);
        await expect(segments(page)).toHaveCount(2);
    });
});

test.describe("the sentence about the fees", () => {
    test("comes under the chart, with the example of the full case", async ({ page }) => {
        await fillFullExample(page);

        const sentence = results(page).getByText("Sans les frais de dossier et de courtage. Les frais de garantie, payés avec le prêt, sont dans le capital.", {
            exact: true,
        });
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

test.describe("capacity by duration", () => {
    test("lists 15, 20 and 25 years for a duration of 25 years, with “(votre choix)” on 25 years only", async ({ page }) => {
        await expect(durationRows(page)).toHaveCount(3);
        await expect(durationRows(page).nth(0)).toHaveText(row("15 ans", "124 707 €"));
        await expect(durationRows(page).nth(1)).toHaveText(row("20 ans", "152 814 €"));
        await expect(durationRows(page).nth(2)).toHaveText(row("25 ans (votre choix)", "176 064 €"));
        await expect(durations(page).getByText("(votre choix)")).toHaveCount(1);
        await expect(durations(page).getByText("Même budget, même taux. Seule la durée change.", { exact: true })).toBeVisible();
    });

    test("adds the chosen duration of 22 years at its place", async ({ page }) => {
        await page.getByRole("slider", { name: "Durée du prêt" }).fill("22");

        await expect(durationRows(page)).toHaveText([
            row("15 ans", "124 707 €"),
            row("20 ans", "152 814 €"),
            row("22 ans (votre choix)", "162 646 €"),
            row("25 ans", "176 064 €"),
        ]);
    });

    test("only the chosen duration has a full bar and a bold text; the bars are as long as the capacities", async ({ page }) => {
        const bars = durationRows(page).locator("[aria-hidden='true']");
        await expect(bars).toHaveCount(3);
        const fill = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);
        expect(await fill(bars.nth(0))).toBe("rgb(255, 255, 255)");
        expect(await fill(bars.nth(1))).toBe("rgb(255, 255, 255)");
        expect(await fill(bars.nth(2))).toBe("rgb(0, 137, 123)");
        const weight = (target: Locator) => target.evaluate((element) => getComputedStyle(element).fontWeight);
        expect(await weight(durationRows(page).nth(0))).toBe("400");
        expect(await weight(durationRows(page).nth(2))).toBe("700");

        const [short, middle, long, list] = await Promise.all([box(bars.nth(0)), box(bars.nth(1)), box(bars.nth(2)), box(durations(page).locator("ul"))]);
        expect(long.width).toBeCloseTo(list.width, 0);
        expect(short.width / long.width).toBeCloseTo(124707.8 / 176064.5, 2);
        expect(middle.width / long.width).toBeCloseTo(152814.4 / 176064.5, 2);
    });

    test("the bars are as long as the capacities when the chosen duration is the shortest", async ({ page }) => {
        await page.getByRole("slider", { name: "Durée du prêt" }).fill("10");

        const bars = durationRows(page).locator("[aria-hidden='true']");
        const [chosen, longest] = await Promise.all([box(bars.nth(0)), box(bars.nth(3))]);
        expect(chosen.width / longest.width).toBeCloseTo(90756.7 / 176064.5, 2);
        expect(chosen.width).toBeLessThan(longest.width);
    });

    test("the bars are hidden from screen readers", async ({ page }) => {
        await expect(durations(page).getByRole("list")).toMatchAriaSnapshot(`
            - list:
              - listitem: 15 ans 124 707 €
              - listitem: 20 ans 152 814 €
              - listitem: 25 ans (votre choix) 176 064 €
        `);
    });
});

test.describe("layout of the charts", () => {
    const columns = async (page: Page) => {
        const [first, second] = await Promise.all([box(repayment(page)), box(durations(page))]);
        return { first, second };
    };

    test("one column at 320 px: the duration chart is under the repaid amount", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });

        const { first, second } = await columns(page);
        expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
        expect(second.x).toBeCloseTo(first.x, 0);
    });

    test("two columns of the same width at 768 px, side by side", async ({ page }) => {
        await page.setViewportSize({ width: 768, height: 800 });

        const { first, second } = await columns(page);
        expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
        expect(second.y).toBeCloseTo(first.y, 0);
        expect(second.width).toBeCloseTo(first.width, 0);
    });

    test("one column at 1280 px, where the panel is narrow", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });

        const { first, second } = await columns(page);
        expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
        expect(second.x).toBeCloseTo(first.x, 0);
    });

    test("one column from 992 px, two columns just under", async ({ page }) => {
        await page.setViewportSize({ width: 991, height: 800 });
        let { first, second } = await columns(page);
        expect(second.y).toBeCloseTo(first.y, 0);

        await page.setViewportSize({ width: 992, height: 800 });
        ({ first, second } = await columns(page));
        expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    });

    test("the titles of the charts are 20 px", async ({ page }) => {
        const size = (target: Locator) => target.evaluate((element) => getComputedStyle(element).fontSize);
        expect(await size(repaymentTitle(page))).toBe("20px");
        expect(await size(durationTitle(page))).toBe("20px");
    });

    test("the bar is 28 px high and the bars of the durations are 16 px high", async ({ page }) => {
        expect((await box(bar(page))).height).toBe(28);
        expect((await box(durationRows(page).first().locator("[aria-hidden='true']"))).height).toBe(16);
    });

    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, a text size of 200 % does not overflow the charts`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await doubleTextSize(page);
            await chooseInsuranceRate(page);
            await page.getByRole("slider", { name: "Durée du prêt" }).fill("22");

            expect(await Promise.all([clippedElements(repayment(page)), clippedElements(durations(page))])).toEqual([[], []]);
        });
    }
});

test.describe("without a result", () => {
    test("the charts come back with the result", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("");
        await field(page, "Taux d’intérêt").fill("3,8");

        await expect(repaymentTitle(page)).toHaveText("Vous rembourserez 273 000 €");
        await expect(durationTitle(page)).toBeVisible();
    });
});

test.describe("forced colors", () => {
    test("the parts and the bars keep their colors when the system forces its palette", async ({ page }) => {
        await page.emulateMedia({ forcedColors: "active" });

        const background = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);
        expect(await background(segments(page).nth(0))).toBe("rgb(0, 137, 123)");
        expect(await background(segments(page).nth(1))).toBe("rgb(183, 121, 0)");
        const bars = durationRows(page).locator("[aria-hidden='true']");
        expect(await background(bars.nth(2))).toBe("rgb(0, 137, 123)");
        expect(await bars.nth(0).evaluate((element) => getComputedStyle(element).borderTopColor)).toBe("rgb(0, 137, 123)");
    });
});
