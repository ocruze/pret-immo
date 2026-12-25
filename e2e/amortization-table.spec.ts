import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { box, chooseInsuranceRate, doubleTextSize, expectOpened, horizontalOverflow, onLoan, openDetail } from "./helpers";

const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const table = (page: Page) => page.getByRole("table", { name: "Tableau d’amortissement" });
const choice = (page: Page) => page.getByRole("radiogroup", { name: "Afficher" });
const byYear = (page: Page) => choice(page).getByRole("radio", { name: "par année" });
const byMonth = (page: Page) => choice(page).getByRole("radio", { name: "mois par mois" });
const scroller = (page: Page) => page.getByRole("region", { name: "Zone de défilement du tableau d’amortissement" });
const bodyRows = (page: Page) => table(page).locator("tbody tr");
// The cells of a row, row header included.
const cells = (page: Page, rowIndex: number) => bodyRows(page).nth(rowIndex).locator("th, td");

const COLUMNS = ["Capital remboursé", "Intérêts", "Assurance", "Total remboursé", "Capital restant dû"];

// A budget of 910 €, 25 years, 3,8 %, an insurance of 0,30 % of the initial capital.
const openTable = async (page: Page, { insurance = true }: { insurance?: boolean } = {}) => {
    if (insurance) await onLoan(page, () => chooseInsuranceRate(page));
    await tableButton(page).click();
    await expectOpened(tableButton(page));
    await expect(table(page)).toBeVisible();
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await openDetail(page);
});

test.describe("by year", () => {
    test("has the columns of the issue, with “Année” first", async ({ page }) => {
        await openTable(page);

        await expect(choice(page).getByRole("radio")).toHaveCount(2);
        await expect(byYear(page)).toBeChecked();
        await expect(table(page).getByRole("columnheader")).toHaveText(["Année", ...COLUMNS]);
        await expect(table(page).locator("thead th[scope=col]")).toHaveCount(6);
    });

    test("has 25 rows, each with its year as the row header", async ({ page }) => {
        await openTable(page);

        await expect(bodyRows(page)).toHaveCount(25);
        await expect(table(page).getByRole("rowheader")).toHaveCount(25);
        await expect(table(page).locator("tbody th[scope=row]")).toHaveCount(25);
        await expect(table(page).getByRole("rowheader").first()).toHaveText("1");
        await expect(table(page).getByRole("rowheader").last()).toHaveText("25");
    });

    test("shows the amounts of year 1 to the cent", async ({ page }) => {
        await openTable(page);

        await expect(cells(page, 0)).toHaveText(["1", "4 105,43 €", "6 310,75 €", "503,82 €", "10 920,00 €", "163 835,70 €"]);
    });

    test("shows the amounts of year 25 to the cent, with no capital left", async ({ page }) => {
        await openTable(page);

        await expect(cells(page, 24)).toHaveText(["25", "10 204,91 €", "211,27 €", "503,82 €", "10 920,00 €", "0,00 €"]);
    });
});

test.describe("month by month", () => {
    test("has the columns of the issue, with “Mois” first", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();

        await expect(table(page).getByRole("columnheader")).toHaveText(["Mois", ...COLUMNS]);
        await expect(table(page).locator("thead th[scope=col]")).toHaveCount(6);
    });

    test("has 300 rows, each with its month as the row header", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();

        await expect(bodyRows(page)).toHaveCount(300);
        await expect(table(page).getByRole("rowheader")).toHaveCount(300);
        await expect(table(page).getByRole("rowheader").first()).toHaveText("1");
        await expect(table(page).getByRole("rowheader").last()).toHaveText("300");
    });

    test("shows the amounts of month 1 to the cent", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();

        await expect(cells(page, 0)).toHaveText(["1", "336,20 €", "531,81 €", "41,99 €", "910,00 €", "167 604,92 €"]);
    });
});

