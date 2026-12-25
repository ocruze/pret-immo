import { expect, test, type Page } from "@playwright/test";

import {
    addPayment,
    amountField,
    box,
    costsZone,
    detailTitle,
    doubleTextSize,
    earlyRepaymentButton,
    expectOpened,
    header,
    increaseField,
    numberField,
    openDetail,
    paymentButton,
    repaidSentence,
    results,
    simulationSwitch,
    simulationZone,
    tableButton,
} from "./helpers";

const HELP = "Facultatif. Testez une hausse de la mensualité, des versements en une fois, ou les deux.";

const gain = (page: Page) => results(page).getByRole("heading", { level: 2, name: "Ce que vous gagnez" });
const historyLength = (page: Page) => page.evaluate(() => window.history.length);
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
// What the simulation changes under and over its zone.
const chart = (page: Page) => page.locator("section", { has: page.getByRole("heading", { level: 2, name: "Votre prêt, année par année" }) });
const paymentsInChart = (page: Page) => chart(page).locator("dl:visible").getByText("Versements en une fois");
const paymentsColumn = (page: Page) => page.getByRole("columnheader", { name: "Versements en une fois" });
const originTitle = (page: Page) => page.getByRole("heading", { level: 1, name: "Combien pouvez-vous emprunter ?" });

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("switch of the simulation", () => {
    test("is off on the detail: its title, its help, and nothing else in the zone", async ({ page }) => {
        await openDetail(page);

        await expect(simulationSwitch(page)).not.toBeChecked();
        await expect(simulationSwitch(page)).toHaveAccessibleDescription(HELP);
        await expect(simulationZone(page).getByRole("heading", { level: 2, name: "Simuler des remboursements anticipés" })).toBeVisible();
        await expect(simulationZone(page).getByRole("heading")).toHaveCount(1);
        await expect(simulationZone(page).getByRole("textbox")).toHaveCount(0);
    });

    test("Space turns it on and off: the address follows without a new entry, and the focus and the scroll stay", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 500 });
        await openDetail(page);
        const length = await historyLength(page);
        await simulationSwitch(page).focus();
        const scroll = await scrollY(page);

        await page.keyboard.press("Space");

        await expect(simulationSwitch(page)).toBeChecked();
        await expect(simulationSwitch(page)).toBeFocused();
        await expect(gain(page)).toBeVisible();
        await expect(page).toHaveURL(/\/pret-immo\/\?ecran=remboursements$/);
        await expect(page).toHaveTitle("Votre prêt en détail – Prêt immo");
        expect(await scrollY(page)).toBe(scroll);
        expect(await historyLength(page)).toBe(length);

        await page.keyboard.press("Space");

        await expect(simulationSwitch(page)).not.toBeChecked();
        await expect(simulationSwitch(page)).toBeFocused();
        await expect(gain(page)).toHaveCount(0);
        await expect(page).toHaveURL(/\/pret-immo\/\?ecran=detail$/);
        expect(await scrollY(page)).toBe(scroll);
        expect(await historyLength(page)).toBe(length);
    });

    test("after several changes, Back goes to the form at once, and Forward opens the last state", async ({ page }) => {
        await openDetail(page);
        for (let change = 0; change < 3; change++) {
            // oxlint-disable-next-line no-await-in-loop -- one change after the other
            await simulationSwitch(page).click();
        }
        await expect(simulationSwitch(page)).toBeChecked();

        await page.goBack();

        await expect(originTitle(page)).toBeFocused();
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await page.goForward();
        await expect(detailTitle(page)).toBeFocused();
        await expect(simulationSwitch(page)).toBeChecked();
        await expect(page).toHaveURL(/\?ecran=remboursements$/);
    });
});

const ORIGINS = [
    ["the capacity", "./", "?", "Ma capacité maximale"],
    ["the amount", "./?objectif=montant", "?objectif=montant&", "Un montant précis"],
    ["the purchase", "./?objectif=achat", "?objectif=achat&", "Financer un achat"],
] as const;

