import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    addFinancedGuarantee,
    box,
    chooseInsuranceRate,
    clippedElements,
    compareButton,
    costsZone,
    detailButton,
    doubleTextSize,
    earlyRepaymentButton,
    field,
    header,
    horizontalOverflow,
    openSection,
    purchaseTable as table,
    rate,
    reminder,
    results,
    section,
    selectedCell as selected,
} from "./helpers";

const WIDTHS = [320, 768, 1280];
const TITLE = "Comment financer votre achat ?";
const TAB_TITLE = "Comment financer votre achat\u00A0? – Prêt immo";

// The amounts of the screen have no-break spaces: a space of the text matches any of them.
const spaced = (text: string, { isStart = true } = {}) => new RegExp(`${isStart ? "^" : ""}${text.replace(/[.?*+()|[\]\\]/g, "\\$&").replace(/ /g, "\\s")}`);

const objectives = (page: Page) => header(page).getByRole("navigation", { name: "Que voulez-vous calculer ?" });
const objectiveLink = (page: Page, name: RegExp) => objectives(page).getByRole("link", { name });
const purchaseLink = (page: Page) => objectiveLink(page, /^(Financer un achat|Achat)$/);
const amountLink = (page: Page) => objectiveLink(page, /^(Un montant précis|Montant)$/);
const capacityLink = (page: Page) => objectiveLink(page, /^(Ma capacité maximale|Capacité)$/);

const zone = (page: Page) => results(page).getByRole("region", { name: "Carte de l’apport et de la durée" });
// The rows of the steps, then the free row.
const rows = (page: Page) => table(page).locator("tbody tr");
const rowHeaders = (page: Page) => rows(page).locator("th");
// The button of a cell, by the start of its name: “40 000 € d’apport, 20 ans”.
const cell = (page: Page, name: string) => table(page).getByRole("button", { name: spaced(name) });
const otherRate = (page: Page) => field(page, "Taux d’intérêt sur l’autre durée, en % par an");
const otherDuration = (page: Page) => field(page, "Autre durée");
const otherContribution = (page: Page) => field(page, "Autre apport");
const alert = (page: Page) => results(page).getByRole("group", { name: /^Résultat non calculé/ });
const legend = (page: Page) => results(page).getByText("Plus la case est foncée, plus vous payez d’intérêts.");
// The box over the card about a very high rate, by its title.
const highRates = (page: Page, durations = /.*/) => results(page).getByRole("group", { name: new RegExp(`^Taux très élevé ${durations.source}$`) });

// The summary of the selected setting, under the legend.
const summary = (page: Page) => results(page).getByRole("region", { name: "Réglage choisi" });
// The list under a title of level 3 of the summary.
const block = (page: Page, name: "Votre épargne" | "Votre prêt") => summary(page).getByRole("heading", { level: 3, name, exact: true }).locator("xpath=..");
// A line of its lists: the amount of a label.
const amountOf = (page: Page, label: string) =>
    summary(page)
        .locator("dl > div")
        .filter({ has: page.locator("dt", { hasText: new RegExp(`^${label}`) }) })
        .locator("dd");
// The data of the example of the issue: an income of 3 600 € and 1 000 € of application fee.
const fillExample = async (page: Page) => {
    await field(page, "Revenu mensuel").fill("3600");
    await openSection(page, "Frais de dossier et de courtage");
    await field(page, "Frais de dossier et de courtage").fill("1000");
};

// The text that the screen shows, without the texts for screen readers, which take 1 px.
const shownText = (target: Locator) =>
    target.evaluate((root) => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let text = "";
        while (walker.nextNode()) {
            let element = walker.currentNode.parentElement!;
            let isShown = true;
            while (element !== root) {
                if (element.getBoundingClientRect().width <= 1) isShown = false;
                element = element.parentElement!;
            }
            if (isShown) text += walker.currentNode.textContent;
        }
        return text.replace(/\s+/g, " ").trim();
    });

// The shown texts of the cells that go out of their button, inside its padding: two neighbors would touch.
const overflowingAmounts = (target: Locator) =>
    target.evaluate((root) =>
        [...root.querySelectorAll("tbody td button")].flatMap((button) => {
            const style = getComputedStyle(button);
            const bounds = button.getBoundingClientRect();
            const start = bounds.left + parseFloat(style.paddingLeft);
            const end = bounds.right - parseFloat(style.paddingRight);
            const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
            const overflowing: string[] = [];
            while (walker.nextNode()) {
                // The texts for screen readers take 1 px.
                let element = walker.currentNode.parentElement!;
                let isShown = true;
                while (element !== button) {
                    if (element.getBoundingClientRect().width <= 1) isShown = false;
                    element = element.parentElement!;
                }
                if (!isShown) continue;
                const range = document.createRange();
                range.selectNodeContents(walker.currentNode);
                const isOut = [...range.getClientRects()].some((rect) => rect.left < start - 0.1 || rect.right > end + 0.1);
                if (isOut) overflowing.push(walker.currentNode.textContent!);
            }
            return overflowing;
        })
    );

const fillFreeSetting = async (page: Page) => {
    await otherContribution(page).fill("42500");
    await otherDuration(page).fill("22");
    await otherRate(page).fill("3,30");
};

const gotoPurchase = async (page: Page, width = 1280) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./?objectif=achat");
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
};

