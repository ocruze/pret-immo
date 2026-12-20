import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { box, chooseInsuranceRate, clippedElements, doubleTextSize, field, horizontalOverflow, openSection } from "./helpers";

const bottomZone = (page: Page) => page.locator("#loan-capacity > div").last();
const title = (page: Page) => page.getByRole("heading", { level: 2, name: "Votre prêt, année par année", exact: true });
// The block of the chart: its title and what follows.
const block = (page: Page) => title(page).locator("xpath=..");
const sentence = (page: Page) => block(page).locator("p").first();
const legendRows = (page: Page) => block(page).locator("dl > div");
// The two hidden lists: the columns, then the labels of the axis.
const columnList = (page: Page) => block(page).locator("[aria-hidden='true']").nth(0);
const axis = (page: Page) => block(page).locator("[aria-hidden='true']").nth(1);
const axisTitle = (page: Page) => block(page).getByText("Année du prêt", { exact: true });
const columns = (page: Page) => columnList(page).locator("> *");
const parts = (column: Locator) => column.locator("> *");
const note = (page: Page) =>
    block(page).getByText("Une année = 12 mensualités, à partir du début du prêt. Les montants de chaque année sont dans le tableau d’amortissement.", {
        exact: true,
    });
const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const assumptionsButton = (page: Page) => page.getByRole("button", { name: "Comment c’est calculé" });

// A line of the legend: the name, then the amounts. They are in two elements, with no space between them in the text of the page.
const row = (name: string, amounts: string) => new RegExp(`^${name}\\s*${amounts.replace(/ /g, "\\s")}$`);

const setDuration = (page: Page, years: number) => page.getByRole("slider", { name: "Durée du prêt" }).fill(String(years));
const chooseRemainingCapital = async (page: Page) => {
    await chooseInsuranceRate(page);
    await page.getByRole("radio", { name: "capital restant dû" }).check();
};

const CAPITAL = "rgb(0, 137, 123)";
const INTEREST = "rgb(183, 121, 0)";
const INSURANCE = "rgb(90, 106, 214)";

const background = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);
const axisLabels = async (page: Page) => (await axis(page).locator("> *").allTextContents()).filter((text) => text !== "");

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("place in the page", () => {
    test("is the first block of the bottom zone, before the table and the assumptions", async ({ page }) => {
        const [chart, table, assumptions, zone] = await Promise.all([
            box(block(page)),
            box(tableButton(page)),
            box(assumptionsButton(page)),
            box(bottomZone(page)),
        ]);

        expect(chart.y).toBeGreaterThanOrEqual(zone.y);
        expect(chart.y + chart.height).toBeLessThanOrEqual(table.y);
        expect(table.y).toBeLessThan(assumptions.y);
        await expect(bottomZone(page).locator("> *").first()).toContainText("Votre prêt, année par année");
    });

    test("has a title of level 2, like the table and the assumptions", async ({ page }) => {
        await expect(title(page)).toHaveCount(1);
        await expect(bottomZone(page).getByRole("heading", { level: 2 })).toHaveText([
            "Votre prêt, année par année",
            "Tableau d’amortissement",
            "Comment c’est calculé",
        ]);
    });

    test("is always visible, with the table and the assumptions closed", async ({ page }) => {
        await expect(title(page)).toBeVisible();
        await expect(sentence(page)).toBeVisible();
        await expect(legendRows(page).first()).toBeVisible();
        await expect(columns(page).first()).toBeVisible();
        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "false");
        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "false");
    });

    test("the note comes under the axis, with its title", async ({ page }) => {
        const [noteBox, titleBox, axisBox] = await Promise.all([box(note(page)), box(axisTitle(page)), box(axis(page))]);

        await expect(note(page)).toBeVisible();
        expect(titleBox.y).toBeGreaterThanOrEqual(axisBox.y + axisBox.height);
        expect(noteBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height);
    });
});