test.describe("arrival on the detail", () => {
    for (const [name, path, query, objective] of ORIGINS) {
        for (const [width, height] of [
            [1280, 500],
            [320, 640],
        ] as const) {
            test(`from ${name} at ${width} px, “Simuler…” turns the simulation on and arrives at its switch, which takes the focus`, async ({ page }) => {
                await page.setViewportSize({ width, height });
                await page.goto(path);

                await earlyRepaymentButton(page).click();

                await expect(simulationSwitch(page)).toBeChecked();
                await expect(simulationSwitch(page)).toBeFocused();
                await expect(simulationSwitch(page)).toBeInViewport({ ratio: 1 });
                await expect(simulationZone(page).getByRole("heading", { level: 2 }).first()).toBeInViewport({ ratio: 1 });
                expect(await scrollY(page)).toBeGreaterThan(0);
                await expect(page).toHaveURL(`${query}ecran=remboursements`);
            });
        }

        test(`for ${name}, the address of the simulation opens it on, without moving the focus`, async ({ page }) => {
            await page.goto(`./${query}ecran=remboursements`);

            await expect(simulationSwitch(page)).toBeChecked();
            await expect(detailTitle(page)).toBeVisible();
            await expect(page).toHaveTitle("Votre prêt en détail – Prêt immo");
            await expect(header(page).locator("[aria-current]")).toHaveText(objective, { useInnerText: true });
            expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
            expect(await scrollY(page)).toBe(0);
        });
    }
});

// The track and the thumb are a decoration, next to the input that has the role.
const track = (page: Page) => simulationSwitch(page).locator("xpath=following-sibling::span");
const thumb = (page: Page) => track(page).locator("span");

const look = async (page: Page) => {
    const [trackBox, thumbBox] = await Promise.all([box(track(page)), box(thumb(page))]);
    const colors = await track(page).evaluate((element) => {
        const style = getComputedStyle(element);
        const thumbStyle = getComputedStyle(element.firstElementChild as Element);
        return { frame: style.borderTopColor, background: style.backgroundColor, thumb: thumbStyle.backgroundColor, radius: style.borderTopLeftRadius };
    });
    return {
        ...colors,
        track: [trackBox.width, trackBox.height],
        thumbSize: [thumbBox.width, thumbBox.height],
        // The room between the thumb and the left side of the track.
        thumbLeft: thumbBox.x - trackBox.x,
    };
};

const GREEN = "rgb(15, 90, 82)";
const FIELD_GRAY = "rgb(116, 131, 127)";
const WHITE = "rgb(255, 255, 255)";

test.describe("look of the switch", () => {
    test("is a square switch of 52 × 28 px: a gray frame when off, plain green when on", async ({ page }) => {
        await openDetail(page);
        const shape = { radius: "0px", track: [52, 28], thumbSize: [16, 16] };

        await expect.poll(() => look(page)).toEqual({ ...shape, frame: FIELD_GRAY, background: WHITE, thumb: FIELD_GRAY, thumbLeft: 6 });

        await simulationSwitch(page).click();
        // Off the switch, which has another look under the pointer.
        await page.mouse.move(0, 0);

        await expect.poll(() => look(page)).toEqual({ ...shape, frame: GREEN, background: GREEN, thumb: WHITE, thumbLeft: 30 });
    });

    test("has a target of 44 px, and its title turns it on too", async ({ page }) => {
        await openDetail(page);
        const title = simulationZone(page).getByText("Simuler des remboursements anticipés", { exact: true });

        expect((await box(simulationSwitch(page))).height).toBeGreaterThanOrEqual(44);
        expect((await box(simulationSwitch(page))).width).toBeGreaterThanOrEqual(44);
        expect((await box(title)).height).toBeGreaterThanOrEqual(44);
        await title.click();
        await expect(simulationSwitch(page)).toBeChecked();
    });

    test("has no block inside a label: HTML allows only text and inline elements there", async ({ page }) => {
        await openDetail(page);

        await expect(simulationZone(page).locator("label")).toHaveCount(1);
        await expect(simulationZone(page).locator("label :is(div, p)")).toHaveCount(0);
    });

    test("shows the focus outline of the page around its track", async ({ page }) => {
        await openDetail(page);

        // The keyboard shows the outline.
        await simulationSwitch(page).focus();
        await page.keyboard.press("Space");

        await expect(track(page)).toHaveCSS("outline", "3px solid rgb(20, 32, 30)");
        await expect(track(page)).toHaveCSS("outline-offset", "2px");
    });

    test("in forced colors, keeps its frame and its thumb visible, off and on", async ({ page }) => {
        await page.emulateMedia({ forcedColors: "active" });
        await openDetail(page);
        const expectVisibleParts = async (thumbLeft: number) => {
            await expect.poll(async () => (await look(page)).thumbLeft).toBe(thumbLeft);
            const { frame, background, thumb: thumbColor } = await look(page);
            expect(thumbColor).not.toBe(background);
            expect(thumbColor).not.toBe("rgba(0, 0, 0, 0)");
            expect(frame).not.toBe("rgba(0, 0, 0, 0)");
            await expect(track(page)).toHaveCSS("border-top-width", "2px");
            return background;
        };

        const off = await expectVisibleParts(6);
        await simulationSwitch(page).click();
        const on = await expectVisibleParts(30);

        expect(on).not.toBe(off);
    });
});

