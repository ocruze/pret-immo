import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    box,
    chooseInsuranceRate,
    clippedElements,
    detailButton,
    doubleTextSize,
    expectChartStillOnEveryYear,
    field,
    fillYearExample,
    horizontalOverflow,
    onLoan,
    openDetail,
} from "./helpers";

const bottomZone = (page: Page) => page.locator("#loan-capacity > div").last();
const title = (page: Page) => page.getByRole("heading", { level: 2, name: "Votre prêt, année par année", exact: true });
// The block of the chart: its title and what follows.
const block = (page: Page) => title(page).locator("xpath=..");
// The texts of every year take their place in the block: only those of the chosen year, or of the loan, are visible.
const sentence = (page: Page) => block(page).locator("p:visible").first();
const legendRows = (page: Page) => block(page).locator("dl:visible > div");
// The two hidden lists: the columns, then the labels of the axis.
const columnList = (page: Page) => block(page).locator("[aria-hidden='true']").nth(0);
const axis = (page: Page) => block(page).locator("[aria-hidden='true']").nth(1);
const columns = (page: Page) => columnList(page).locator("> *");
const parts = (column: Locator) => column.locator("> *");
// The note under the axis starts with the title of the axis.
const NOTE =
    "Année du prêt. Une année = 12 mensualités, à partir du début du prêt. Survolez ou touchez une colonne pour voir ses montants. Les montants de chaque année sont dans le tableau d’amortissement.";
const note = (page: Page) => block(page).getByText(NOTE, { exact: true });
const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });

// A line of the legend: the name, then the amounts. They are in two elements, with no space between them in the text of the page.
const row = (name: string, amounts: string) => new RegExp(`^${name}\\s*${amounts.replace(/ /g, "\\s")}$`);

const setDuration = (page: Page, years: number) => onLoan(page, () => page.getByRole("slider", { name: "Durée du prêt" }).fill(String(years)));
const chooseInitialCapital = (page: Page) => onLoan(page, () => chooseInsuranceRate(page));
const chooseRemainingCapital = (page: Page) =>
    onLoan(page, async () => {
        await chooseInsuranceRate(page);
        await page.getByRole("radio", { name: "capital restant dû" }).check();
    });

const chooseExample = (page: Page) => onLoan(page, () => fillYearExample(page));
const USUAL_SENTENCE = "À partir de la 8e année, vous remboursez plus de capital que d’intérêts.";
// The pointer works with coordinates of the screen: the columns come into view before they are measured.
const showColumns = (page: Page) => columnList(page).scrollIntoViewIfNeeded();
const hoverYear = (page: Page, year: number) =>
    columns(page)
        .nth(year - 1)
        .hover();
// A sentence of the issue, whatever the spaces around the amounts.
const saying = (text: string) => new RegExp(`^${text.replace(/\./g, "\\.").replace(/ /g, "\\s")}$`);

const CAPITAL = "rgb(0, 137, 123)";
const INTEREST = "rgb(183, 121, 0)";
const INSURANCE = "rgb(90, 106, 214)";

const background = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);
const axisLabels = async (page: Page) => (await axis(page).locator("> *").allTextContents()).filter((text) => text !== "");

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await openDetail(page);
});

