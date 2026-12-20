import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { box, chooseInsuranceRate, doubleTextSize, field, horizontalOverflow, openSection } from "./helpers";

const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const table = (page: Page) => page.getByRole("table", { name: "Tableau d’amortissement" });
const choice = (page: Page) => page.getByRole("group", { name: "Afficher" });
const byYear = (page: Page) => choice(page).getByRole("radio", { name: "par année" });
const byMonth = (page: Page) => choice(page).getByRole("radio", { name: "mois par mois" });
const scroller = (page: Page) => page.getByRole("region", { name: "Zone de défilement du tableau d’amortissement" });
const bodyRows = (page: Page) => table(page).locator("tbody tr");
// The cells of a row, row header included.
const cells = (page: Page, rowIndex: number) => bodyRows(page).nth(rowIndex).locator("th, td");

const COLUMNS = ["Capital remboursé", "Intérêts", "Assurance", "Total remboursé", "Capital restant dû"];

// A budget of 910 €, 25 years, 3,8 %, an insurance of 0,30 % of the initial capital.
const openTable = async (page: Page, { insurance = true }: { insurance?: boolean } = {}) => {
    if (insurance) await chooseInsuranceRate(page);
    await tableButton(page).click();
    await expect(tableButton(page)).toHaveAttribute("aria-expanded", "true");
    await expect(table(page)).toBeVisible();
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("the choice of the view", () => {
    test("is a group “Afficher” of two radio buttons, with “par année” chosen", async ({ page }) => {
        await openTable(page);

        await expect(choice(page).getByRole("radio")).toHaveCount(2);
        await expect(byYear(page)).toBeChecked();
        await expect(byMonth(page)).not.toBeChecked();
    });
});

test.describe("by year", () => {
    test("has the columns of the issue, with “Année” first", async ({ page }) => {
        await openTable(page);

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

    test("goes back to the years when the choice goes back", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();
        await byYear(page).check();

        await expect(bodyRows(page)).toHaveCount(25);
        await expect(table(page).getByRole("columnheader").first()).toHaveText("Année");
    });
});

test.describe("without insurance", () => {
    const withoutInsurance: [string, (page: Page) => Promise<void>][] = [
        ["not entered", async () => {}],
        [
            "a premium of 0 €",
            async (page) => {
                await openSection(page, "Assurance emprunteur");
                await field(page, "Prime d’assurance").fill("0");
            },
        ],
        [
            "a rate of 0 %",
            async (page) => {
                await chooseInsuranceRate(page);
                await field(page, "Taux d’assurance").fill("0");
            },
        ],
    ];

    for (const [name, prepare] of withoutInsurance) {
        for (const [view, header] of [
            ["year", "Année"],
            ["month", "Mois"],
        ] as const) {
            test(`${name}: the column “Assurance” is absent by ${view}`, async ({ page }) => {
                await prepare(page);
                await openTable(page, { insurance: false });
                if (view === "month") await byMonth(page).check();

                await expect(table(page).getByRole("columnheader")).toHaveText([
                    header,
                    "Capital remboursé",
                    "Intérêts",
                    "Total remboursé",
                    "Capital restant dû",
                ]);
                await expect(cells(page, 0)).toHaveCount(5);
            });
        }
    }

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
        expect(await scroller(page).evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    });

    test("the outline of the table is around it: the first column, which stays in view, would hide an inner outline", async ({ page }) => {
        await openTable(page);
        await byYear(page).focus();
        await page.keyboard.press("Tab");

        await expect(scroller(page)).toBeFocused();
        await expect(scroller(page)).toHaveCSS("outline-width", "3px");
        await expect(scroller(page)).toHaveCSS("outline-offset", "2px");
    });
});

test.describe("the view is kept", () => {
    test("after an input error", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();

        await field(page, "Taux d’intérêt").fill("");
        await expect(tableButton(page)).toHaveCount(0);
        await field(page, "Taux d’intérêt").fill("3,8");

        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(byMonth(page)).toBeChecked();
        await expect(bodyRows(page)).toHaveCount(300);
        await expect(table(page).getByRole("columnheader").first()).toHaveText("Mois");
    });

    test("after “Aucune capacité d’emprunt calculable”", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();

        await field(page, "Crédits en cours").fill("1000");
        await expect(tableButton(page)).toHaveCount(0);
        await field(page, "Crédits en cours").fill("0");

        await expect(tableButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(byMonth(page)).toBeChecked();
        await expect(bodyRows(page)).toHaveCount(300);
    });

    test("when the duration changes", async ({ page }) => {
        await openTable(page);
        await byMonth(page).check();

        await page.getByRole("slider", { name: "Durée du prêt" }).fill("20");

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
});

test.describe("page quality", () => {
    for (const view of ["year", "month"] as const) {
        test(`axe finds no defect with the table open by ${view}`, async ({ page }) => {
            await openTable(page);
            if (view === "month") await byMonth(page).check();

            const { violations } = await new AxeBuilder({ page }).analyze();
            expect(violations).toEqual([]);
        });
    }

    for (const width of [320, 768, 1280]) {
        for (const view of ["year", "month"] as const) {
            test(`the page does not scroll horizontally at ${width} px, by ${view}, with a text size of 200 %`, async ({ page }) => {
                await page.setViewportSize({ width, height: 800 });
                await openTable(page);
                if (view === "month") await byMonth(page).check();
                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

                await doubleTextSize(page);

                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
                const choiceBox = await box(choice(page));
                expect(choiceBox.x + choiceBox.width).toBeLessThanOrEqual(width);
            });
        }
    }
});