// The position of the switch in the page, and on the screen.
const place = async (page: Page) => {
    const { x, y, width, height } = await box(simulationSwitch(page));
    return { inPage: { x, y: y + (await scrollY(page)), width, height }, onScreen: { x, y } };
};

test.describe("the switch does not move", () => {
    for (const width of [320, 768, 1280]) {
        for (const textSize of ["100 %", "200 %"]) {
            test(`at ${width} px and a text of ${textSize}, it has the same place in the page with the simulation on and off`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await openDetail(page);
                if (textSize === "200 %") await doubleTextSize(page);
                await simulationSwitch(page).scrollIntoViewIfNeeded();
                const off = await place(page);

                await simulationSwitch(page).click();

                await expect(gain(page)).toBeVisible();
                expect((await place(page)).inPage).toEqual(off.inPage);
                await simulationSwitch(page).click();
                await expect(gain(page)).toHaveCount(0);
                expect((await place(page)).inPage).toEqual(off.inPage);
            });
        }

        test(`at ${width} px, it keeps its place on the screen when the simulation changes the costs over it`, async ({ page }) => {
            await page.setViewportSize({ width, height: 700 });
            await earlyRepaymentButton(page).click();
            await increaseField(page).fill("100");
            await expect(costsZone(page).getByRole("table")).toHaveCount(2);
            await simulationSwitch(page).evaluate((element) => element.closest("#simulation")?.scrollIntoView());
            const on = await place(page);

            await simulationSwitch(page).click();

            await expect(costsZone(page).getByRole("table")).toHaveCount(0);
            const off = await place(page);
            // The costs are shorter without the simulation: the switch is higher in the page.
            expect(off.inPage.y).toBeLessThan(on.inPage.y);
            expect(off.onScreen.y).toBeCloseTo(on.onScreen.y, 0);
            await simulationSwitch(page).click();
            await expect(costsZone(page).getByRole("table")).toHaveCount(2);
            expect((await place(page)).onScreen.y).toBeCloseTo(on.onScreen.y, 0);
        });
    }
});

// The loan of the capacity by default: 176 064,32 € over 25 years at 3,8 %, without insurance or fees.
const expectLoanAlone = async (page: Page) => {
    await expect(repaidSentence(page)).toHaveText(/^Vous rembourserez\s273\s000\s€\.$/);
    await expect(costsZone(page).getByRole("table")).toHaveCount(0);
    await expect(paymentsInChart(page)).toHaveCount(0);
    await expect(paymentsColumn(page)).toHaveCount(0);
};
const expectSimulated = async (page: Page) => {
    await expect(repaidSentence(page)).toContainText("au lieu de");
    await expect(costsZone(page).getByRole("table")).toHaveCount(2);
    await expect(paymentsInChart(page)).toBeVisible();
    await expect(paymentsColumn(page)).toBeVisible();
};