test.describe("objective in the header", () => {
    test("?objectif=achat opens the purchase, with its title of page and of tab", async ({ page }) => {
        await gotoPurchase(page);

        await expect(purchaseLink(page)).toHaveAttribute("aria-current", "page");
        await expect(purchaseLink(page)).toHaveAttribute("href", /\?objectif=achat$/);
        await expect(page).toHaveTitle(TAB_TITLE);
        expect(await page.title()).toBe(TAB_TITLE);
        await expect(results(page).getByRole("heading", { level: 2, name: "Comparez votre apport et la durée" })).toBeVisible();
    });

    for (const [width, names] of [
        [320, ["Capacité", "Montant", "Achat"]],
        [768, ["Ma capacité maximale", "Un montant précis", "Financer un achat"]],
    ] as const) {
        for (const [name, path] of [
            ["the purchase", "./?objectif=achat"],
            ["the capacity", "./"],
            ["the legal notice", "mentions-legales.html"],
        ] as const) {
            test(`at ${width} px, the three objectives are tabs on a second line on ${name}`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await page.goto(path);

                await expect(objectives(page).getByRole("link")).toHaveText([...names], { useInnerText: true });
                const logo = await box(header(page).getByRole("link", { name: "Prêt immo" }));
                const boxes = await Promise.all((await objectives(page).getByRole("link").all()).map(async (link) => box(link)));
                for (const { y, width: linkWidth, height } of boxes) {
                    expect(y).toBeGreaterThanOrEqual(logo.y + logo.height);
                    expect(y).toBe(boxes[0].y);
                    expect(linkWidth).toBeCloseTo(boxes[0].width, 0);
                    expect(height).toBeGreaterThanOrEqual(44);
                }
                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            });
        }
    }

    for (const width of [992, 1280]) {
        test(`at ${width} px, the header stays on one line`, async ({ page }) => {
            await gotoPurchase(page, width);

            expect((await box(header(page))).height).toBeLessThanOrEqual(65);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }

    test("the common fields keep their value from an objective to another, and Back restores the purchase", async ({ page }) => {
        await gotoPurchase(page);
        await field(page, "Prix du bien").fill("250000");
        await field(page, "Revenu mensuel").fill("3600");
        await field(page, "Crédits en cours").fill("100");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");
        await rate(page, 20).fill("3,5");
        await fillFreeSetting(page);
        await cell(page, "40 000 € d’apport, 15 ans").click();

        await amountLink(page).click();
        await expect(field(page, "Revenu mensuel")).toHaveValue("3600");
        await expect(field(page, "Crédits en cours")).toHaveValue("100");
        await expect(section(page, "Frais de dossier et de courtage")).toHaveAccessibleName(spaced("Frais de dossier et de courtage 1 000 €"));
        await capacityLink(page).click();
        await expect(field(page, "Revenu mensuel")).toHaveValue("3600");

        await page.goBack();
        await page.goBack();
        await expect(page).toHaveURL(/\?objectif=achat$/);
        await expect(field(page, "Prix du bien")).toHaveValue("250000");
        await expect(rate(page, 20)).toHaveValue("3,5");
        await expect(otherContribution(page)).toHaveValue("42500");
        await expect(otherDuration(page)).toHaveValue("22");
        await expect(otherRate(page)).toHaveValue(/^3,30?$/);
        await expect(selected(page)).toHaveAccessibleName(spaced("40 000 € d’apport, 15 ans"));
    });
});

test.describe("form of the purchase", () => {
    test.beforeEach(async ({ page }) => {
        await gotoPurchase(page);
    });

    test("three sections, in order, without a duration or a rate", async ({ page }) => {
        const form = page.locator("form");

        await expect(form.getByRole("heading", { level: 2 })).toHaveText(["Votre achat", "Vos revenus", "Pour affiner"]);
        const labels = await form.locator("label").allInnerTexts();
        expect(labels.map((label) => label.replace(/\s*\*$/, "").trim()).slice(0, 5)).toEqual([
            "Prix du bien",
            "Frais d’achat",
            "Apport disponible",
            "Revenu mensuel",
            "Crédits en cours",
        ]);
        for (const name of ["Assurance emprunteur", "Garantie", "Frais de dossier et de courtage"]) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(section(page, name)).toBeVisible();
        }
        await expect(form.getByRole("slider")).toHaveCount(0);
        await expect(form.getByRole("textbox", { name: /Taux d’intérêt/ })).toHaveCount(0);
        await expect(field(page, "Prix du bien")).toHaveAttribute("required");
        await expect(field(page, "Revenu mensuel")).toHaveAttribute("required");
        await expect(field(page, "Frais d’achat")).not.toHaveAttribute("required");
    });

    test("the fields of the purchase start with their value and have their help", async ({ page }) => {
        await expect(field(page, "Prix du bien")).toHaveValue("200000");
        await expect(field(page, "Frais d’achat")).toHaveValue("16000");
        await expect(field(page, "Apport disponible")).toHaveValue("60000");
        await expect(field(page, "Prix du bien")).toHaveAccessibleDescription("€. Le prix affiché, sans les frais.");
        await expect(field(page, "Frais d’achat")).toHaveAccessibleDescription("€. Notaire et taxes.");
        await expect(field(page, "Apport disponible")).toHaveAccessibleDescription("€. L’épargne que vous pouvez mettre dans l’achat.");
    });

    test("the application fee says that it comes out of the kept savings, and not of the installment", async ({ page }) => {
        await openSection(page, "Frais de dossier et de courtage");

        await expect(field(page, "Frais de dossier et de courtage")).toHaveAccessibleDescription(
            "€. Payés au départ, hors prêt : ils ne changent pas la mensualité. Ils sont déduits de votre épargne conservée."
        );
    });

    test("in “Un montant précis”, the application fee says that it enters the TAEG", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await openSection(page, "Frais de dossier et de courtage");

        await expect(field(page, "Frais de dossier et de courtage")).toHaveAccessibleDescription(
            "€. Payés au départ, hors prêt : ils ne changent pas la mensualité. Ils entrent dans le TAEG et le coût total."
        );
    });

    test("a negative value has its message under the field", async ({ page }) => {
        await field(page, "Frais d’achat").fill("-1");
        await field(page, "Apport disponible").fill("-1");

        await expect(field(page, "Frais d’achat")).toHaveAccessibleDescription(/^Les frais d’achat ne peuvent pas être négatifs/);
        await expect(field(page, "Apport disponible")).toHaveAccessibleDescription(/^L’apport disponible ne peut pas être négatif/);
    });

    test("empty purchase fees and contribution count as 0 €", async ({ page }) => {
        await field(page, "Frais d’achat").fill("");
        await field(page, "Apport disponible").fill("");
        await rate(page, 20).fill("3,27");

        await expect(rowHeaders(page).first()).toHaveText(spaced("0 €"));
        await expect(alert(page)).toHaveCount(0);
        await expect(cell(page, "0 € d’apport, 20 ans")).toHaveAccessibleName(spaced("0 € d’apport, 20 ans : 1 136,42 € par mois"));
    });
});

