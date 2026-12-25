import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    COLORS,
    header,
    footer,
    results,
    field,
    simulationSwitch,
    detailButton,
    earlyRepaymentButton,
    addButton,
    payment,
    addPayment,
    tableButton,
    openDetail,
    openSimulation,
    openSection,
    box,
} from "./helpers";

test.beforeEach(async ({ page }) => {
    await page.goto("./");
});

test.describe("buttons", () => {
    test("a filled button takes the color of the result, and goes down by 1 px when pressed", async ({ page }) => {
        const button = detailButton(page);
        await button.hover();

        await expect(button).toHaveCSS("background-color", COLORS.result);

        await page.mouse.down();
        await expect(button).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 1)");
    });

    test("an outlined button takes the soft background, on the panel too", async ({ page }) => {
        const onPanel = earlyRepaymentButton(page);
        await expect(onPanel).toHaveCSS("background-color", COLORS.white);
        await onPanel.hover();

        await expect(onPanel).toHaveCSS("background-color", COLORS.soft);

        await openSimulation(page);
        await addButton(page).hover();
        await expect(addButton(page)).toHaveCSS("background-color", COLORS.soft);
    });

    test("a button that removes an entry takes the red background", async ({ page }) => {
        await openSimulation(page);
        await addPayment(page, "10000", "60");
        const remove = payment(page, 1).getByRole("button", { name: /^Supprimer ce versement/ });
        await remove.hover();

        await expect(remove).toHaveCSS("background-color", COLORS.errorBackground);
    });
});

test.describe("links", () => {
    // A text link: its line thickens and takes the color of the result, without moving the text.
    const expectLinkHover = async (link: Locator, color: string) => {
        await link.scrollIntoViewIfNeeded();
        // The pointer can be on the link after an earlier click.
        await link.page().mouse.move(0, 0);
        await expect(link).not.toHaveCSS("text-decoration-thickness", "3px");
        const size = async () => {
            const { width, height } = await box(link);
            return [width, height];
        };
        const before = await size();
        await link.hover();

        await expect(link).toHaveCSS("text-decoration-thickness", "3px");
        await expect(link).toHaveCSS("text-decoration-line", "underline");
        await expect(link).toHaveCSS("color", color);
        expect(await size()).toEqual(before);
    };

    test("a link of the header, an external link, the link back and the button that restores a value", async ({ page }) => {
        await expectLinkHover(header(page).getByRole("link", { name: /^(Comment c’est calculé|Le calcul)$/ }), COLORS.result);

        await openSection(page, "Assurance emprunteur");
        await expectLinkHover(page.getByRole("link", { name: /^En savoir plus sur l’assurance/ }), COLORS.result);

        await openSimulation(page);
        await expectLinkHover(page.getByRole("link", { name: "Modifier ce prêt" }), COLORS.result);

        await addPayment(page, "10000", "60");
        await payment(page, 1).getByRole("textbox", { name: "Indemnités de remboursement anticipé", exact: true }).fill("1");
        await expectLinkHover(payment(page, 1).getByRole("button", { name: /^Remettre/ }), COLORS.result);
    });

    test("the logo takes the color of the result and a line", async ({ page }) => {
        const logo = header(page).getByRole("link", { name: "Prêt immo" });
        await expect(logo).toHaveCSS("text-decoration-line", "none");
        await logo.hover();

        await expect(logo).toHaveCSS("color", COLORS.result);
        await expect(logo).toHaveCSS("text-decoration-line", "underline");
    });

    test("a red link to a field to correct stays red: only its line thickens", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("");

        await expectLinkHover(results(page).getByRole("link", { name: "Taux d’intérêt" }), COLORS.error);
    });

    test("on the green background of the footer, a link stays white: only its line thickens", async ({ page }) => {
        await expectLinkHover(footer(page).getByRole("link", { name: "Mentions légales" }), COLORS.white);
        await expectLinkHover(footer(page).getByRole("link", { name: /^TAEG/ }), COLORS.white);
    });

    test("the link that skips to the content, when the keyboard shows it", async ({ page }) => {
        await page.keyboard.press("Tab");

        await expectLinkHover(page.getByRole("link", { name: "Aller au contenu" }), COLORS.result);
    });
});