test.describe("turned off, then on again", () => {
    test("off shows the loan alone, and on gives back the amounts, the payments and the open sections", async ({ page }) => {
        await earlyRepaymentButton(page).click();
        await increaseField(page).fill("100");
        await addPayment(page, "20000", "60");
        await addPayment(page, "15000", "120");
        await paymentButton(page, 1).click();
        await expectOpened(paymentButton(page, 1));
        await tableButton(page).click();
        await expectOpened(tableButton(page));
        await expectSimulated(page);

        await simulationSwitch(page).click();

        await expect(gain(page)).toHaveCount(0);
        await expect(simulationZone(page).getByRole("textbox")).toHaveCount(0);
        await expectLoanAlone(page);

        await simulationSwitch(page).click();

        await expect(increaseField(page)).toHaveValue("100");
        await expect(amountField(page, 1)).toHaveValue("20000");
        await expect(numberField(page, 2)).toHaveValue("120");
        for (const rank of [1, 2]) {
            // oxlint-disable-next-line no-await-in-loop -- one payment after the other
            await expect(paymentButton(page, rank)).toHaveAttribute("aria-expanded", "true");
        }
        await expectSimulated(page);
    });

    test("a wrong field replaces the gain by a link to it, and off shows the loan alone too", async ({ page }) => {
        await earlyRepaymentButton(page).click();
        await addPayment(page, "20000", "60");
        await tableButton(page).click();
        await numberField(page, 1).fill("320");
        const alert = results(page).getByRole("group", { name: "Résultat non calculé" });
        await expectLoanAlone(page);

        await alert.getByRole("link", { name: "Versement 1 : mensualité n°" }).click();
        await expect(numberField(page, 1)).toBeFocused();
        await expect(page).toHaveURL(/\?ecran=remboursements$/);

        await simulationSwitch(page).click();

        await expect(alert).toHaveCount(0);
        await expectLoanAlone(page);
        await simulationSwitch(page).click();
        await expect(numberField(page, 1)).toHaveValue("320");
        await expect(alert).toBeVisible();
    });
});

test.describe("what screen readers get from the switch", () => {
    test("one message stays in the page, and says the state and the result at each change", async ({ page }) => {
        await openDetail(page);
        const status = page.getByRole("status");
        await expect(status).toHaveText(/^Simulation désactivée\. Vous rembourserez\s273\s000\s€\.$/);
        // The same element: a screen reader does not read a message that arrives with its text.
        const element = await status.elementHandle();

        await simulationSwitch(page).click();
        await expect(status).toContainText("Aucun remboursement anticipé compté.");
        await increaseField(page).fill("100");
        await expect(status).toHaveText(/^Votre prêt finit 3 ans et 7 mois plus tôt, économie finale : 15\s040\s€\.$/);
        await simulationSwitch(page).click();

        await expect(status).toHaveText(/^Simulation désactivée\./);
        await expect(status).toHaveCount(1);
        expect(await element?.evaluate((node) => node.isConnected)).toBe(true);
    });
});

test.describe("the entries do not move while the user types", () => {
    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, the increase keeps its place on the screen when the result comes, and when it goes`, async ({ page }) => {
            await page.setViewportSize({ width, height: 700 });
            await earlyRepaymentButton(page).click();
            await increaseField(page).focus();
            const { y } = await box(increaseField(page));

            await page.keyboard.type("1");
            await expect(costsZone(page).getByRole("table")).toHaveCount(2);
            await expect.poll(async () => Math.abs((await box(increaseField(page))).y - y)).toBeLessThanOrEqual(1);

            await page.keyboard.press("Backspace");
            await expect(costsZone(page).getByRole("table")).toHaveCount(0);
            await expect.poll(async () => Math.abs((await box(increaseField(page))).y - y)).toBeLessThanOrEqual(1);
        });
    }
});

test.describe("layout of the zone", () => {
    for (const [width, place] of [
        [1280, "at the right of the entries"],
        [768, "under the entries"],
        [320, "under the entries"],
    ] as const) {
        test(`at ${width} px, “Ce que vous gagnez” is ${place}, and off, the zone is white on all the width`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await openDetail(page);
            const zone = simulationZone(page).locator("> div");
            await expect(zone).toHaveCount(1);
            await expect(zone).toHaveCSS("background-color", WHITE);
            expect((await box(zone)).width).toBe(width);

            await simulationSwitch(page).click();

            const [entries, panel] = await Promise.all([box(zone.first()), box(results(page))]);
            if (width === 1280) {
                expect(panel.y).toBeCloseTo(entries.y, 0);
                expect(panel.x).toBeCloseTo(entries.x + entries.width, 0);
            } else {
                expect(panel.x).toBeCloseTo(entries.x, 0);
                expect(panel.y).toBeCloseTo(entries.y + entries.height, 0);
            }
        });
    }
});