test.describe("without insurance", () => {
    test("the column “Assurance” is absent", async ({ page }) => {
        await openTable(page, { insurance: false });

        await expect(table(page).getByRole("columnheader")).toHaveText(["Année", "Capital remboursé", "Intérêts", "Total remboursé", "Capital restant dû"]);
        await expect(cells(page, 0)).toHaveCount(5);
    });

    test("the total repaid is the installment alone", async ({ page }) => {
        await openTable(page, { insurance: false });
        await byMonth(page).check();

        await expect(cells(page, 0).nth(3)).toHaveText("910,00 €");
    });
});

test.describe("layout of the choice", () => {
    for (const [width, expected] of [
        [320, "the width of the table"],
        [767, "the width of the table"],
        [768, 340],
        [1280, 340],
    ] as const) {
        test(`at ${width} px, the choice is ${typeof expected === "number" ? `${expected} px wide` : expected}`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await openTable(page);

            const choiceBox = await box(choice(page));
            if (typeof expected === "number") expect(choiceBox.width).toBeCloseTo(expected, 0);
            else expect(choiceBox.width).toBeCloseTo((await box(scroller(page))).width, 0);
        });
    }
});

test.describe("lines", () => {
    test("has horizontal lines only: no frame, no vertical line, no stripe", async ({ page }) => {
        await openTable(page);

        const style = await table(page).evaluate((element) => {
            const read = (target: Element, property: string) => getComputedStyle(target).getPropertyValue(property);
            const every = (selector: string, property: string) => [...element.querySelectorAll(selector)].map((cell) => read(cell, property));
            return {
                frame: ["top", "right", "bottom", "left"].map((side) => read(element, `border-${side}-width`)),
                sides: [...every("th, td", "border-left-width"), ...every("th, td", "border-right-width"), ...every("th, td", "border-top-width")],
                rowBackgrounds: [...element.querySelectorAll("tbody tr")].map((row) => read(row, "background-color")),
                cellBackgrounds: every("tbody td", "background-color"),
                headerLine: every("thead th", "border-bottom-width"),
                bodyLine: every("tbody th, tbody td", "border-bottom-width"),
            };
        });

        expect(style.frame).toEqual(["0px", "0px", "0px", "0px"]);
        expect(new Set(style.sides)).toEqual(new Set(["0px"]));
        expect(new Set(style.rowBackgrounds)).toEqual(new Set(["rgba(0, 0, 0, 0)"]));
        expect(new Set(style.cellBackgrounds)).toEqual(new Set(["rgba(0, 0, 0, 0)"]));
        expect(new Set(style.headerLine)).toEqual(new Set(["2px"]));
        expect(new Set(style.bodyLine)).toEqual(new Set(["1px"]));
    });

    test("aligns the amounts and the headers to the right", async ({ page }) => {
        await openTable(page);

        await expect(table(page).locator("thead th").first()).toHaveCSS("text-align", "right");
        await expect(table(page).locator("tbody th").first()).toHaveCSS("text-align", "right");
        await expect(table(page).locator("tbody td").first()).toHaveCSS("text-align", "right");
        await expect(table(page).locator("[align]")).toHaveCount(0);
    });

    test("has a bold header, a semi-bold row header and normal amounts", async ({ page }) => {
        await openTable(page);

        await expect(table(page).locator("thead th").first()).toHaveCSS("font-weight", "700");
        await expect(table(page).locator("tbody th").first()).toHaveCSS("font-weight", "600");
        await expect(table(page).locator("tbody td").first()).toHaveCSS("font-weight", "400");
    });
});