test.describe("sentence and legend", () => {
    test("25 years without insurance: the 8th year, and two lines of amounts", async ({ page }) => {
        await expect(sentence(page)).toHaveText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
        await expect(legendRows(page)).toHaveText([
            row("Capital remboursé", "4 304 € la première année, 10 699 € la dernière"),
            row("Intérêts", "6 616 € la première année, 221 € la dernière"),
        ]);
    });

    test("22 years: the 5th year", async ({ page }) => {
        await setDuration(page, 22);

        await expect(sentence(page)).toHaveText("À partir de la 5e année, vous remboursez plus de capital que d’intérêts.");
    });

    test("15 years: from the first year", async ({ page }) => {
        await setDuration(page, 15);

        await expect(sentence(page)).toHaveText("Dès la première année, vous remboursez plus de capital que d’intérêts.");
        await expect(legendRows(page).first()).toHaveText(row("Capital remboursé", "6 290 € la première année, 10 699 € la dernière"));
    });

    test("1 year: the amounts alone, with the capital rounded down like the card", async ({ page }) => {
        await setDuration(page, 1);

        await expect(sentence(page)).toHaveText("Dès la première année, vous remboursez plus de capital que d’intérêts.");
        await expect(legendRows(page)).toHaveText([row("Capital remboursé", "10 698 €"), row("Intérêts", "221 €")]);
    });

    test("an insurance of 0,30 % of the initial capital: 504 € a year, the same for every year", async ({ page }) => {
        await chooseInsuranceRate(page);

        await expect(sentence(page)).toHaveText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
        await expect(legendRows(page)).toHaveText([
            row("Capital remboursé", "4 105 € la première année, 10 205 € la dernière"),
            row("Intérêts", "6 311 € la première année, 211 € la dernière"),
            row("Assurance", "504 € par an"),
        ]);
    });

    test("an insurance on the remaining capital: 498 € then 17 €", async ({ page }) => {
        await chooseRemainingCapital(page);

        await expect(legendRows(page).nth(2)).toHaveText(row("Assurance", "498 € la première année, 17 € la dernière"));
    });

    test("a rate of 0 %: no interest, “0 €” without “par an”", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("0");

        await expect(sentence(page)).toHaveText("Au taux de 0 %, vous ne payez pas d’intérêts.");
        await expect(legendRows(page)).toHaveText([row("Capital remboursé", "10 920 € par an"), row("Intérêts", "0 €")]);
    });

    test("a rate of 0 % with an insurance: the sentence is the same, and the insurance stays", async ({ page }) => {
        await chooseInsuranceRate(page);
        await field(page, "Taux d’intérêt").fill("0");

        await expect(sentence(page)).toHaveText("Au taux de 0 %, vous ne payez pas d’intérêts.");
        await expect(legendRows(page)).toHaveText([row("Capital remboursé", "10 158 € par an"), row("Intérêts", "0 €"), row("Assurance", "762 € par an")]);
    });

    test("an insurance rate of 0 % gives no line of insurance", async ({ page }) => {
        await chooseInsuranceRate(page);
        await field(page, "Taux d’assurance").fill("0");

        await expect(legendRows(page)).toHaveCount(2);
        await expect(block(page).getByText("Assurance", { exact: true })).toHaveCount(0);
    });

    test("an amount is never cut: each piece stays on one line", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await chooseRemainingCapital(page);

        const pieces = legendRows(page).locator("dd > span");
        await expect(pieces).toHaveCount(6);
        for (const piece of await pieces.all()) {
            // oxlint-disable-next-line no-await-in-loop -- one piece after the other
            const { height } = await box(piece);
            // One line of text is under 30 px high.
            expect(height).toBeLessThan(30);
        }
    });
});