test.describe("fields and lists", () => {
    test("a field takes a border in ink, and a field in error keeps its red border", async ({ page }) => {
        const income = field(page, "Revenu mensuel");
        await expect(income).toHaveCSS("border-color", COLORS.fieldBorder);
        await income.hover();
        await expect(income).toHaveCSS("border-color", COLORS.ink);

        const rate = field(page, "Taux d’intérêt");
        await rate.fill("");
        await rate.blur();
        await rate.hover();
        await expect(rate).toHaveCSS("border-color", COLORS.error);
        // The border of an error does not fade in from another color.
        await page.waitForTimeout(200);
        await expect(rate).toHaveCSS("border-color", COLORS.error);
    });

    test("a list takes a border in ink", async ({ page }) => {
        await openSimulation(page);
        const month = page.getByRole("combobox", { name: "Mois", exact: true });
        await expect(month).toHaveCSS("border-color", COLORS.fieldBorder);
        await month.hover();

        await expect(month).toHaveCSS("border-color", COLORS.ink);
    });
});

test.describe("choices", () => {
    test("a tile that is not chosen takes the soft background and a frame in ink, and the chosen one does not change", async ({ page }) => {
        const tile = (name: string) => page.locator("label", { has: page.getByRole("radio", { name, exact: true }) });
        await openSection(page, "Assurance emprunteur");
        const other = tile("le taux annuel");
        await expect(other).toHaveCSS("background-color", COLORS.white);
        await other.hover();

        await expect(other).toHaveCSS("background-color", COLORS.ground);
        await expect(other).toHaveCSS("border-color", COLORS.ink);

        const chosen = tile("la prime mensuelle");
        await chosen.hover();
        await expect(other).toHaveCSS("background-color", COLORS.white);
        await expect(chosen).toHaveCSS("border-color", COLORS.action);
        await expect(chosen).toHaveCSS("background-color", COLORS.ground);
    });

    test("an option of the display bar that is not chosen is green and underlined, and the chosen one does not change", async ({ page }) => {
        await detailButton(page).click();
        await tableButton(page).click();
        const radio = (name: string) => page.getByRole("radio", { name, exact: true });
        const label = (name: string) => page.locator("label", { hasText: new RegExp(`^${name}$`) });
        await expect(label("mois par mois")).toHaveCSS("color", COLORS.ink);
        await radio("mois par mois").hover();

        await expect(label("mois par mois")).toHaveCSS("color", COLORS.action);
        await expect(label("mois par mois")).toHaveCSS("text-decoration-line", "underline");

        await radio("par année").hover();
        await expect(label("mois par mois")).toHaveCSS("text-decoration-line", "none");
        await expect(label("par année")).toHaveCSS("color", COLORS.white);
        await expect(label("par année")).toHaveCSS("text-decoration-line", "none");
    });
});

test.describe("links of the menu", () => {
    test("a link takes a gray line of 4 px, and the current page keeps its green line", async ({ page }) => {
        const menu = header(page).getByRole("navigation", { name: "Que voulez-vous calculer ?" });
        const other = menu.getByRole("link", { name: "Un montant précis" });
        await other.hover();

        await expect(other).toHaveCSS("border-bottom-color", COLORS.fieldBorder);
        await expect(other).toHaveCSS("border-bottom-width", "4px");

        const current = menu.getByRole("link", { name: "Ma capacité maximale" });
        await current.hover();
        await expect(current).toHaveCSS("border-bottom-color", COLORS.action);
    });
});

