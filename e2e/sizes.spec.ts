import { expect, test, type Locator, type Page } from "@playwright/test";

import { addButton, addPayment, costsTable, detailButton, detailTitle, earlyRepaymentButton, openDetail, payment, results, tableButton } from "./helpers";

const INK = "rgb(20, 32, 30)";

const expectColumnTitle = async (target: Locator) => {
    await expect(target).toHaveCSS("border-bottom-width", "2px");
    await expect(target).toHaveCSS("border-bottom-style", "solid");
    await expect(target).toHaveCSS("border-bottom-color", INK);
    await expect(target).toHaveCSS("font-weight", "700");
};

const simulate = async (page: Page) => {
    await earlyRepaymentButton(page).click();
    await expect(detailTitle(page)).toBeVisible();
    await addPayment(page, "20000", "60");
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
});

test.describe("buttons", () => {
    test("the buttons of a payment have the text and the side padding of the other buttons", async ({ page }) => {
        const expectSize = async (button: Locator) => {
            await expect(button).toHaveCSS("font-size", "16px");
            await expect(button).toHaveCSS("padding-left", "20px");
            await expect(button).toHaveCSS("padding-right", "20px");
            await expect(button).toHaveCSS("min-height", "48px");
        };
        await expectSize(detailButton(page));
        await simulate(page);

        await expectSize(addButton(page));
        await expectSize(payment(page, 1).getByRole("button", { name: /^Supprimer ce versement/ }));
    });
});

test.describe("column titles", () => {
    test("of the amortization table have a line in ink of 2 px, which stays with the header over the rows", async ({ page }) => {
        await openDetail(page);
        await tableButton(page).click();
        const headers = page.getByRole("table", { name: "Tableau d’amortissement" }).locator("thead th");

        await expect(headers).toHaveCount(5);
        for (const title of await headers.all()) {
            // oxlint-disable-next-line no-await-in-loop -- one header after the other
            await expectColumnTitle(title);
            // The line is a border of the cell that sticks to the screen: it moves with it.
            // oxlint-disable-next-line no-await-in-loop
            await expect(title).toHaveCSS("position", "sticky");
        }
    });

    test("of the costs with a simulation", async ({ page }) => {
        await simulate(page);

        for (const title of await costsTable(page, "Ce que vous remboursez").getByRole("columnheader").all()) {
            // oxlint-disable-next-line no-await-in-loop -- one header after the other
            await expectColumnTitle(title);
        }
    });

    test("of the card of the purchase, on two lines", async ({ page }) => {
        await page.getByRole("link", { name: /^Financer un achat/ }).click();
        const lines = results(page).getByRole("table", { name: "Carte de l’apport et de la durée" }).locator("thead tr");
        const durations = lines.first().getByRole("columnheader", { name: /^\d+\sans$/ });

        await expect(durations).toHaveCount(3);
        for (const title of await durations.all()) {
            // oxlint-disable-next-line no-await-in-loop -- one header after the other
            await expectColumnTitle(title);
        }
        for (const cell of await lines.locator("th, td").all()) {
            // oxlint-disable-next-line no-await-in-loop -- one cell after the other
            await expect(cell).toHaveCSS("border-bottom-color", INK);
            // oxlint-disable-next-line no-await-in-loop
            await expect(cell).toHaveCSS("border-bottom-width", "2px");
        }
        await expect(lines.last().locator("th")).toHaveCSS("font-weight", "600");
    });
});