test.describe("columns", () => {
    test("one column for each year: 25, then 22, then 1", async ({ page }) => {
        await expect(columns(page)).toHaveCount(25);
        await setDuration(page, 22);
        await expect(columns(page)).toHaveCount(22);
        await setDuration(page, 1);
        await expect(columns(page)).toHaveCount(1);
    });

    test("the columns are as high as the total of the year: all the same with an insurance of 0,30 % of the initial capital", async ({ page }) => {
        await chooseInsuranceRate(page);

        const [list, first, last] = await Promise.all([box(columnList(page)), box(columns(page).first()), box(columns(page).last())]);
        expect(first.height).toBeCloseTo(list.height, 0);
        expect(last.height).toBeCloseTo(list.height, 0);
        expect(first.y + first.height).toBeCloseTo(list.y + list.height, 0);
        expect(last.y + last.height).toBeCloseTo(list.y + list.height, 0);
    });

    test("an insurance on the remaining capital lowers the columns a little: 10 432,86 € over 10 914,39 €", async ({ page }) => {
        await chooseRemainingCapital(page);

        const [list, first, last] = await Promise.all([box(columnList(page)), box(columns(page).first()), box(columns(page).last())]);
        expect(first.height).toBeCloseTo(list.height, 0);
        expect(last.height / first.height).toBeCloseTo(10432.86 / 10914.39, 2);
        // Every column stands on the same line.
        expect(last.y + last.height).toBeCloseTo(first.y + first.height, 0);
    });

    test("the parts go from the bottom: capital, interest, insurance, with the colors of the charts", async ({ page }) => {
        await chooseInsuranceRate(page);

        const column = columns(page).first();
        await expect(parts(column)).toHaveCount(3);
        const [capital, interest, insurance] = await Promise.all([box(parts(column).nth(0)), box(parts(column).nth(1)), box(parts(column).nth(2))]);
        expect(capital.y).toBeGreaterThan(interest.y);
        expect(interest.y).toBeGreaterThan(insurance.y);
        expect(await Promise.all([0, 1, 2].map((index) => background(parts(column).nth(index))))).toEqual([CAPITAL, INTEREST, INSURANCE]);
    });

    test("the parts are as high as the amounts, 2 px apart", async ({ page }) => {
        await chooseInsuranceRate(page);

        const column = await box(columns(page).first());
        const [capital, interest, insurance] = await Promise.all([0, 1, 2].map((index) => box(parts(columns(page).first()).nth(index))));
        const free = column.height - 4;
        // Year 1: 4 105,43 € of capital, 6 310,75 € of interest, 503,82 € of insurance.
        expect(capital.height / free).toBeCloseTo(4105.43 / 10920, 2);
        expect(interest.height / free).toBeCloseTo(6310.75 / 10920, 2);
        expect(insurance.height / free).toBeCloseTo(503.82 / 10920, 2);
        expect(capital.y - (interest.y + interest.height)).toBeCloseTo(2, 0);
        expect(interest.y - (insurance.y + insurance.height)).toBeCloseTo(2, 0);
        expect(capital.y + capital.height).toBeCloseTo(column.y + column.height, 0);
    });

    test("without insurance, a column has two parts", async ({ page }) => {
        for (const column of await columns(page).all()) {
            // oxlint-disable-next-line no-await-in-loop -- one column after the other
            await expect(parts(column)).toHaveCount(2);
        }
    });

    test("at a rate of 0 %, a column is one part of capital, and the legend still says “Intérêts 0 €”", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("0");

        for (const column of await columns(page).all()) {
            // oxlint-disable-next-line no-await-in-loop -- one column after the other
            await expect(parts(column)).toHaveCount(1);
        }
        expect(await background(parts(columns(page).first()).first())).toBe(CAPITAL);
        expect((await box(parts(columns(page).first()).first())).height).toBeCloseTo((await box(columnList(page))).height, 0);
    });

    test("a column is 96 px wide at most: a loan of 1 year", async ({ page }) => {
        await setDuration(page, 1);

        expect((await box(columns(page).first())).width).toBe(96);
        expect((await box(columns(page).first())).x).toBeCloseTo((await box(columnList(page))).x, 0);
    });

    test("the columns fill the width of the block when there are many", async ({ page }) => {
        const [list, first, last] = await Promise.all([box(columnList(page)), box(columns(page).first()), box(columns(page).last())]);

        expect(first.x).toBeCloseTo(list.x, 0);
        expect(last.x + last.width).toBeCloseTo(list.x + list.width, 0);
        expect(first.width).toBeLessThanOrEqual(96);
    });

    test("every column has the colors of the legend", async ({ page }) => {
        await chooseInsuranceRate(page);

        const swatch = (row: Locator) => row.evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
        expect(await Promise.all([0, 1, 2].map((index) => swatch(legendRows(page).nth(index))))).toEqual([CAPITAL, INTEREST, INSURANCE]);
    });
});