test.describe("place in the page", () => {
    test("has a title of level 2, like the table and the assumptions", async ({ page }) => {
        await expect(title(page)).toHaveCount(1);
        await expect(bottomZone(page).getByRole("heading", { level: 2 })).toHaveText([
            "Votre prêt, année par année",
            "Tableau d’amortissement",
            "Comment c’est calculé",
        ]);
    });

    test("one note comes under the axis, and it starts with the title of the axis", async ({ page }) => {
        const [noteBox, axisBox, list] = await Promise.all([box(note(page)), box(axis(page)), box(columnList(page))]);

        await expect(note(page)).toBeVisible();
        expect(axisBox.y).toBeGreaterThanOrEqual(list.y + list.height);
        expect(noteBox.y).toBeGreaterThanOrEqual(axisBox.y + axisBox.height);
        await expect(block(page).getByText("Année du prêt")).toHaveCount(1);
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

    test("an insurance of 0,30 % of the initial capital: 504 € a year, the same for every year", async ({ page }) => {
        await chooseInitialCapital(page);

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

test.describe("choice of a year with the mouse", () => {
    test("the 8th year of the example: what it repays, each amount, and the capital left", async ({ page }) => {
        await chooseExample(page);

        await hoverYear(page, 8);

        await expect(block(page).getByRole("paragraph")).toHaveText([saying("8e année : vous remboursez 14 500 €."), /^Année du prêt\./]);
        await expect(legendRows(page)).toHaveText([
            row("Capital remboursé", "7 178 €"),
            row("Intérêts", "6 786 €"),
            row("Assurance", "536 €"),
            row("Capital restant dû", "174 677 €"),
        ]);
    });

    test("the whole height reacts: above a low column, and on its label", async ({ page }) => {
        await chooseRemainingCapital(page);
        await showColumns(page);
        const [list, last, label] = await Promise.all([box(columnList(page)), box(columns(page).last()), box(axis(page).locator("> *").last())]);
        expect(last.y).toBeGreaterThan(list.y + 2);

        await page.mouse.move(last.x + last.width / 2, list.y + 1);
        await expect(sentence(page)).toHaveText(/^25e année/);
        await page.mouse.move(0, 0);
        await page.mouse.move(last.x + last.width / 2, label.y + label.height / 2);
        await expect(sentence(page)).toHaveText(/^25e année/);
    });

    test("the gap between two columns belongs to one of them", async ({ page }) => {
        await showColumns(page);
        const [seventh, eighth] = await Promise.all([box(columns(page).nth(6)), box(columns(page).nth(7))]);

        await page.mouse.move((seventh.x + seventh.width + eighth.x) / 2, seventh.y + seventh.height / 2);

        await expect(sentence(page)).toHaveText(/^8e année/);
    });

    test("the room right of the last column chooses nothing: a loan of 1 year", async ({ page }) => {
        await setDuration(page, 1);
        const usual = await sentence(page).textContent();
        await showColumns(page);
        const [list, column] = await Promise.all([box(columnList(page)), box(columns(page).first())]);
        await hoverYear(page, 1);
        await expect(sentence(page)).toHaveText(/^1re année/);

        await page.mouse.move(column.x + column.width + 10, list.y + list.height / 2);

        await expect(sentence(page)).toHaveText(usual ?? "");
    });

    test("leaving the chart brings the sentence and the legend of the loan back", async ({ page }) => {
        await hoverYear(page, 8);
        await expect(sentence(page)).toHaveText(/^8e année/);

        await title(page).hover();

        await expect(block(page).getByRole("paragraph")).toHaveText([USUAL_SENTENCE, /^Année du prêt\./]);
        await expect(legendRows(page)).toHaveText([
            row("Capital remboursé", "4 304 € la première année, 10 699 € la dernière"),
            row("Intérêts", "6 616 € la première année, 221 € la dernière"),
        ]);
    });
});

test.describe("choice of a year with a finger", () => {
    test.use({ hasTouch: true });

    // A tap in the middle of the height of the columns, above the column of the year.
    const tapYear = async (page: Page, year: number) => {
        await showColumns(page);
        const [list, column] = await Promise.all([box(columnList(page)), box(columns(page).nth(year - 1))]);
        await page.touchscreen.tap(column.x + column.width / 2, list.y + list.height / 2);
    };

    test("a tap chooses a year, which stays chosen", async ({ page }) => {
        await tapYear(page, 8);

        await expect(sentence(page)).toHaveText(saying("8e année : vous remboursez 10 920 €."));
        await expect(legendRows(page)).toHaveText([row("Capital remboursé", "5 613 €"), row("Intérêts", "5 307 €"), row("Capital restant dû", "136 594 €")]);
    });

    test("a second tap on the chosen year brings the texts of the loan back", async ({ page }) => {
        await tapYear(page, 8);
        await expect(sentence(page)).toHaveText(/^8e année/);

        await tapYear(page, 8);

        await expect(sentence(page)).toHaveText(USUAL_SENTENCE);
        await expect(legendRows(page)).toHaveCount(2);
    });

    test("a tap on another year chooses it", async ({ page }) => {
        await tapYear(page, 8);
        await tapYear(page, 20);

        await expect(sentence(page)).toHaveText(/^20e année/);
    });

    test("a tap outside the chart removes the year", async ({ page }) => {
        await tapYear(page, 8);
        await expect(sentence(page)).toHaveText(/^8e année/);

        await title(page).tap();

        await expect(sentence(page)).toHaveText(USUAL_SENTENCE);
    });

    test("a tap on the room right of the last column removes the year: a loan of 1 year", async ({ page }) => {
        await setDuration(page, 1);
        const usual = await sentence(page).textContent();
        await tapYear(page, 1);
        await expect(sentence(page)).toHaveText(/^1re année/);
        const [list, column] = await Promise.all([box(columnList(page)), box(columns(page).first())]);

        await page.touchscreen.tap(column.x + column.width + 10, list.y + list.height / 2);

        await expect(sentence(page)).toHaveText(usual ?? "");
    });

    // A finger that starts on the columns and moves up. The mouse of Playwright cannot do it: the browser itself makes the gesture.
    const scrollFromColumns = async (page: Page) => {
        await showColumns(page);
        const [list, column] = await Promise.all([box(columnList(page)), box(columns(page).nth(7))]);
        const session = await page.context().newCDPSession(page);
        const before = await page.evaluate(() => window.scrollY);
        const finger = (moved: number) => [{ x: column.x + column.width / 2, y: list.y + list.height / 2 - moved }];
        await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: finger(0) });
        for (let moved = 20; moved <= 100; moved += 20) {
            // oxlint-disable-next-line no-await-in-loop -- one move after the other
            await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: finger(moved) });
        }
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    };

    test("a finger that scrolls from the chart moves the page and chooses no year", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });

        await scrollFromColumns(page);

        await expect(sentence(page)).toHaveText(USUAL_SENTENCE);
    });

    test("a scroll keeps the chosen year", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await tapYear(page, 20);

        await scrollFromColumns(page);

        await expect(sentence(page)).toHaveText(/^20e année/);
    });
});