test.describe("card", () => {
    test.beforeEach(async ({ page }) => {
        await gotoPurchase(page);
    });

    test("has the durations, the pre-filled rates with their month and source, and the steps of the contribution", async ({ page }) => {
        await expect(table(page).locator("thead tr").first().locator("th")).toHaveText(["Apport utilisé", "15 ans", "20 ans", "25 ans", /Autre durée/]);
        await expect(rate(page, 15)).toHaveValue("3,44");
        await expect(rate(page, 20)).toHaveValue("3,69");
        await expect(rate(page, 25)).toHaveValue("3,72");
        await expect(otherRate(page)).toHaveValue("");
        await expect(otherDuration(page)).toHaveValue("");
        await expect(otherContribution(page)).toHaveValue("");

        await expect(rowHeaders(page)).toHaveText([
            ...["60 000 €", "50 000 €", "40 000 €", "30 000 €", "20 000 €", "10 000 €", "0 €"].map((amount) => spaced(amount)),
            /Autre apport/,
        ]);
        await expect(results(page).getByText(/Par défaut, ce sont les taux moyens de novembre 2026/)).toBeVisible();
        await expect(results(page).getByRole("link", { name: /^Observatoire Crédit Logement\/CSA/ })).toHaveAttribute("href", /novembre2026\.pdf$/);
        await expect(page.getByRole("contentinfo").getByRole("link", { name: /^Taux moyens \(Observatoire Crédit Logement\/CSA\)/ })).toBeVisible();
    });

    test("the three rates are mandatory, and the free fields are not", async ({ page }) => {
        await expect(table(page).getByRole("rowheader", { name: /^Taux/ })).toHaveText(/^Taux \*/);
        for (const years of [15, 20, 25]) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(rate(page, years)).toHaveAttribute("required");
        }
        for (const free of [otherRate(page), otherDuration(page), otherContribution(page)]) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(free).not.toHaveAttribute("required");
        }
    });

    test("the limits of the free fields are over the card, before any error, and are read with the fields", async ({ page }) => {
        const durationRange = results(page).getByText(spaced("« Autre durée » : de 1 à 25 ans."));
        const contributionRange = results(page).getByText(spaced("« Autre apport » : 60 000 € au plus."));

        await expect(durationRange).toBeVisible();
        await expect(contributionRange).toBeVisible();
        expect((await box(contributionRange)).y).toBeLessThan((await box(table(page))).y);
        await expect(otherDuration(page)).toHaveAccessibleDescription(spaced("ans. « Autre durée » : de 1 à 25 ans."));
        await expect(otherContribution(page)).toHaveAccessibleDescription(spaced("€. « Autre apport » : 60 000 € au plus."));

        await field(page, "Apport disponible").fill("30000");
        await expect(otherContribution(page)).toHaveAccessibleDescription(spaced("€. « Autre apport » : 30 000 € au plus."));

        // Without the price, the maximum is not known.
        await field(page, "Prix du bien").fill("");
        await expect(durationRange).toBeVisible();
        await expect(results(page).getByText(/« Autre apport » :/)).toHaveCount(0);
        await expect(otherContribution(page)).toHaveAccessibleDescription("€.");
    });

    test("a cell gives the installment and the interest: 1 000,05 € for 40 000 € over 20 years", async ({ page }) => {
        await rate(page, 20).fill("3,27");
        const target = cell(page, "40 000 € d’apport, 20 ans");

        await expect(target).toHaveAccessibleName(spaced("40 000 € d’apport, 20 ans : 1 000,05 € par mois, 64 012 € d’intérêts"));
        expect(await shownText(target)).toBe("1 000,05 €64 012 €");
    });

    test("the free row and column give a free setting: 42 500 € over 22 years at 3,30 %", async ({ page }) => {
        await fillFreeSetting(page);

        await expect(cell(page, "42 500 € d’apport, 22 ans")).toHaveAccessibleName(
            spaced("42 500 € d’apport, 22 ans à 3,30 % : 925,24 € par mois, 70 763 € d’intérêts")
        );
        await expect(cell(page, "40 000 € d’apport, 22 ans")).toHaveAccessibleName(spaced("40 000 € d’apport, 22 ans à 3,30 % : 938,57 € par mois"));
    });

    test("the headers of the free row and column are on white", async ({ page }) => {
        const white = "rgb(255, 255, 255)";

        await expect(rowHeaders(page).last()).toHaveCSS("background-color", white);
        await expect(table(page).locator("thead tr").first().locator("th").last()).toHaveCSS("background-color", white);
    });

    test("an empty field of the free row or column gives dashes, without a message", async ({ page }) => {
        await otherDuration(page).fill("22");

        await expect(rows(page).last().locator("td")).toHaveText([/—/, /—/, /—/, /—/]);
        await expect(rows(page).first().locator("td").last()).toHaveText(/—/);
        await expect(rows(page).first().getByRole("button")).toHaveCount(3);
        await expect(alert(page)).toHaveCount(0);
    });

    test("the shade follows the interest, and the legend says it", async ({ page }) => {
        // An income of 3 600 € keeps these cells under 35 %.
        await field(page, "Revenu mensuel").fill("3600");

        await expect(cell(page, "0 € d’apport, 25 ans")).toHaveCSS("background-color", "rgb(96, 161, 147)");
        await expect(cell(page, "40 000 € d’apport, 20 ans")).toHaveCSS("background-color", "rgb(143, 186, 177)");
        await expect(legend(page)).toBeVisible();
        const swatches = legend(page).locator("[aria-hidden] > span");
        await expect(swatches).toHaveCount(5);
        for (const [shade, color] of ["230, 240, 237", "201, 222, 217", "172, 204, 197", "143, 186, 177", "96, 161, 147"].entries()) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(swatches.nth(shade)).toHaveCSS("background-color", `rgb(${color})`);
        }
        await expect(results(page).getByText(spaced("Plus de 35 % d’endettement"), { exact: false }).last()).toBeVisible();
    });

    test("a cell over the limit of 35 % is hatched, without a shade, and says it", async ({ page }) => {
        await field(page, "Revenu mensuel").fill("3600");
        await field(page, "Apport disponible").fill("30000");
        await rate(page, 15).fill("3,14");

        const target = cell(page, "30 000 € d’apport, 15 ans");
        await expect(target).toHaveAccessibleName(spaced("30 000 € d’apport, 15 ans : 1 297,04 € par mois, "));
        await expect(target).toHaveAccessibleName(/plus de 35\s% d’endettement$/);
        const [background, stripe] = ["rgb(255, 244, 220)", "rgb(236, 210, 154)"];
        await expect(target).toHaveCSS(
            "background-image",
            // The dark corner is what the eye sees: the hatching alone has too little contrast.
            `linear-gradient(225deg, rgb(122, 75, 0) 0px, rgb(122, 75, 0) 9px, rgba(0, 0, 0, 0) 9px), repeating-linear-gradient(45deg, ${background} 0px, ${background} 7px, ${stripe} 7px, ${stripe} 10px)`
        );
        await expect(legend(page).locator("xpath=following-sibling::*/span")).toHaveCSS("background-image", /^linear-gradient\(225deg, rgb\(122, 75, 0\)/);
        await expect(legend(page).locator("xpath=following-sibling::*/span")).toHaveCSS("border-color", stripe);
        await expect(cell(page, "30 000 € d’apport, 25 ans")).toHaveCSS("background-image", "none");
    });

    test("a cell without a loan says “Aucun emprunt”, without shade or hatching", async ({ page }) => {
        await field(page, "Apport disponible").fill("230000");
        await field(page, "Crédits en cours").fill("2000");

        const target = cell(page, "216 000 € d’apport, 20 ans");
        expect(await shownText(target)).toBe("Aucun emprunt");
        await expect(target).toHaveAccessibleName(spaced("216 000 € d’apport, 20 ans : Aucun emprunt nécessaire"));
        await expect(target).toHaveCSS("background-image", "none");
        await expect(target).toHaveCSS("background-color", "rgb(255, 255, 255)");
    });

    test("a rate above 10 % gives a warning over the card that names its duration, and the calculation goes on", async ({ page }) => {
        await rate(page, 25).fill("12");

        const warning = highRates(page, /sur 25 ans/);
        await expect(warning).toContainText(/Vérifiez votre saisie\.$/);
        await expect(rate(page, 25)).toHaveAccessibleDescription(/Ce taux est très élevé\. Vérifiez votre saisie\./);
        await expect(rate(page, 20)).not.toHaveAccessibleDescription(/très élevé/);
        await expect(warning.locator("svg.tabler-icon-alert-circle")).toHaveAttribute("aria-hidden", "true");
        await expect(warning).toHaveCSS("border-top-color", "rgb(122, 75, 0)");
        await expect(warning).toHaveCSS("background-color", "rgb(255, 244, 220)");
        expect((await box(warning)).y).toBeLessThan((await box(table(page))).y);
        await expect(cell(page, "40 000 € d’apport, 25 ans")).toBeVisible();
        await expect(page.getByRole("status")).toHaveText(/Taux très élevé sur 25 ans\. Vérifiez votre saisie\.$/);
    });

    test("names every duration with a very high rate, the free column included", async ({ page }) => {
        await rate(page, 20).fill("11");
        await rate(page, 25).fill("12");
        await expect(highRates(page, /sur 20 ans et sur 25 ans/)).toBeVisible();

        await otherRate(page).fill("15");
        await expect(highRates(page, /sur 20 ans et sur 25 ans et sur l’autre durée/)).toBeVisible();
        await expect(results(page).getByRole("group", { name: /^Taux très élevé/ })).toHaveCount(1);
    });
});