test.describe("axis", () => {
    test("shows the year 1, then the multiples of 5 up to the duration", async ({ page }) => {
        expect(await axisLabels(page)).toEqual(["1", "5", "10", "15", "20", "25"]);
        await setDuration(page, 22);
        await expect(columns(page)).toHaveCount(22);
        expect(await axisLabels(page)).toEqual(["1", "5", "10", "15", "20"]);
        await setDuration(page, 1);
        await expect(columns(page)).toHaveCount(1);
        expect(await axisLabels(page)).toEqual(["1"]);
    });

    test("each label is centered under its column", async ({ page }) => {
        const labels = axis(page).locator("> *");
        for (const index of [0, 4, 9, 24]) {
            // oxlint-disable-next-line no-await-in-loop -- one label after the other
            const [column, label] = await Promise.all([box(columns(page).nth(index)), box(labels.nth(index))]);
            expect(label.x).toBeCloseTo(column.x, 0);
            expect(label.width).toBeCloseTo(column.width, 0);
        }
    });

    test("is under the columns, with “Année du prêt” under it", async ({ page }) => {
        const [list, line, caption] = await Promise.all([box(columnList(page)), box(axis(page)), box(axisTitle(page))]);

        expect(line.y).toBeGreaterThanOrEqual(list.y + list.height);
        expect(caption.y).toBeGreaterThanOrEqual(line.y + line.height);
    });

    test("the columns, the axis and its title are hidden from screen readers; the sentence, the legend and the note are not", async ({ page }) => {
        await expect(columnList(page)).toHaveAttribute("aria-hidden", "true");
        await expect(axis(page)).toHaveAttribute("aria-hidden", "true");
        await expect(axisTitle(page)).toHaveAttribute("aria-hidden", "true");
        await expect(block(page).getByRole("term")).toHaveText(["Capital remboursé", "Intérêts"]);
        await expect(block(page).getByRole("definition")).toHaveText([
            "4 304 € la première année, 10 699 € la dernière",
            "6 616 € la première année, 221 € la dernière",
        ]);
        await expect(block(page).getByRole("paragraph")).toHaveText([
            "À partir de la 8e année, vous remboursez plus de capital que d’intérêts.",
            "Une année = 12 mensualités, à partir du début du prêt. Les montants de chaque année sont dans le tableau d’amortissement.",
        ]);
        await expect(block(page).getByText("Année du prêt")).toHaveCount(1);
    });

    test("has no tooltip: no title and no focusable element in the chart", async ({ page }) => {
        await expect(block(page).locator("[title], [tabindex], button, a")).toHaveCount(0);
    });
});

test.describe("sizes", () => {
    test("at 320 px, the columns are 200 px high and 2 px apart", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });

        expect((await box(columnList(page))).height).toBe(200);
        const [first, second] = await Promise.all([box(columns(page).nth(0)), box(columns(page).nth(1))]);
        expect(second.x - (first.x + first.width)).toBeCloseTo(2, 0);
    });

    for (const width of [768, 1280]) {
        test(`at ${width} px, the columns are 260 px high and 4 px apart`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });

            expect((await box(columnList(page))).height).toBe(260);
            const [first, second] = await Promise.all([box(columns(page).nth(0)), box(columns(page).nth(1))]);
            expect(second.x - (first.x + first.width)).toBeCloseTo(4, 0);
        });
    }

    test("the title is 20 px at 320 px and 24 px from 768 px", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await expect(title(page)).toHaveCSS("font-size", "20px");
        await page.setViewportSize({ width: 768, height: 800 });
        await expect(title(page)).toHaveCSS("font-size", "24px");
    });

    test("the sentence is 18 px and bold, the note and the axis are 14 px", async ({ page }) => {
        await expect(sentence(page)).toHaveCSS("font-size", "18px");
        await expect(sentence(page)).toHaveCSS("font-weight", "600");
        await expect(note(page)).toHaveCSS("font-size", "14px");
        await expect(axisTitle(page)).toHaveCSS("font-size", "14px");
        await expect(axis(page)).toHaveCSS("font-size", "14px");
    });

    test("the legend is one column at 320 px and one row from 768 px", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        const [first, second] = [await box(legendRows(page).nth(0)), await box(legendRows(page).nth(1))];
        expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);

        await page.setViewportSize({ width: 1280, height: 800 });
        const [left, right] = [await box(legendRows(page).nth(0)), await box(legendRows(page).nth(1))];
        expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
        expect(right.y).toBeCloseTo(left.y, 0);
    });

    test("keeps the margins of the bottom zone: the chart is under the line of 2 px, with the same sides as the table", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        const [chart, table] = await Promise.all([box(block(page)), box(tableButton(page))]);

        expect(chart.x).toBe(16);
        expect(chart.width).toBe(288);
        expect(table.x).toBeGreaterThanOrEqual(chart.x - 8);
    });
});