test.describe("look of the chosen year", () => {
    const INK = "rgb(20, 32, 30)";
    const label = (page: Page, year: number) =>
        axis(page)
            .locator("> *")
            .nth(year - 1);

    test("the other columns fade, the chosen one stays full", async ({ page }) => {
        await hoverYear(page, 8);

        await expect(columns(page).nth(7)).toHaveCSS("opacity", "1");
        for (const index of [0, 6, 8, 24]) {
            // oxlint-disable-next-line no-await-in-loop -- one column after the other
            await expect(columns(page).nth(index)).toHaveCSS("opacity", "0.35");
        }

        await title(page).hover();
        await expect(columns(page).first()).toHaveCSS("opacity", "1");
    });

    test("the chosen year is named in bold ink, and the labels too close to it give way", async ({ page }) => {
        await hoverYear(page, 8);

        expect(await axisLabels(page)).toEqual(["1", "5", "8", "15", "20", "25"]);
        await expect(label(page, 8)).toHaveCSS("font-weight", "700");
        await expect(label(page, 8)).toHaveCSS("color", INK);
        await expect(label(page, 5)).toHaveCSS("font-weight", "400");
        await expect(label(page, 5)).not.toHaveCSS("color", INK);

        await title(page).hover();
        expect(await axisLabels(page)).toEqual(["1", "5", "10", "15", "20", "25"]);
    });
});