test.describe("keyboard", () => {
    test("the arrow keys go from one view to the other", async ({ page }) => {
        await openTable(page);
        await byYear(page).focus();

        await page.keyboard.press("ArrowRight");
        await expect(byMonth(page)).toBeChecked();
        await expect(bodyRows(page)).toHaveCount(300);

        await page.keyboard.press("ArrowLeft");
        await expect(byYear(page)).toBeChecked();
        await expect(bodyRows(page)).toHaveCount(25);
    });

    test("Tab goes from the choice to the table, which scrolls with the keyboard", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await openTable(page);
        await byYear(page).focus();

        await page.keyboard.press("Tab");

        await expect(scroller(page)).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => scroller(page).evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    });
});

test.describe("the view is kept", () => {
    test("when the duration changes", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();

        await onLoan(page, () => page.getByRole("slider", { name: "Durée du prêt" }).fill("20"));

        await expect(byMonth(page)).toBeChecked();
        await expect(bodyRows(page)).toHaveCount(240);
    });
});

test.describe("the first column", () => {
    for (const view of ["year", "month"] as const) {
        test(`stays in view when the table scrolls to the right at 320 px, by ${view}`, async ({ page }) => {
            await page.setViewportSize({ width: 320, height: 800 });
            await openTable(page);
            if (view === "month") await byMonth(page).check();
            const frame = await box(scroller(page));
            // The table is wider than its zone: it scrolls.
            expect(await scroller(page).evaluate((element) => element.scrollWidth - element.clientWidth)).toBeGreaterThan(100);

            await scroller(page).evaluate((element) => element.scrollTo({ left: element.scrollWidth }));

            const header = table(page).getByRole("columnheader").first();
            const firstRowHeader = table(page).getByRole("rowheader").first();
            for (const target of [header, firstRowHeader]) {
                // oxlint-disable-next-line no-await-in-loop -- one cell after the other
                const area = await box(target);
                expect(area.x).toBeGreaterThanOrEqual(frame.x - 1);
                expect(area.x).toBeLessThanOrEqual(frame.x + 1);
                // oxlint-disable-next-line no-await-in-loop -- idem
                await expect(target).toBeInViewport({ ratio: 1 });
                // oxlint-disable-next-line no-await-in-loop -- idem
                await expect(target).toHaveCSS("background-color", "rgb(255, 255, 255)");
            }
            // The last column is the one that scrolled into view.
            await expect(table(page).getByRole("columnheader").last()).toBeInViewport({ ratio: 1 });
        });
    }

    test("has a shadow on its right side only while the table is scrolled: an amount cut by the column does not look complete", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await openTable(page);
        const shadows = () =>
            table(page)
                .locator("tr > :first-child")
                .evaluateAll((cells) => [...new Set(cells.map((cell) => getComputedStyle(cell, "::after").content !== "none"))]);
        expect(await shadows()).toEqual([false]);

        await scroller(page).evaluate((element) => element.scrollTo({ left: 70 }));
        await expect.poll(shadows).toEqual([true]);

        await scroller(page).evaluate((element) => element.scrollTo({ left: 0 }));
        await expect.poll(shadows).toEqual([false]);

        // The screen turns: the table fits, so nothing goes under the column.
        await scroller(page).evaluate((element) => element.scrollTo({ left: 70 }));
        await expect.poll(shadows).toEqual([true]);
        await page.setViewportSize({ width: 800, height: 320 });
        await expect.poll(shadows).toEqual([false]);
    });
});

// Scrolls the page until a row, counted from 1, is in the middle of the screen.
const scrollToRow = (page: Page, row: number) =>
    bodyRows(page)
        .nth(row - 1)
        .evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));

// For each element: true when nothing covers its center.
const uncovered = (targets: Locator) =>
    targets.evaluateAll((elements) =>
        elements.map((element) => {
            const area = element.getBoundingClientRect();
            return element.contains(document.elementFromPoint(area.x + area.width / 2, area.y + area.height / 2));
        })
    );
const uncoveredHeaders = (page: Page) => uncovered(table(page).getByRole("columnheader"));

