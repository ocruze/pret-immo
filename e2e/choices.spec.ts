import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    addPayment,
    box,
    clippedElements,
    detailTitle,
    doubleTextSize,
    earlyRepaymentButton,
    horizontalOverflow,
    openDetail,
    openSection,
    payment,
    tableButton,
    expectOpened,
} from "./helpers";

const GROUND = "rgb(238, 244, 242)";
const WHITE = "rgb(255, 255, 255)";
const ACTION = "rgb(15, 90, 82)";
const INK = "rgb(20, 32, 30)";

const radio = (page: Page, name: string) => page.getByRole("radio", { name, exact: true });
// The tile of an option is the label that holds its radio button.
const tile = (page: Page, name: string) => page.locator("label").filter({ has: radio(page, name) });
const dot = (page: Page, name: string) => tile(page, name).locator("span").first();
const checkMark = (page: Page, name: string) => tile(page, name).locator("svg");
// The form stays in the page, hidden, under the detail.
const tiles = (page: Page) => page.locator("label:has(input[type=radio])").filter({ visible: true });
const computed = (target: Locator, property: "color" | "backgroundColor" | "borderTopColor" | "transitionDuration") =>
    target.evaluate((element, name) => getComputedStyle(element)[name], property);

// The five groups of the form: 11 tiles.
const openFormChoices = async (page: Page) => {
    for (const name of ["Assurance emprunteur", "Garantie"]) {
        // oxlint-disable-next-line no-await-in-loop -- one section after the other
        await openSection(page, name);
    }
    await radio(page, "le taux annuel").check();
    await radio(page, "caution").check();
    await expect(tiles(page)).toHaveCount(11);
};

const openPayment = async (page: Page) => {
    await earlyRepaymentButton(page).click();
    await expect(detailTitle(page)).toBeVisible();
    await addPayment(page, "20000", "60");
};

const expectHighEnough = async (page: Page, count: number) => {
    await expect(tiles(page)).toHaveCount(count);
    for (const target of await tiles(page).all()) {
        // oxlint-disable-next-line no-await-in-loop -- one tile after the other
        expect((await box(target)).height).toBeGreaterThanOrEqual(44);
    }
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
});