test.describe("without a result", () => {
    test("an error hides the chart, and the result brings it back", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("");
        await expect(title(page)).toHaveCount(0);
        await expect(columns(page)).toHaveCount(0);

        await field(page, "Taux d’intérêt").fill("3,8");
        await expect(title(page)).toBeVisible();
        await expect(columns(page)).toHaveCount(25);
        await expect(sentence(page)).toHaveText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
    });

    test("no capacity hides the chart", async ({ page }) => {
        await field(page, "Crédits en cours").fill("1000");

        await expect(page.getByRole("group", { name: /Aucune capacité d’emprunt calculable/ })).toBeVisible();
        await expect(title(page)).toHaveCount(0);
        await expect(note(page)).toHaveCount(0);
    });
});

test.describe("overflow and text size", () => {
    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, the page does not scroll sideways, even with every part`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await openSection(page, "Assurance emprunteur");
            await page.getByRole("radio", { name: "le taux annuel" }).check();
            await page.getByRole("radio", { name: "capital restant dû" }).check();

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            for (const part of [title(page), sentence(page), legendRows(page).first(), columnList(page), axis(page), note(page)]) {
                // oxlint-disable-next-line no-await-in-loop -- one part after the other
                const { x, width: partWidth } = await box(part);
                expect(x).toBeGreaterThanOrEqual(-1);
                expect(x + partWidth).toBeLessThanOrEqual(width + 1);
            }
        });

        test(`at ${width} px, a text size of 200 % does not overflow the page, and the text of the chart is not cut`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await doubleTextSize(page);
            await chooseRemainingCapital(page);

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            // The labels of the axis are wider than their column on purpose: the columns around them have no label. They stay on screen.
            for (const part of [
                title(page),
                sentence(page),
                legendRows(page).first(),
                legendRows(page).nth(1),
                legendRows(page).nth(2),
                axisTitle(page),
                note(page),
            ]) {
                // oxlint-disable-next-line no-await-in-loop -- one part after the other
                expect(await clippedElements(part)).toEqual([]);
            }
            for (const label of await axis(page).locator("> *").all()) {
                // oxlint-disable-next-line no-await-in-loop -- one label after the other
                const { x, width: labelWidth } = await box(label);
                expect(x + labelWidth).toBeLessThanOrEqual(width + 1);
            }
        });
    }

    test("at 320 px and 200 %, the labels of the axis stay on the screen and do not touch", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await doubleTextSize(page);

        const texts = axis(page).locator("> *").filter({ hasText: /\d/ });
        const ranges: { left: number; right: number }[] = [];
        for (const label of await texts.all()) {
            // oxlint-disable-next-line no-await-in-loop -- one label after the other
            const range = await label.evaluate((element) => {
                const area = document.createRange();
                area.selectNodeContents(element);
                const { left, right } = area.getBoundingClientRect();
                return { left, right };
            });
            ranges.push(range);
        }
        expect(ranges).toHaveLength(6);
        for (const [index, range] of ranges.entries()) {
            expect(range.left).toBeGreaterThanOrEqual(0);
            expect(range.right).toBeLessThanOrEqual(320);
            if (index > 0) expect(range.left).toBeGreaterThan(ranges[index - 1].right);
        }
    });
});

test.describe("accessibility", () => {
    test("axe finds no defect with the chart, with an insurance", async ({ page }) => {
        await chooseInsuranceRate(page);

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
    });

    test("axe finds no defect at 320 px with a text size of 200 %", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await doubleTextSize(page);

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
    });
});

test.describe("forced colors", () => {
    test("the parts and the swatches keep their colors when the system forces its palette", async ({ page }) => {
        await chooseInsuranceRate(page);
        await page.emulateMedia({ forcedColors: "active" });

        const column = columns(page).first();
        expect(await Promise.all([0, 1, 2].map((index) => background(parts(column).nth(index))))).toEqual([CAPITAL, INTEREST, INSURANCE]);
        const swatch = (row: Locator) => row.evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
        expect(await Promise.all([0, 1, 2].map((index) => swatch(legendRows(page).nth(index))))).toEqual([CAPITAL, INTEREST, INSURANCE]);
    });
});