test.describe("the card of the purchase", () => {
    const table = (page: Page) => results(page).getByRole("table", { name: "Carte de l’apport et de la durée" });

    test.beforeEach(async ({ page }) => {
        await page.goto("./?objectif=achat");
    });

    test("a cell takes a frame of 1 px in ink, the chosen one keeps its 3 px, and a cell not computed does not react", async ({ page }) => {
        const other = table(page).locator("tbody td button[aria-pressed='false']").first();
        await expect(other).toHaveCSS("box-shadow", "none");
        await other.hover();

        await expect(other).toHaveCSS("box-shadow", `${COLORS.ink} 0px 0px 0px 1px inset`);

        const chosen = table(page).getByRole("button", { pressed: true });
        await chosen.hover();
        await expect(chosen).toHaveCSS("box-shadow", `${COLORS.ink} 0px 0px 0px 3px inset`);

        const empty = table(page).locator("tbody td", { hasText: "non calculé" }).first();
        const style = () =>
            empty.evaluate((cell) => [getComputedStyle(cell).boxShadow, getComputedStyle(cell).borderColor, getComputedStyle(cell).backgroundColor]);
        const rest = await style();
        await empty.hover();
        expect(await style()).toEqual(rest);
    });

    test("a field of the card takes a line in ink, and a field in error keeps its red line", async ({ page }) => {
        const rate = field(page, "Taux d’intérêt sur 20 ans, en % par an");
        await expect(rate).toHaveCSS("border-bottom-color", COLORS.fieldBorder);
        await rate.hover();
        await expect(rate).toHaveCSS("border-bottom-color", COLORS.ink);
        await expect(rate).toHaveCSS("border-bottom-width", "2px");
        await expect(rate).toHaveCSS("border-top-width", "0px");

        await rate.fill("");
        await rate.blur();
        await rate.hover();
        await expect(rate).toHaveAttribute("aria-invalid", "true");
        await page.waitForTimeout(200);
        await expect(rate).toHaveCSS("border-bottom-color", COLORS.error);
    });
});

test.describe("on a touch screen", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test("an element keeps its look at rest under the :hover that a browser leaves after a touch", async ({ page }) => {
        expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(false);
        const isHovered = (target: Locator) => target.evaluate((element) => element.matches(":hover"));

        const filled = detailButton(page);
        await filled.hover();
        expect(await isHovered(filled)).toBe(true);
        await page.waitForTimeout(200);
        await expect(filled).toHaveCSS("background-color", COLORS.action);

        const outlined = earlyRepaymentButton(page);
        await outlined.hover();
        expect(await isHovered(outlined)).toBe(true);
        await page.waitForTimeout(200);
        await expect(outlined).toHaveCSS("background-color", COLORS.white);

        const link = footer(page).getByRole("link", { name: "Mentions légales" });
        await link.hover();
        expect(await isHovered(link)).toBe(true);
        await expect(link).not.toHaveCSS("text-decoration-thickness", "3px");
    });
});

test("the switch of the simulation takes the soft background, or the color of the result when it is on", async ({ page }) => {
    await openDetail(page);
    const track = simulationSwitch(page).locator("xpath=following-sibling::*[contains(@class, 'track')]");

    await simulationSwitch(page).hover();
    await expect(track).toHaveCSS("background-color", COLORS.soft);

    await simulationSwitch(page).click();
    await expect(track).toHaveCSS("background-color", COLORS.result);
    await expect(track).toHaveCSS("border-top-color", COLORS.result);
});

test("in forced colors, the hover keeps the colors of the system on the switch", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await openDetail(page);
    const track = simulationSwitch(page).locator("xpath=following-sibling::*[contains(@class, 'track')]");
    const atRest = await track.evaluate((element) => getComputedStyle(element).backgroundColor);

    await simulationSwitch(page).hover();
    // The transition of Mantine lasts 150 ms.
    await page.waitForTimeout(300);
    await expect(track).toHaveCSS("background-color", atRest);
});