test.describe("selection", () => {
    test.beforeEach(async ({ page }) => {
        await gotoPurchase(page);
    });

    test("is the first row over 20 years at the start, and follows a click and the keyboard", async ({ page }) => {
        await expect(selected(page)).toHaveCount(1);
        await expect(selected(page)).toHaveAccessibleName(spaced("60 000 € d’apport, 20 ans"));

        await cell(page, "40 000 € d’apport, 15 ans").click();
        await expect(selected(page)).toHaveAccessibleName(spaced("40 000 € d’apport, 15 ans"));

        await cell(page, "30 000 € d’apport, 25 ans").focus();
        await page.keyboard.press("Enter");
        await expect(selected(page)).toHaveAccessibleName(spaced("30 000 € d’apport, 25 ans"));
        await expect(page.getByRole("status")).toHaveText(spaced("30 000 € d’apport, 25 ans : "));
    });

    test("goes to the first row, in the same column, when its row disappears", async ({ page }) => {
        await cell(page, "40 000 € d’apport, 15 ans").click();

        await field(page, "Apport disponible").fill("35000");

        await expect(selected(page)).toHaveAccessibleName(spaced("35 000 € d’apport, 15 ans"));
    });

    test("goes to the free row when the user types an other contribution, and to the free column for an other duration", async ({ page }) => {
        await otherDuration(page).fill("22");
        await otherRate(page).fill("3,30");
        await cell(page, "40 000 € d’apport, 15 ans").click();

        await otherContribution(page).fill("42500");
        await expect(selected(page)).toHaveAccessibleName(spaced("42 500 € d’apport, 15 ans"));

        await otherDuration(page).fill("21");
        await expect(selected(page)).toHaveAccessibleName(spaced("42 500 € d’apport, 21 ans à 3,30 %"));

        await cell(page, "42 500 € d’apport, 25 ans").click();
        await otherRate(page).fill("3,4");
        await expect(selected(page)).toHaveAccessibleName(spaced("42 500 € d’apport, 21 ans à 3,40 %"));
    });
});

test.describe("errors", () => {
    test.beforeEach(async ({ page }) => {
        await gotoPurchase(page);
    });

    for (const [value, name] of [
        ["", "an empty price"],
        ["0", "a price of 0 €"],
    ]) {
        test(`${name} removes the whole card: a message with a link, and a single row of dashes`, async ({ page }) => {
            await field(page, "Prix du bien").fill(value);

            await expect(field(page, "Prix du bien")).toHaveAccessibleDescription(/^Le prix du bien doit être supérieur à 0/);
            await expect(alert(page)).toContainText("Résultat non calculé");
            await expect(alert(page)).toContainText("Corrigez ce champ pour voir la carte :");
            expect((await box(alert(page))).y).toBeLessThan((await box(table(page))).y);
            await expect(rows(page)).toHaveCount(2);
            await expect(rows(page).locator("td")).toHaveText(Array(8).fill(/—/));
            await expect(table(page).getByRole("button")).toHaveCount(0);
            await expect(rate(page, 20)).toHaveValue("3,69");
            await expect(legend(page)).toHaveCount(0);
            await expect(page.getByRole("status")).toContainText("Résultat non calculé. Champs à corriger : Prix du bien.");

            await alert(page).getByRole("link", { name: "Prix du bien" }).click();
            await expect(field(page, "Prix du bien")).toBeFocused();
        });
    }

    test("an empty rate over 20 years and a negative rate over 25 years remove their columns only", async ({ page }) => {
        await rate(page, 20).fill("");
        await rate(page, 25).fill("-3,35");

        await expect(alert(page)).toContainText("Résultat non calculé pour 20 et 25 ans");
        await expect(alert(page)).toContainText("Corrigez ces taux :");
        await expect(alert(page).getByRole("listitem")).toHaveText([
            "Taux sur 20 ans : veuillez saisir le taux d’intérêt",
            "Taux sur 25 ans : le taux d’intérêt ne peut pas être négatif",
        ]);
        await expect(rate(page, 20)).toHaveAttribute("aria-invalid", "true");
        // The message that the screen shows is the one that is read with the field.
        const line = alert(page).getByRole("listitem").first();
        await expect(rate(page, 20)).toHaveAttribute("aria-describedby", new RegExp(`^${await line.getAttribute("id")} `));
        await expect(rate(page, 20)).toHaveAccessibleDescription("Taux sur 20 ans : veuillez saisir le taux d’intérêt %.");
        await expect(rows(page).first().getByRole("button")).toHaveCount(1);
        await expect(cell(page, "60 000 € d’apport, 15 ans")).toBeVisible();
        await expect(legend(page)).toBeVisible();

        await alert(page).getByRole("link", { name: "Taux sur 25 ans" }).click();
        await expect(rate(page, 25)).toBeFocused();
    });

    test("the free row and column in error name what is missing", async ({ page }) => {
        await otherContribution(page).fill("75000");
        await otherDuration(page).fill("30");
        await otherRate(page).fill("3,30");

        await expect(alert(page)).toContainText("Résultat non calculé pour la colonne « Autre durée » et pour la ligne « Autre apport »");
        await expect(alert(page)).toContainText("Corrigez ces champs :");
        await expect(alert(page).getByRole("listitem")).toHaveText([
            "Autre durée : la durée doit être comprise entre 1 et 25 ans",
            spaced("Autre apport : l’apport ne peut pas dépasser 60 000 €"),
        ]);
        await expect(otherDuration(page)).toHaveAccessibleDescription(
            spaced("Autre durée : la durée doit être comprise entre 1 et 25 ans ans. « Autre durée » : de 1 à 25 ans.")
        );
        await expect(rows(page).last().getByRole("button")).toHaveCount(0);
        await expect(rows(page).first().getByRole("button")).toHaveCount(3);

        await alert(page).getByRole("link", { name: "Autre apport" }).click();
        await expect(otherContribution(page)).toBeFocused();
    });

    test("a negative other contribution and a duration with decimals are errors", async ({ page }) => {
        await otherContribution(page).fill("-1");
        await otherDuration(page).fill("2,5");

        await expect(alert(page).getByRole("listitem")).toHaveText([
            "Autre durée : la durée doit être comprise entre 1 et 25 ans",
            "Autre apport : l’apport ne peut pas être négatif",
        ]);
    });

    test("a field of a closed section has a link that opens it", async ({ page }) => {
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("-5");
        await section(page, "Frais de dossier et de courtage").click();

        await alert(page).getByRole("link", { name: "Frais de dossier et de courtage" }).click();

        await expect(field(page, "Frais de dossier et de courtage")).toBeFocused();
    });
});