test.describe("the column headers", () => {
    for (const [width, height] of [
        [320, 640],
        [768, 1024],
        [1280, 800],
    ] as const) {
        test(`stay at the top of the screen at month 151, at ${width} px`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await openTable(page);
            await byMonth(page).check();

            await scrollToRow(page, 151);

            await expect(bodyRows(page).nth(150)).toBeInViewport();
            const headers = table(page).getByRole("columnheader");
            await expect.poll(async () => (await box(headers.first())).y).toBeCloseTo(0, 0);
            expect((await box(headers.last())).y).toBeCloseTo(0, 0);
            await expect(headers.last()).toHaveCSS("background-color", "rgb(255, 255, 255)");
            // At 320 px, the last columns are outside the screen until the table scrolls.
            if (width > 320) expect(await uncoveredHeaders(page)).toEqual(Array(6).fill(true));
        });
    }

    test("stay at the top of the screen by year too", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 500 });
        await openTable(page);

        await scrollToRow(page, 15);

        await expect.poll(async () => (await box(table(page).getByRole("columnheader").first())).y).toBeCloseTo(0, 0);
        expect(await uncoveredHeaders(page)).toEqual(Array(6).fill(true));
    });

    test("“Mois” stays in view, over the rows and the other headers, when the table scrolls both ways at 320 px", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await openTable(page);
        await byMonth(page).check();

        await scrollToRow(page, 151);
        await scroller(page).evaluate((element) => element.scrollTo({ left: element.scrollWidth }));

        const corner = await box(table(page).getByRole("columnheader", { name: "Mois" }));
        expect(corner.y).toBeCloseTo(0, 0);
        expect(corner.x).toBeCloseTo((await box(scroller(page))).x, 0);
        const uncovered = await uncoveredHeaders(page);
        expect(uncovered[0]).toBe(true);
        expect(uncovered.at(-1)).toBe(true);
    });

    test("leave the screen with the end of the table", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await openTable(page);
        await byMonth(page).check();

        await page.getByRole("contentinfo").evaluate((footer) => footer.scrollIntoView({ block: "start", behavior: "instant" }));

        await expect(table(page).getByRole("columnheader").first()).not.toBeInViewport();
    });

    // A browser without `overflow: auto clip` keeps the headers in view only when the zone does not scroll.
    for (const width of [768, 1280]) {
        test(`do not need a zone that scrolls at ${width} px, where the table fits`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await openTable(page);

            await expect(scroller(page)).toHaveCSS("overflow", "visible");
        });
    }

    test("do not cover an element that takes the focus, before or after the table", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await openTable(page);
        await byMonth(page).check();
        await scrollToRow(page, 151);
        await scroller(page).evaluate((element) => element.focus({ preventScroll: true }));

        await page.keyboard.press("Tab");
        const next = page.getByRole("button", { name: "Comment c’est calculé" });
        await expect(next).toBeFocused();
        await expect(next).toBeInViewport({ ratio: 1 });
        expect(await uncovered(next)).toEqual([true]);

        // Back to the choice, over the table.
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Shift+Tab");
        await expect(byMonth(page)).toBeFocused();
        await expect(choice(page)).toBeInViewport();
        // The radio button covers its option: nothing is over it.
        expect(await uncovered(byMonth(page))).toEqual([true]);
    });
});

// The other checks of the page with the table open by year are in panel.spec.ts.
test.describe("page quality, month by month", () => {
    test("axe finds no defect", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
    });

    for (const width of [320, 768, 1280]) {
        test(`the page does not scroll horizontally at ${width} px, with a text size of 200 %`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await openTable(page);
            await byMonth(page).check();
            await doubleTextSize(page);

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            const choiceBox = await box(choice(page));
            expect(choiceBox.x + choiceBox.width).toBeLessThanOrEqual(width);
            await scrollToRow(page, 151);
            await expect.poll(async () => (await box(table(page).getByRole("columnheader").first())).y).toBeCloseTo(0, 0);
        });
    }
});