test.describe("radio tiles of the form", () => {
    test("the chosen tile has a check in a green circle, a green frame of 2 px and a pale background", async ({ page }) => {
        const chosen = tile(page, "mon revenu");
        const other = tile(page, "mon budget");

        await expect(chosen).toHaveCSS("background-color", GROUND);
        await expect(chosen).toHaveCSS("border-top-color", ACTION);
        // The border of 1 px and an inner shadow of 1 px: 2 px of frame, and the text does not move.
        await expect(chosen).toHaveCSS("box-shadow", `${ACTION} 0px 0px 0px 1px inset`);
        await expect(dot(page, "mon revenu")).toHaveCSS("background-color", ACTION);
        await expect(dot(page, "mon revenu")).toHaveCSS("border-top-left-radius", "50%");
        await expect(checkMark(page, "mon revenu")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");

        await expect(other).toHaveCSS("background-color", WHITE);
        await expect(other).toHaveCSS("box-shadow", "none");
        await expect(dot(page, "mon budget")).toHaveCSS("background-color", WHITE);
        await expect(checkMark(page, "mon budget")).toHaveCSS("transform", "matrix(0, 0, 0, 0, 0, 0)");
    });

    test("choosing a tile does not move its text", async ({ page }) => {
        const text = tile(page, "mon budget").getByText("mon budget", { exact: true });
        const before = await box(text);

        await radio(page, "mon budget").check();

        await expect(tile(page, "mon budget")).toHaveCSS("background-color", GROUND);
        expect(await box(text)).toEqual(before);
    });

    test("the arrows of the keyboard change the option", async ({ page }) => {
        await radio(page, "mon revenu").focus();
        await page.keyboard.press("ArrowRight");

        await expect(radio(page, "mon budget")).toBeChecked();
        await expect(radio(page, "mon budget")).toBeFocused();

        await page.keyboard.press("ArrowLeft");
        await expect(radio(page, "mon revenu")).toBeChecked();
    });

    test("the tile shows a focus outline of 3 px", async ({ page }) => {
        await radio(page, "mon revenu").focus();
        await page.keyboard.press("ArrowRight");

        const focused = tile(page, "mon budget");
        await expect(focused).toHaveCSS("outline-style", "solid");
        await expect(focused).toHaveCSS("outline-width", "3px");
        await expect(focused).toHaveCSS("outline-color", INK);
        await expect(tile(page, "mon revenu")).toHaveCSS("outline-style", "none");
    });

    test("the legend is 8 px above the tiles", async ({ page }) => {
        const legend = page.getByRole("group", { name: "Partir de" }).locator("legend");

        await expect(legend).toHaveCSS("padding-bottom", "8px");
        const [name, first] = [await box(legend), await box(tile(page, "mon revenu"))];
        expect(first.y - (name.y + name.height)).toBeCloseTo(0, 0);
    });

    test("a click on the edge of a tile chooses its option", async ({ page }) => {
        const target = tile(page, "mon budget");
        const { width, height } = await box(target);

        await target.click({ position: { x: width - 3, y: height - 3 } });
        await expect(radio(page, "mon budget")).toBeChecked();

        await tile(page, "mon revenu").click({ position: { x: 3, y: 3 } });
        await expect(radio(page, "mon revenu")).toBeChecked();
    });
});

test.describe("radio tiles on every width and setting", () => {
    test("every tile is at least 44 px high", async ({ page }) => {
        await openFormChoices(page);
        await expectHighEnough(page, 11);

        await openPayment(page);
        await expectHighEnough(page, 2);
    });

    for (const textSize of ["usual", "200 %"] as const) {
        test(`at 320 px, with the ${textSize} text size, the tiles wrap without overflow`, async ({ page }) => {
            await page.setViewportSize({ width: 320, height: 800 });
            if (textSize === "200 %") await doubleTextSize(page);
            await openFormChoices(page);

            for (const group of await page
                .getByRole("group")
                .filter({ has: tiles(page) })
                .all()) {
                // oxlint-disable-next-line no-await-in-loop -- one group after the other
                expect(await clippedElements(group)).toEqual([]);
            }
            const [first, second] = [await box(tile(page, "la prime mensuelle")), await box(tile(page, "le taux annuel"))];
            expect(second.y).toBeGreaterThan(first.y + first.height - 1);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

            await openPayment(page);
            expect(await clippedElements(page.getByRole("group", { name: "Après ce versement" }))).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }

    test("in forced colors, the chosen tile keeps its check and a frame of 2 px", async ({ page }) => {
        const text = tile(page, "mon revenu").getByText("mon revenu", { exact: true });
        const before = await box(text);

        await page.emulateMedia({ forcedColors: "active" });

        await expect(tile(page, "mon revenu")).toHaveCSS("border-top-width", "2px");
        await expect(tile(page, "mon budget")).toHaveCSS("border-top-width", "1px");
        expect(await box(text)).toEqual(before);
        // The check has a color of the system, which stands out from its circle.
        expect(await computed(checkMark(page, "mon revenu"), "color")).not.toBe(await computed(dot(page, "mon revenu"), "backgroundColor"));
        await expect(checkMark(page, "mon budget")).toHaveCSS("transform", "matrix(0, 0, 0, 0, 0, 0)");
    });

    test("without movement, a tile changes at once", async ({ page }) => {
        const parts = [tile(page, "mon revenu"), dot(page, "mon revenu"), checkMark(page, "mon revenu")];
        for (const part of parts) {
            // oxlint-disable-next-line no-await-in-loop -- one part after the other
            expect(await computed(part, "transitionDuration")).not.toBe("0s");
        }

        await page.emulateMedia({ reducedMotion: "reduce" });

        for (const part of parts) {
            // oxlint-disable-next-line no-await-in-loop -- one part after the other
            expect(await computed(part, "transitionDuration")).toBe("0s");
        }
    });
});

test.describe("tiles of “Après ce versement”", () => {
    const shorten = (page: Page) => payment(page, 1).getByRole("radio", { name: "Finir plus tôt", exact: true });
    const reduce = (page: Page) => payment(page, 1).getByRole("radio", { name: "Payer moins chaque mois", exact: true });
    const tileOf = (page: Page, name: string) =>
        payment(page, 1)
            .locator("label")
            .filter({ has: page.getByRole("radio", { name, exact: true }) });

    test.beforeEach(async ({ page }) => {
        await earlyRepaymentButton(page).click();
        await expect(detailTitle(page)).toBeVisible();
        await addPayment(page, "20000", "60");
    });

    test("are the tiles of the form, with the explanation under the name", async ({ page }) => {
        const chosen = tileOf(page, "Finir plus tôt");

        await expect(chosen).toHaveCSS("background-color", GROUND);
        await expect(chosen).toHaveCSS("box-shadow", `${ACTION} 0px 0px 0px 1px inset`);
        await expect(chosen.locator("svg")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
        await expect(shorten(page)).toHaveAccessibleName("Finir plus tôt");
        await expect(shorten(page)).toHaveAccessibleDescription("Même mensualité, prêt plus court.");

        const [name, help] = [
            await box(chosen.getByText("Finir plus tôt", { exact: true })),
            await box(chosen.getByText("Même mensualité, prêt plus court.", { exact: true })),
        ];
        expect(help.y).toBeGreaterThanOrEqual(name.y + name.height);
    });

    test("a click on the explanation chooses the option", async ({ page }) => {
        const tile = tileOf(page, "Payer moins chaque mois");
        await tile.scrollIntoViewIfNeeded();
        const help = await box(tile.getByText("Mensualité plus basse, même date de fin.", { exact: true }));

        // The radio button covers the tile: the click is made where the explanation is.
        await page.mouse.click(help.x + help.width / 2, help.y + help.height / 2);

        await expect(reduce(page)).toBeChecked();
    });
});

// The two display choices: the view of the amortization table, and the value in the card of the purchase on a narrow screen.
const displayBars = [
    {
        title: "“Afficher”, over the amortization table",
        name: "Afficher",
        options: ["par année", "mois par mois"],
        open: async (page: Page) => {
            await openDetail(page);
            await tableButton(page).click();
            await expectOpened(tableButton(page));
        },
    },
    {
        title: "the value shown in the card of the purchase",
        name: "Valeur affichée dans la carte",
        options: ["Mensualités", "Intérêts"],
        open: async (page: Page) => {
            await page.goto("./?objectif=achat");
            await expect(page.getByRole("radiogroup", { name: "Valeur affichée dans la carte" })).toBeVisible();
        },
    },
];

for (const { title, name, options, open } of displayBars) {
    test.describe(`display bar: ${title}`, () => {
        const [first, second] = options as [string, string];
        const bar = (page: Page) => page.getByRole("radiogroup", { name, exact: true });
        const option = (page: Page, label: string) => bar(page).getByRole("radio", { name: label, exact: true });
        const label = (page: Page, text: string) => bar(page).locator("label", { hasText: text });
        // The cursor that goes under the chosen option.
        const cursor = (page: Page) => bar(page).locator(".mantine-SegmentedControl-indicator");

        const expectCursorUnder = async (page: Page, text: string) => {
            await expect
                .poll(async () => {
                    const [under, over] = [await box(cursor(page)), await box(label(page, text))];
                    return [under.x - over.x, under.y - over.y, under.width - over.width, under.height - over.height].map((gap) => Math.round(gap));
                })
                .toEqual([0, 0, 0, 0]);
        };

        test.beforeEach(async ({ page }) => {
            await page.setViewportSize({ width: 600, height: 900 });
            await open(page);
        });

        test("has a name, and a green cursor with a white text under the chosen option", async ({ page }) => {
            await expect(bar(page).getByRole("radio")).toHaveCount(2);
            await expect(option(page, first)).toBeChecked();
            await expect(bar(page)).toHaveCSS("background-color", "rgb(221, 232, 229)");
            await expect(cursor(page)).toHaveCSS("background-color", ACTION);
            await expect(cursor(page)).toHaveCSS("border-top-left-radius", "0px");
            await expect(label(page, first)).toHaveCSS("color", WHITE);
            await expect(label(page, second)).toHaveCSS("color", INK);
            await expectCursorUnder(page, first);
        });

        test("the arrows of the keyboard move the cursor to the other option", async ({ page }) => {
            await option(page, first).focus();
            await page.keyboard.press("ArrowRight");

            await expect(option(page, second)).toBeChecked();
            await expect(option(page, second)).toBeFocused();
            await expect(label(page, second)).toHaveCSS("color", WHITE);
            await expectCursorUnder(page, second);
            await expect(label(page, second)).toHaveCSS("outline-style", "solid");
            await expect(label(page, second)).toHaveCSS("outline-width", "3px");
            await expect(label(page, second)).toHaveCSS("outline-color", INK);
            // No parent cuts the outline, which goes 5 px beyond the option.
            await expect(bar(page)).toHaveCSS("overflow", "visible");

            await page.keyboard.press("ArrowLeft");
            await expect(option(page, first)).toBeChecked();
        });

        test("each option is at least 44 px high, and all of it is clickable", async ({ page }) => {
            for (const text of options) {
                // oxlint-disable-next-line no-await-in-loop -- one option after the other
                expect((await box(label(page, text))).height).toBeGreaterThanOrEqual(44);
            }
            const { width, height } = await box(label(page, second));

            await label(page, second).scrollIntoViewIfNeeded();
            const area = await box(label(page, second));
            await page.mouse.click(area.x + width - 2, area.y + height - 2);

            await expect(option(page, second)).toBeChecked();
        });

        for (const textSize of ["usual", "200 %"] as const) {
            test(`at 320 px, with the ${textSize} text size, shows its two options without overflow`, async ({ page }) => {
                await page.setViewportSize({ width: 320, height: 800 });
                if (textSize === "200 %") await doubleTextSize(page);

                await expect(label(page, first)).toBeVisible();
                expect(await clippedElements(bar(page).locator("xpath=.."))).toEqual([]);
                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
                await expectCursorUnder(page, first);
            });
        }

        test("in forced colors, the chosen option has a frame", async ({ page }) => {
            await page.emulateMedia({ forcedColors: "active" });

            await expect(cursor(page)).toHaveCSS("border-top-style", "solid");
            await expect(cursor(page)).toHaveCSS("border-top-width", "2px");
            // The border takes a color of the system, which the background of the page does not have.
            expect(await computed(cursor(page), "borderTopColor")).not.toBe(await computed(bar(page), "backgroundColor"));
            await expectCursorUnder(page, first);
            await option(page, second).check();
            await expectCursorUnder(page, second);
        });

        test("without movement, the cursor jumps to the other option", async ({ page }) => {
            const parts = [cursor(page), label(page, first), label(page, second)];
            for (const part of parts) {
                // oxlint-disable-next-line no-await-in-loop -- one part after the other
                await expect.poll(() => computed(part, "transitionDuration")).not.toMatch(/^0m?s/);
            }

            await page.emulateMedia({ reducedMotion: "reduce" });
            await option(page, second).check();

            for (const part of parts) {
                // oxlint-disable-next-line no-await-in-loop -- one part after the other
                await expect.poll(() => computed(part, "transitionDuration")).toBe("0s");
            }
            await expectCursorUnder(page, second);
        });
    });
}

test("the name of “Afficher” is 8 px above its bar", async ({ page }) => {
    await openDetail(page);
    await tableButton(page).click();
    await expectOpened(tableButton(page));
    const name = page.getByText("Afficher", { exact: true });

    await expect(name).toHaveCSS("padding-bottom", "8px");
    const [text, bar] = [await box(name), await box(page.getByRole("radiogroup", { name: "Afficher" }))];
    expect(bar.y - (text.y + text.height)).toBeCloseTo(0, 0);
});