test.describe("summary of the selected setting", () => {
    test.beforeEach(async ({ page }) => {
        await gotoPurchase(page);
        await fillExample(page);
    });

    test("says the example of the issue: 1 000,05 € a month for 40 000 € over 20 years", async ({ page }) => {
        await rate(page, 20).fill("3,27");
        await cell(page, "40 000 € d’apport, 20 ans").click();

        await expect(summary(page)).toContainText(spaced("40 000 € d’apport, sur 20 ans au taux de 3,27 %", { isStart: false }));
        await expect(summary(page).getByText("1 000,05 €", { exact: true })).toBeVisible();
        await expect(summary(page).getByText(spaced("Sous la limite de 35 %"))).toBeVisible();
        await expect(amountOf(page, "Taux d’endettement")).toHaveText(spaced("27,8 %"));
        await expect(amountOf(page, "Capital emprunté")).toHaveText(spaced("176 000 €"));
        await expect(amountOf(page, "Coût total")).toHaveText(spaced("65 012 €"));
        await expect(amountOf(page, "Épargne conservée")).toHaveText(spaced("19 000 €"));
        expect((await box(summary(page))).y).toBeGreaterThan((await box(legend(page))).y);
    });

    test("gives “Votre épargne”, then “Votre prêt” with its four lines: 176 000 € over 20 years at 3,69 %", async ({ page }) => {
        await cell(page, "40 000 € d’apport, 20 ans").click();

        await expect(summary(page).getByRole("heading", { level: 3 })).toHaveText(["Votre épargne", "Votre prêt"]);
        await expect(block(page, "Votre épargne").locator("dt")).toHaveText([/^Épargne conservée/]);
        await expect(block(page, "Votre prêt").locator("dl > div")).toHaveText(
            [
                "Capital emprunté.*216 000 € d’achat, moins 40 000 € d’apport.*176 000 €",
                "Taux d’endettement.*1 038,00 € par mois sur un revenu de 3 600,00 €.*28,8 %",
                "Coût total.*intérêts et frais.*74 119 €",
                "TAEG partiel.*assurance non saisie.*3,82 %",
            ].map((text) => new RegExp(`^${text.replace(/ /g, "\\s")}$`))
        );
    });

    test("says under “Votre prêt” why there is no TAEG when the fees reach the capital", async ({ page }) => {
        await field(page, "Frais de dossier et de courtage").fill("200000");

        await expect(amountOf(page, "TAEG")).toHaveText("—");
        await expect(
            block(page, "Votre prêt").getByText(
                "Les frais atteignent ou dépassent le capital emprunté : le TAEG et le taux effectif hors assurance ne sont pas calculables.",
                { exact: true }
            )
        ).toBeVisible();
        await expect(results(page).getByRole("status")).toContainText("le TAEG et le taux effectif hors assurance ne sont pas calculables.");
    });

    test("puts the missing sum between “Votre épargne” and “Votre prêt”", async ({ page }) => {
        const [savings, missing, loan] = await Promise.all([
            box(block(page, "Votre épargne")),
            box(summary(page).getByRole("group", { name: spaced("Il vous manque 1 000 €") })),
            box(block(page, "Votre prêt")),
        ]);

        expect(missing.y).toBeGreaterThan(savings.y + savings.height);
        expect(loan.y).toBeGreaterThan(missing.y + missing.height);
    });

    test("follows the inputs: 29,0 % with an insurance of 0,30 %, and a verdict above the limit", async ({ page }) => {
        await rate(page, 20).fill("3,27");
        await cell(page, "40 000 € d’apport, 20 ans").click();
        await chooseInsuranceRate(page);

        await expect(amountOf(page, "Taux d’endettement")).toHaveText(spaced("29,0 %"));

        await field(page, "Revenu mensuel").fill("2600");
        await expect(summary(page).getByText(spaced("Au-dessus de la limite de 35 %"))).toBeVisible();
    });

    test("warns about the missing sum: 1 000 € with the whole contribution of 60 000 €", async ({ page }) => {
        await expect(summary(page).getByText(spaced("Il vous manque 1 000 €"))).toBeVisible();
        await expect(amountOf(page, "Épargne conservée")).toHaveText(spaced("-1 000 €"));

        await cell(page, "40 000 € d’apport, 20 ans").click();
        await expect(summary(page).getByText("Il vous manque")).toHaveCount(0);
    });

    test("announces the missing sum to the screen readers", async ({ page }) => {
        const status = page.getByRole("status");
        await field(page, "Frais de dossier et de courtage").fill("");
        await expect(status).toHaveText(spaced("60 000 € d’apport, 20 ans : "));
        await expect(status).not.toContainText("Il vous manque");

        await field(page, "Frais de dossier et de courtage").fill("1000");

        await expect(status).toContainText(spaced("Il vous manque 1 000 €", { isStart: false }));
    });

    test("says “Aucun emprunt nécessaire” and the kept savings without a loan", async ({ page }) => {
        await field(page, "Apport disponible").fill("230000");

        await expect(summary(page).getByText("Aucun emprunt nécessaire")).toBeVisible();
        await expect(summary(page).getByRole("heading", { level: 3 })).toHaveText(["Votre épargne"]);
        await expect(summary(page).locator("dt")).toHaveText([/^Épargne conservée/]);
        await expect(amountOf(page, "Épargne conservée")).toHaveText(spaced("14 000 €"));
        await expect(summary(page).getByRole("button")).toHaveCount(0);
    });

    test("a sentence replaces it when a rate is to correct", async ({ page }) => {
        await rate(page, 20).fill("");

        await expect(results(page).getByText(spaced("Le taux sur 20 ans est à corriger : le détail de ce réglage n’est pas calculé."))).toBeVisible();
        await expect(summary(page)).toHaveCount(0);
    });

    const unavailable: [string, (page: Page) => Promise<void>, string][] = [
        [
            "the free column is incomplete",
            async (page) => {
                await otherDuration(page).fill("22");
            },
            "Saisissez une durée et son taux dans la colonne « Autre durée », ou choisissez une autre case.",
        ],
        [
            "the free row is empty",
            async (page) => {
                await otherContribution(page).fill("42500");
                await otherContribution(page).fill("");
            },
            "Saisissez un autre apport, ou choisissez une case de la carte.",
        ],
    ];
    for (const [name, prepare, sentence] of unavailable) {
        test(`a sentence replaces it when ${name}, and the screen readers hear it`, async ({ page }) => {
            await prepare(page);

            const shown = results(page).locator("p", { hasText: spaced(sentence) });
            await expect(shown).toBeVisible();
            // A missing result is a plain sentence, as in the other panels.
            await expect(shown).toHaveCSS("font-size", "18px");
            await expect(shown).toHaveCSS("font-weight", "400");
            await expect(page.getByRole("status")).toHaveText(spaced(sentence));
            await expect(summary(page)).toHaveCount(0);
        });
    }

    for (const [name, contribution] of [
        ["with a loan and a missing sum", "60000"],
        ["without a loan", "230000"],
    ]) {
        test(`at 320 px, with a text of 200 %, nothing is cut in the summary ${name}`, async ({ page }) => {
            await field(page, "Apport disponible").fill(contribution);
            await page.setViewportSize({ width: 320, height: 900 });
            await doubleTextSize(page);

            await expect(summary(page)).toBeVisible();
            expect(await clippedElements(summary(page))).toEqual([]);
        });
    }

    test("is absent with an error in the form", async ({ page }) => {
        await expect(summary(page)).toBeVisible();
        await field(page, "Prix du bien").fill("");

        await expect(summary(page)).toHaveCount(0);
        await expect(results(page).getByText("n’est pas calculé", { exact: false })).toHaveCount(0);
    });
});