test.describe("place of the texts of a year", () => {
    // The free space of the cell: above the texts, and under them.
    const spaces = async (page: Page) => {
        const [heading, first, last, list] = await Promise.all([box(title(page)), box(sentence(page)), box(legendRows(page).last()), box(columnList(page))]);
        return { above: first.y - (heading.y + heading.height), under: list.y - (last.y + last.height) };
    };

    test("on a narrow screen, they are just above the columns, where the finger is; the texts of the loan stay under the title", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await chooseExample(page);
        expect((await spaces(page)).above).toBeCloseTo(16, 0);

        await hoverYear(page, 8);

        await expect(sentence(page)).toHaveText(/^8e année/);
        const { above, under } = await spaces(page);
        expect(under).toBeCloseTo(16, 0);
        expect(above).toBeGreaterThan(30);
    });

    test("from 768 px, they stay under the title", async ({ page }) => {
        await page.setViewportSize({ width: 768, height: 800 });
        await chooseExample(page);

        await hoverYear(page, 8);

        await expect(sentence(page)).toHaveText(/^8e année/);
        expect((await spaces(page)).above).toBeCloseTo(16, 0);
    });
});

test.describe("the chart does not move when the text changes", () => {
    for (const [width, textSize] of [
        [320, "100 %"],
        [768, "100 %"],
        [1280, "100 %"],
        [320, "200 %"],
    ] as const) {
        test(`at ${width} px and a text of ${textSize}, for every year`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await chooseRemainingCapital(page);
            if (textSize === "200 %") await doubleTextSize(page);

            await expectChartStillOnEveryYear(page, block(page));
        });
    }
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
        await chooseInitialCapital(page);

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
        await chooseInitialCapital(page);

        const column = columns(page).first();
        await expect(parts(column)).toHaveCount(3);
        const [capital, interest, insurance] = await Promise.all([box(parts(column).nth(0)), box(parts(column).nth(1)), box(parts(column).nth(2))]);
        expect(capital.y).toBeGreaterThan(interest.y);
        expect(interest.y).toBeGreaterThan(insurance.y);
        expect(await Promise.all([0, 1, 2].map((index) => background(parts(column).nth(index))))).toEqual([CAPITAL, INTEREST, INSURANCE]);
    });

    test("the parts are as high as the amounts, 2 px apart", async ({ page }) => {
        await chooseInitialCapital(page);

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
});