// The buttons of the selected setting, then the detail that they open.
const backLink = (page: Page) => page.getByRole("link", { name: "Revenir à votre achat" });
const DETAIL_ADDRESS = /\/pret-immo\/\?objectif=achat&ecran=detail$/;
const EARLY_REPAYMENT_ADDRESS = /\/pret-immo\/\?objectif=achat&ecran=remboursements$/;
const PURCHASE_ADDRESS = /\/pret-immo\/\?objectif=achat$/;

test.describe("compare a loan with another contribution or another duration", () => {
    const gotoLoan = async (page: Page, path: string) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(path);
    };

    test("from 200 000 €, the card opens at the top, and the selected cell gives the same loan", async ({ page }) => {
        await gotoLoan(page, "./?objectif=montant");

        await compareButton(page).click();

        await expect(page).toHaveURL(/\?objectif=achat$/);
        await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        await expect(field(page, "Prix du bien")).toHaveValue("244000");
        await expect(rate(page, 25)).toHaveValue(/^3,80?$/);
        await expect(rate(page, 20)).toHaveValue("3,69");
        await expect(selected(page)).toHaveAccessibleName(spaced("60 000 € d’apport, 25 ans : 1 033,71 € par mois"));
        await expect(amountOf(page, "Capital emprunté")).toHaveText(spaced("200 000 €"));
        await expect(amountOf(page, "Taux d’endettement")).toHaveText(spaced("39,8 %"));
    });

    test("from the capacity, the price is in whole euros: 220 064 € and 910,00 € per month", async ({ page }) => {
        await gotoLoan(page, "./");

        await compareButton(page).click();

        await expect(field(page, "Prix du bien")).toHaveValue("220064");
        await expect(selected(page)).toHaveAccessibleName(spaced("60 000 € d’apport, 25 ans : 910,00 € par mois"));
        await expect(amountOf(page, "Capital emprunté")).toHaveText(spaced("176 064 €"));
    });

    test("a duration of 22 years goes to “Autre durée”, with its rate", async ({ page }) => {
        await gotoLoan(page, "./?objectif=montant");
        await page.getByRole("slider", { name: "Durée du prêt" }).fill("22");

        await compareButton(page).click();

        await expect(otherDuration(page)).toHaveValue("22");
        await expect(otherRate(page)).toHaveValue(/^3,80?$/);
        await expect(rate(page, 25)).toHaveValue("3,72");
        await expect(selected(page)).toHaveAccessibleName(spaced("60 000 € d’apport, 22 ans à 3,80 %"));
        await expect(amountOf(page, "Capital emprunté")).toHaveText(spaced("200 000 €"));
    });

    test("with 1 000 € of fees paid in cash, the card says that 1 000 € are missing", async ({ page }) => {
        await gotoLoan(page, "./");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");

        await compareButton(page).click();

        await expect(summary(page).getByRole("group", { name: spaced("Il vous manque 1 000 €") })).toBeVisible();
    });

    test("there is no button for a capacity from “mon budget”", async ({ page }) => {
        await gotoLoan(page, "./");
        await expect(compareButton(page)).toBeVisible();

        await page.getByRole("radio", { name: "mon budget" }).check();

        await expect(results(page).getByText("Capacité d’emprunt maximale", { exact: true })).toBeVisible();
        await expect(compareButton(page)).toHaveCount(0);

        // The other objective always starts from the income.
        await amountLink(page).click();
        await expect(compareButton(page)).toBeVisible();
    });

    test("there is no button without a price to fill: a guarantee over the capital, or an amount of the purchase in error", async ({ page }) => {
        await gotoLoan(page, "./?objectif=achat");
        await field(page, "Frais d’achat").fill("-1");
        await amountLink(page).click();
        await expect(compareButton(page)).toHaveCount(0);

        await purchaseLink(page).click();
        await field(page, "Frais d’achat").fill("16000");
        await amountLink(page).click();
        await expect(compareButton(page)).toBeVisible();

        await addFinancedGuarantee(page, "2000");
        await field(page, "Capital à emprunter").fill("1500");
        await expect(results(page).getByText("Taux d’endettement", { exact: true })).toBeVisible();
        await expect(compareButton(page)).toHaveCount(0);
    });
});

test.describe("detail of the selected setting", () => {
    // The board “detail-achat” of the mockup: 40 000 € of contribution over 20 years at 3,69 %, with 1 000 € of application fee.
    test.beforeEach(async ({ page }) => {
        await gotoPurchase(page);
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");
        await rate(page, 20).fill("3,69");
        await cell(page, "40 000 € d’apport, 20 ans").click();
    });

    test("has two buttons without help under the setting", async ({ page }) => {
        const rowsBox = await box(summary(page).locator("dl").last());
        const [detail, early] = await Promise.all([box(detailButton(page)), box(earlyRepaymentButton(page))]);

        expect(detail.y).toBeGreaterThanOrEqual(rowsBox.y + rowsBox.height);
        // The panel is too narrow for the two labels side by side.
        expect(early.y).toBeCloseTo(detail.y + detail.height + 12, 0);
        for (const button of [detailButton(page), earlyRepaymentButton(page)]) {
            // oxlint-disable-next-line no-await-in-loop -- one button after the other
            await expect(button).not.toHaveAttribute("aria-describedby", /.+/);
        }
        await expect(detailButton(page).locator("svg.tabler-icon-arrow-right")).toHaveAttribute("aria-hidden", "true");
        await expect(detailButton(page)).toHaveCSS("background-color", "rgb(15, 90, 82)");
        await expect(earlyRepaymentButton(page)).toHaveCSS("background-color", "rgb(255, 255, 255)");
        await expect(summary(page).getByText("Un montant précis", { exact: false })).toHaveCount(0);
    });

    test("opens the loan of the setting, with the amounts of the mockup, and the purchase stays marked", async ({ page }) => {
        await detailButton(page).click();

        await expect(page.getByRole("heading", { level: 1, name: "Votre prêt en détail" })).toBeFocused();
        await expect(page).toHaveURL(DETAIL_ADDRESS);
        await expect(page).toHaveTitle("Votre prêt en détail – Prêt immo");
        await expect(purchaseLink(page)).toHaveAttribute("aria-current", "true");
        await expect(page.getByRole("switch", { name: "Simuler des remboursements anticipés" })).not.toBeChecked();
        await expect(reminder(page)).toHaveText(spaced("Votre prêt : 176 000 € à 3,69 % sur 20 ans, 1 038,00 € par mois, sans assurance."));
        await expect(backLink(page)).toHaveAttribute("href", "/pret-immo/?objectif=achat");
        await expect(costsZone(page).getByText(spaced("Vous rembourserez 249 119 €."))).toBeVisible();
        await expect(costsZone(page).locator("dl > div")).toHaveText(
            [
                "Capital.*176 000 €",
                "Intérêts.*73 119 €",
                "Total remboursé.*249 119 €",
                "Intérêts.*73 119 €",
                "Frais de dossier et de courtage.*payés comptant.*1 000 €",
                "Coût total.*74 119 €",
                "TAEG partiel.*3,82 %",
                "Taux effectif hors assurance.*3,82 %",
            ].map((text) => new RegExp(`^${text.replace(/ /g, "\\s")}$`))
        );
    });

    test("opens the early repayment of the loan of the setting", async ({ page }) => {
        await earlyRepaymentButton(page).click();

        await expect(page).toHaveURL(EARLY_REPAYMENT_ADDRESS);
        await expect(page).toHaveTitle("Votre prêt en détail – Prêt immo");
        await expect(purchaseLink(page)).toHaveAttribute("aria-current", "true");
        await expect(reminder(page)).toHaveText(spaced("Votre prêt : 176 000 € à 3,69 % sur 20 ans"));
    });

    test("opens a free setting: 173 500 € over 22 years at 3,30 %", async ({ page }) => {
        await fillFreeSetting(page);
        await detailButton(page).click();

        await expect(reminder(page)).toHaveText(spaced("Votre prêt : 173 500 € à 3,3 % sur 22 ans, 925,24 €"));
    });

    test("replaces no input of “Un montant précis”", async ({ page }) => {
        await detailButton(page).click();
        await expect(reminder(page)).toHaveText(spaced("Votre prêt : 176 000 € à 3,69 % sur 20 ans"));

        await amountLink(page).click();

        await expect(field(page, "Capital à emprunter")).toHaveValue("200000");
        await expect(page.getByRole("slider", { name: "Durée du prêt" })).toHaveValue("25");
        await expect(field(page, "Taux d’intérêt")).toHaveValue("3,8");
    });

    for (const [name, goBack, focused] of [
        ["the link", (page: Page) => backLink(page).click(), selected],
        ["the Back button", (page: Page) => page.goBack(), (page: Page) => page.getByRole("heading", { level: 1, name: TITLE })],
    ] as const) {
        test(`${name} returns to the card, with all its inputs and the same cell`, async ({ page }) => {
            await field(page, "Prix du bien").fill("210000");
            await fillFreeSetting(page);
            await cell(page, "40 000 € d’apport, 20 ans").click();
            await detailButton(page).click();

            await goBack(page);

            await expect(page).toHaveURL(PURCHASE_ADDRESS);
            await expect(focused(page)).toBeFocused();
            await expect(field(page, "Prix du bien")).toHaveValue("210000");
            await expect(otherContribution(page)).toHaveValue("42500");
            await expect(selected(page)).toHaveAccessibleName(spaced("40 000 € d’apport, 20 ans"));
        });
    }

    for (const [width, height] of [
        [320, 640],
        [768, 1024],
    ]) {
        test(`at ${width} × ${height} px, the link arrives at the selected cell, in the middle of the screen`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await detailButton(page).click();

            await backLink(page).click();

            await expect(selected(page)).toBeFocused();
            const cellBox = await box(selected(page));
            expect(Math.abs(cellBox.y + cellBox.height / 2 - height / 2)).toBeLessThanOrEqual(1);
        });
    }

    test("at 1280 × 900 px, the link arrives at the top of the page, where the selected cell is already on the screen", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await detailButton(page).click();

        await backLink(page).click();

        await expect(selected(page)).toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        await expect(selected(page)).toBeInViewport({ ratio: 1 });
    });

    // At 320 px, the page and the card scroll. At 992 px, only the card does.
    for (const [width, height] of [
        [320, 640],
        [992, 900],
    ]) {
        test(`at ${width} px, the link shows the whole cell of “Autre durée”, at the end of the card`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await fillFreeSetting(page);
            await detailButton(page).click();

            await backLink(page).click();

            await expect(selected(page)).toHaveAccessibleName(spaced("42 500 € d’apport, 22 ans"));
            await expect(selected(page)).toBeFocused();
            await expect(selected(page)).toBeInViewport({ ratio: 1 });
        });
    }

    test("the link of return is a real link: a click with Ctrl opens a new tab", async ({ page, context }) => {
        await detailButton(page).click();

        const newPage = context.waitForEvent("page");
        await backLink(page).click({ modifiers: ["ControlOrMeta"] });

        await expect(await newPage).toHaveURL(PURCHASE_ADDRESS);
        await expect(page).toHaveURL(DETAIL_ADDRESS);
    });

    for (const width of WIDTHS) {
        test(`at ${width} px, it arrives at the top of the page, with the focus on the title`, async ({ page }) => {
            await page.setViewportSize({ width, height: 700 });
            await detailButton(page).focus();
            await page.keyboard.press("Enter");

            await expect(page.getByRole("heading", { level: 1, name: "Votre prêt en détail" })).toBeFocused();
            expect(await page.evaluate(() => window.scrollY)).toBe(0);
        });

        test(`the detail of a purchase at ${width} px: no axe defect, and no horizontal scroll`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await detailButton(page).click();
            await expect(reminder(page)).toBeVisible();

            expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }

    test("an early repayment entered on a longer loan is in error when it is after the end of this one", async ({ page }) => {
        await capacityLink(page).click();
        await results(page).getByRole("button", { name: "Simuler des remboursements anticipés" }).click();
        await page.getByRole("button", { name: "Ajouter un versement" }).click();
        await page
            .getByRole("region", { name: /^Versement 1/ })
            .getByRole("textbox", { name: "Montant", exact: true })
            .fill("20000");
        await field(page, "Avec la mensualité n°").fill("240");
        await expect(results(page).getByRole("group", { name: "Résultat non calculé" })).toHaveCount(0);
        await purchaseLink(page).click();

        await earlyRepaymentButton(page).click();

        await expect(results(page).getByRole("group", { name: "Résultat non calculé" })).toBeVisible();
        await expect(field(page, "Avec la mensualité n°")).toHaveAccessibleDescription(/compris entre 1 et 239/);
    });
});

test.describe("purchase without a loan to show", () => {
    test.beforeEach(async ({ page }) => {
        await gotoPurchase(page);
    });

    for (const [name, prepare] of [
        ["a setting without loan", (page: Page) => field(page, "Apport disponible").fill("230000")],
        ["an error in the form", (page: Page) => field(page, "Prix du bien").fill("")],
        ["a setting that is not calculated", (page: Page) => rate(page, 20).fill("")],
    ] as const) {
        test(`with ${name}, there is no button, and an address of the detail loses “ecran”`, async ({ page }) => {
            await detailButton(page).click();
            await expect(page).toHaveURL(DETAIL_ADDRESS);
            await page.goBack();

            await prepare(page);

            await expect(page.getByRole("button", { name: /^(Voir ce prêt|Simuler des remboursements)/ })).toHaveCount(0);
            const length = await page.evaluate(() => window.history.length);
            await page.goForward();
            await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
            await expect(page).toHaveURL(PURCHASE_ADDRESS);
            expect(await page.evaluate(() => window.history.length)).toBe(length);
        });
    }

    for (const [screen, address] of [
        ["detail", DETAIL_ADDRESS],
        ["remboursements", EARLY_REPAYMENT_ADDRESS],
    ] as const) {
        // Nothing is entered: the loan is the one of the first row over 20 years, with the values of the first visit, kept by the reload.
        test(`?objectif=achat&ecran=${screen} opens again after a reload`, async ({ page }) => {
            await page.goto(`./?objectif=achat&ecran=${screen}`);
            await page.reload();

            await expect(page.getByRole("heading", { level: 1, name: "Votre prêt en détail" })).toBeVisible();
            await expect(page).toHaveURL(address);
            await expect(reminder(page)).toHaveText(spaced("Votre prêt : 156 000 €"));
        });
    }
});