test.describe("axis", () => {
    test("each label is centered under its column", async ({ page }) => {
        expect(await axisLabels(page)).toEqual(["1", "5", "10", "15", "20", "25"]);
        const labels = axis(page).locator("> *");
        for (const index of [0, 4, 9, 24]) {
            // oxlint-disable-next-line no-await-in-loop -- one label after the other
            const [column, label] = await Promise.all([box(columns(page).nth(index)), box(labels.nth(index))]);
            expect(label.x).toBeCloseTo(column.x, 0);
            expect(label.width).toBeCloseTo(column.width, 0);
        }
    });

    test("the columns and the axis are hidden from screen readers; the sentence, the legend and the note are not", async ({ page }) => {
        await expect(note(page)).not.toHaveAttribute("aria-hidden", /.+/);
        await expect(block(page).getByRole("term")).toHaveText(["Capital remboursé", "Intérêts"]);
        await expect(block(page).getByRole("definition")).toHaveText([
            "4 304 € la première année, 10 699 € la dernière",
            "6 616 € la première année, 221 € la dernière",
        ]);
        await expect(block(page).getByRole("paragraph")).toHaveText(["À partir de la 8e année, vous remboursez plus de capital que d’intérêts.", NOTE]);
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

    test("the title is 20 px at every width", async ({ page }) => {
        for (const width of [320, 768, 1280]) {
            // oxlint-disable-next-line no-await-in-loop -- one width after the other
            await page.setViewportSize({ width, height: 800 });
            // oxlint-disable-next-line no-await-in-loop
            await expect(title(page)).toHaveCSS("font-size", "20px");
        }
    });

    test("the sentence is 18 px and bold, the note and the axis are 14 px", async ({ page }) => {
        await expect(sentence(page)).toHaveCSS("font-size", "18px");
        await expect(sentence(page)).toHaveCSS("font-weight", "600");
        await expect(note(page)).toHaveCSS("font-size", "14px");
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
    test("an error leaves no chart and no way to the detail, and the result brings them back", async ({ page }) => {
        await onLoan(page, async () => {
            await field(page, "Taux d’intérêt").fill("");
            await expect(detailButton(page)).toHaveCount(0);
            await expect(title(page)).toHaveCount(0);
            await expect(columns(page)).toHaveCount(0);
            await field(page, "Taux d’intérêt").fill("3,8");
        });

        await expect(title(page)).toBeVisible();
        await expect(columns(page)).toHaveCount(25);
        await expect(sentence(page)).toHaveText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
    });

    test("no capacity leaves no chart", async ({ page }) => {
        await page.getByRole("link", { name: "Modifier ce prêt" }).click();
        await field(page, "Crédits en cours").fill("1000");

        await expect(page.getByRole("group", { name: /Aucune capacité d’emprunt calculable/ })).toBeVisible();
        await expect(detailButton(page)).toHaveCount(0);
        await expect(title(page)).toHaveCount(0);
        await expect(note(page)).toHaveCount(0);
    });
});

test.describe("overflow and text size", () => {
    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, a text size of 200 % does not overflow the page, and the text of the chart is not cut`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await doubleTextSize(page);
            await chooseRemainingCapital(page);

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            // The labels of the axis are wider than their column on purpose: the columns around them have no label. They stay on screen.
            for (const part of [title(page), sentence(page), legendRows(page).first(), legendRows(page).nth(1), legendRows(page).nth(2), note(page)]) {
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
    test("axe finds no defect at 320 px with a text size of 200 %", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await doubleTextSize(page);

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
    });

    test("with a chosen year, axe finds no defect and nothing in the chart takes the focus", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await doubleTextSize(page);

        await hoverYear(page, 8);
        await expect(sentence(page)).toHaveText(/^8e année/);

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
        await expect(block(page).locator("[title], [tabindex], button, a")).toHaveCount(0);
        // Only the texts of the chosen year reach the screen readers.
        await expect(block(page).getByRole("term")).toHaveText(["Capital remboursé", "Intérêts", "Capital restant dû"]);
    });
});

test.describe("forced colors", () => {
    test("the parts and the swatches keep their colors when the system forces its palette", async ({ page }) => {
        await chooseInitialCapital(page);
        await page.emulateMedia({ forcedColors: "active" });

        const column = columns(page).first();
        expect(await Promise.all([0, 1, 2].map((index) => background(parts(column).nth(index))))).toEqual([CAPITAL, INTEREST, INSURANCE]);
        const swatch = (row: Locator) => row.evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
        expect(await Promise.all([0, 1, 2].map((index) => swatch(legendRows(page).nth(index))))).toEqual([CAPITAL, INTEREST, INSURANCE]);
    });

    test("the capital left has no color, and its name stays aligned with the others", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await hoverYear(page, 8);
        const capitalLeft = legendRows(page).last();
        await expect(capitalLeft).toHaveText(row("Capital restant dû", "136 594 €"));

        for (const forcedColors of ["none", "active"] as const) {
            // oxlint-disable-next-line no-await-in-loop -- one palette after the other
            await page.emulateMedia({ forcedColors });
            // oxlint-disable-next-line no-await-in-loop
            expect(await capitalLeft.evaluate((element) => getComputedStyle(element, "::before").backgroundColor)).toBe("rgba(0, 0, 0, 0)");
        }
        await expect(capitalLeft).not.toHaveClass(/undefined/);
        const [first, last] = await Promise.all([box(legendRows(page).first().locator("dt")), box(capitalLeft.locator("dt"))]);
        expect(last.x).toBe(first.x);
    });
});