const staleWarning = (page: Page) => results(page).getByText("Ces taux datent de plus de 6 mois. Vérifiez les taux actuels.");
// The clock of the page is set before the visit. The rates are of November 2026.
const visitOn = async (page: Page, date: string, width = 1280) => {
    await page.clock.setFixedTime(new Date(`${date}T12:00:00`));
    await gotoPurchase(page, width);
};

test.describe("old rates", () => {
    test("no warning on 31 May 2027", async ({ page }) => {
        await visitOn(page, "2027-05-31");

        await expect(table(page)).toBeVisible();
        await expect(staleWarning(page)).toHaveCount(0);
    });

    for (const width of WIDTHS) {
        test(`at ${width} px, a warning over the card from 1 June 2027, before the warning about a rate`, async ({ page }) => {
            await visitOn(page, "2027-06-01", width);
            await rate(page, 20).fill("11");

            await expect(staleWarning(page)).toBeVisible();
            const rateWarning = highRates(page);
            expect((await box(staleWarning(page))).y).toBeLessThan((await box(rateWarning)).y);
            expect((await box(rateWarning)).y).toBeLessThan((await box(table(page))).y);
            const { violations } = await new AxeBuilder({ page }).analyze();
            expect(violations).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }
});

const firstColumn = (page: Page) => [table(page).locator("thead th").first(), rowHeaders(page).first(), rowHeaders(page).last()];

test.describe("small screen", () => {
    test("at 320 px, only the card scrolls, and “Apport utilisé” stays in view with a shadow", async ({ page }) => {
        await gotoPurchase(page, 320);
        const scroller = zone(page);
        const shadow = (column: Locator) => column.evaluate((element) => getComputedStyle(element, "::after").content);

        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeGreaterThan(0);
        await expect(scroller).toHaveAttribute("tabindex", "0");
        expect(await shadow(firstColumn(page)[1])).toBe("none");
        const before = await Promise.all(firstColumn(page).map(async (column) => (await box(column)).x));

        await scroller.focus();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => scroller.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

        expect(await Promise.all(firstColumn(page).map(async (column) => (await box(column)).x))).toEqual(before);
        await expect.poll(() => shadow(firstColumn(page)[1])).toBe('""');
    });

    test("at 320 px, a cell shows one value: the installment, or the interest", async ({ page }) => {
        await gotoPurchase(page, 320);
        await rate(page, 20).fill("3,27");
        const target = cell(page, "40 000 € d’apport, 20 ans");
        const views = results(page).getByRole("radiogroup", { name: "Valeur affichée dans la carte" });

        await expect(views.getByRole("radio", { name: "Mensualités" })).toBeChecked();
        expect(await shownText(target)).toBe("1 000,05");
        await expect(results(page).getByText("Mensualités de crédit, en euros par mois.", { exact: false })).toBeVisible();

        await views.getByRole("radio", { name: "Intérêts" }).check();

        await expect.poll(() => shownText(target)).toBe("64 012");
        await expect(results(page).getByText("Intérêts sur toute la durée, en euros.", { exact: false })).toBeVisible();
    });

    for (const width of [768, 992, 1280]) {
        test(`at ${width} px, a cell shows both values, without a choice`, async ({ page }) => {
            await gotoPurchase(page, width);
            await rate(page, 20).fill("3,27");

            await expect(results(page).getByRole("radiogroup", { name: "Valeur affichée dans la carte" })).toBeHidden();
            expect(await shownText(cell(page, "40 000 € d’apport, 20 ans"))).toBe("1 000,05 €64 012 €");
            await expect(results(page).getByText("Dans chaque case : la mensualité de crédit, puis les intérêts sur toute la durée.")).toBeVisible();
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }
});

const hiddenWidth = (target: Locator) => target.evaluate((element) => element.scrollWidth - element.clientWidth);

test.describe("width of the card", () => {
    for (const width of [320, 768, 992, 1024, 1100, 1280]) {
        for (const [name, price] of [
            ["the default values", "200000"],
            // 15 years: a monthly installment of more than 10 000 €.
            ["a monthly installment of 5 digits", "2000000"],
        ]) {
            test(`at ${width} px, with ${name}, each amount stays inside its cell`, async ({ page }) => {
                await gotoPurchase(page, width);
                await field(page, "Prix du bien").fill(price);
                await fillFreeSetting(page);
                await page.evaluate(() => document.fonts.ready);

                expect(await overflowingAmounts(table(page))).toEqual([]);
                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

                if (width < 768) {
                    await results(page).getByRole("radio", { name: "Intérêts" }).check();
                    expect(await overflowingAmounts(table(page))).toEqual([]);
                }
            });
        }
    }

    for (const width of [768, 1280]) {
        test(`at ${width} px, with the default values, the card does not scroll`, async ({ page }) => {
            await gotoPurchase(page, width);

            expect(await hiddenWidth(zone(page))).toBeLessThanOrEqual(0);
        });
    }

    test("at 992 px, the card scrolls in its zone, and a focused cell is not under the first column", async ({ page }) => {
        await gotoPurchase(page, 992);
        const scroller = zone(page);
        expect(await hiddenWidth(scroller)).toBeGreaterThan(0);

        // The focus goes back from the end of the card to its first duration.
        await scroller.evaluate((element) => element.scrollTo(element.scrollWidth, 0));
        const target = cell(page, "40 000 € d’apport, 15 ans");
        await target.focus();

        const column = await box(rowHeaders(page).first());
        expect((await box(target)).x).toBeGreaterThanOrEqual(column.x + column.width);
    });
});

test.describe("page quality of the purchase", () => {
    const states: Record<string, (page: Page) => Promise<void>> = {
        "the result": async (page) => {
            await field(page, "Revenu mensuel").fill("3600");
            await fillFreeSetting(page);
        },
        "hatched cells and cells without a loan": async (page) => {
            await field(page, "Apport disponible").fill("230000");
        },
        "an error in the form": async (page) => {
            await field(page, "Prix du bien").fill("");
        },
        "a missing sum": async (page) => {
            await fillExample(page);
        },
        "errors in the card": async (page) => {
            await rate(page, 20).fill("");
            await otherContribution(page).fill("75000");
        },
    };

    for (const width of WIDTHS) {
        for (const [name, prepare] of Object.entries(states)) {
            test(`at ${width} px, ${name}: axe finds no defect, and the page does not scroll horizontally`, async ({ page }) => {
                await gotoPurchase(page, width);
                await prepare(page);

                const { violations } = await new AxeBuilder({ page }).analyze();
                expect(violations).toEqual([]);
                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            });
        }

        test(`at ${width} px, with a text of 200 %, the page does not scroll horizontally`, async ({ page }) => {
            await gotoPurchase(page, width);
            await doubleTextSize(page);
            await rate(page, 20).fill("");

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }
});
