import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { box, chooseInsuranceRate, clippedElements, doubleTextSize, expectOpened, field, header, horizontalOverflow, openSection, results } from "./helpers";

const BUTTON = "Simuler des remboursements anticipés";
const TITLE = "Simuler des remboursements anticipés";
const TAB_TITLE = "Simuler des remboursements anticipés – Prêt immo";

const title = (page: Page) => page.getByRole("heading", { level: 1, name: TITLE });
const markedObjective = (page: Page) => header(page).getByRole("navigation", { name: "Que voulez-vous calculer ?" }).locator("[aria-current]");

// The amounts of the screen have no-break spaces.
const asRead = (text: string) => new RegExp(`^${text.replace(/[.?*+()|[\]\\]/g, "\\$&").replace(/ /g, "\\s")}$`);
const reminder = (page: Page) => page.getByText(/^Votre prêt\s:/);
const chart = (page: Page) => page.locator("section", { has: page.getByRole("heading", { level: 2, name: "Votre prêt, année par année" }) });
const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const openButton = (page: Page) => results(page).getByRole("button", { name: BUTTON });
// The card is the only child of the box that sticks.
const resultCard = (page: Page) => results(page).locator("[data-surface=result]").first();

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("button in the panel of the result", () => {
    for (const [name, path, loan] of [
        ["the capacity", "./", "Avec votre prêt de 176 064 € sur 25 ans à 3,8 %."],
        ["the amount", "./?objectif=montant", "Avec votre prêt de 200 000 € sur 25 ans à 3,8 %."],
    ] as const) {
        test(`${name} has it under the card, with its loan`, async ({ page }) => {
            await page.goto(path);

            await expect(openButton(page)).toHaveAccessibleDescription(loan);
            const card = await box(resultCard(page));
            const button = await box(openButton(page));
            expect(button.y).toBeGreaterThanOrEqual(card.y + card.height);
            expect(button.height).toBeGreaterThanOrEqual(48);
        });
    }

    test("it is absent without a result", async ({ page }) => {
        await field(page, "Taux d’intérêt").fill("");

        await expect(results(page).getByRole("group", { name: /^Résultat non calculé/ })).toBeVisible();
        await expect(openButton(page)).toHaveCount(0);
    });

    test("the purchase does not have it", async ({ page }) => {
        await page.goto("./?objectif=achat");

        await expect(results(page).getByRole("table")).toBeVisible();
        await expect(openButton(page)).toHaveCount(0);
    });
});

const ORIGINS = [
    {
        name: "the capacity",
        path: "./",
        marked: "Ma capacité maximale",
        address: /\/pret-immo\/\?ecran=remboursements$/,
    },
    {
        name: "the amount",
        path: "./?objectif=montant",
        marked: "Un montant précis",
        address: /\/pret-immo\/\?objectif=montant&ecran=remboursements$/,
    },
] as const;

test.describe("opening of the screen", () => {
    for (const { name, path, marked, address } of ORIGINS) {
        test(`from ${name}: its address, its tab title, ${marked} marked, the top of the page and the focus on its title`, async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 500 });
            await page.goto(path);
            await openButton(page).focus();
            await page.evaluate(() => window.scrollTo(0, 150));
            expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

            await page.keyboard.press("Enter");

            await expect(title(page)).toBeFocused();
            expect(await page.evaluate(() => window.scrollY)).toBe(0);
            await expect(page).toHaveURL(address);
            await expect(page).toHaveTitle(TAB_TITLE);
            await expect(markedObjective(page)).toHaveText(marked, { useInnerText: true });
            await expect(markedObjective(page)).toHaveAttribute("aria-current", "true");
        });

        test(`the address opens it from a fresh load, for ${name}`, async ({ page }) => {
            await page.goto(`${path}${path.includes("?") ? "&" : "?"}ecran=remboursements`);

            await expect(title(page)).toBeVisible();
            await expect(page).toHaveURL(address);
            await expect(page).toHaveTitle(TAB_TITLE);
            await expect(markedObjective(page)).toHaveText(marked, { useInnerText: true });
        });
    }
});

const openFromButton = async (page: Page) => {
    await openButton(page).click();
    await expect(title(page)).toBeVisible();
};

test.describe("content of the screen", () => {
    test("recalls the loan of the capacity: capital, rate, duration, installment and insurance", async ({ page }) => {
        await openFromButton(page);

        await expect(reminder(page)).toHaveText(asRead("Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, sans assurance."));
        await expect(reminder(page).locator("strong")).toHaveText([asRead("176 064 €"), asRead("910,00 €")]);
    });

    test("recalls the entered loan of the amount, with the premium of its insurance", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await field(page, "Capital à emprunter").fill("176064");
        await chooseInsuranceRate(page);
        await openFromButton(page);

        await expect(reminder(page)).toHaveText(asRead("Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, plus 44,02 € d’assurance."));
    });

    test("says that the premium is the one of the first month with an insurance on the remaining capital", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await page.getByRole("radio", { name: "le taux annuel" }).check();
        await page.getByRole("radio", { name: "capital restant dû" }).check();
        await openFromButton(page);

        await expect(reminder(page)).toContainText("d’assurance le premier mois.");
    });

    test("invites to enter a payment, in the panel", async ({ page }) => {
        await openFromButton(page);

        await expect(results(page).getByRole("heading", { level: 2, name: "Ce que vous gagnez" })).toBeVisible();
        await expect(results(page).getByText("Saisissez un versement pour voir la nouvelle date de fin et l’argent économisé.")).toBeVisible();
        await expect(results(page).getByText("Le graphique et le tableau montrent votre prêt sans remboursement anticipé.")).toBeVisible();
    });

    test("shows the chart and the table of the loan without early repayment, after the two zones", async ({ page }) => {
        await openFromButton(page);

        await expect(chart(page).getByText("À partir de la 8e année, vos mensualités remboursent plus de capital que d’intérêts.")).toBeVisible();
        await expect(chart(page).locator("dt")).toHaveText(["Capital remboursé par les mensualités", "Intérêts"]);
        await expect(chart(page).locator("dd").first()).toContainText(/4\s304\s€ la première année,/);
        await tableButton(page).click();
        const rows = page.getByRole("table", { name: "Tableau d’amortissement" }).locator("tbody tr");
        await expect(rows).toHaveCount(25);
        await expect(rows.first().locator("td").first()).toHaveText(asRead("4 304,00 €"));
    });

    test("leaves the chart of the screen of the loan as it was", async ({ page }) => {
        await openFromButton(page);
        await page.goBack();

        await expect(chart(page).getByText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.")).toBeVisible();
        await expect(chart(page).locator("dt").first()).toHaveText("Capital remboursé");
    });
});

const backLink = (page: Page) => page.getByRole("link", { name: "Modifier ce prêt" });
const objectiveLink = (page: Page, name: string) => header(page).getByRole("link", { name, exact: true });
const originTitle = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

test.describe("way back to the loan", () => {
    const fillOrigin = async (page: Page) => {
        await field(page, "Crédits en cours").fill("100");
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, "Frais de dossier et de courtage").fill("1000");
        await page.getByRole("slider", { name: "Durée du prêt" }).fill("20");
    };

    const expectOriginKept = async (page: Page) => {
        await expect(field(page, "Crédits en cours")).toHaveValue("100");
        await expect(field(page, "Frais de dossier et de courtage")).toHaveValue("1000");
        await expect(page.getByRole("slider", { name: "Durée du prêt" })).toHaveValue("20");
    };

    test("“Modifier ce prêt” is a link to the screen of the loan, which gets the focus on its title, with all the inputs", async ({ page }) => {
        await fillOrigin(page);
        await openFromButton(page);
        await expect(backLink(page)).toHaveAttribute("href", "/pret-immo/");

        await backLink(page).click();

        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(page).toHaveTitle(/^(?!Simuler)/);
        await expectOriginKept(page);
        // The link adds an entry to the history, like the objectives.
        await page.goBack();
        await expect(title(page)).toBeVisible();
    });

    test("for the amount, the link goes back to the amount, with the entered capital", async ({ page }) => {
        await page.goto("./?objectif=montant");
        await field(page, "Capital à emprunter").fill("150000");
        await openFromButton(page);
        await expect(backLink(page)).toHaveAttribute("href", "/pret-immo/?objectif=montant");

        await backLink(page).click();

        await expect(originTitle(page, "Pouvez-vous emprunter ce montant ?")).toBeFocused();
        await expect(field(page, "Capital à emprunter")).toHaveValue("150000");
        await expect(page).toHaveURL(/\?objectif=montant$/);
    });

    test("the marked objective of the header goes back to the screen of the loan, with all the inputs", async ({ page }) => {
        await fillOrigin(page);
        await openFromButton(page);

        await objectiveLink(page, "Ma capacité maximale").click();

        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeVisible();
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(objectiveLink(page, "Ma capacité maximale")).toHaveAttribute("aria-current", "page");
        await expectOriginKept(page);
    });

    test("another objective of the header opens its screen", async ({ page }) => {
        await openFromButton(page);

        await objectiveLink(page, "Financer un achat").click();

        await expect(originTitle(page, "Comment financer votre achat ?")).toBeVisible();
        await expect(page).toHaveURL(/\?objectif=achat$/);
    });

    test("the Back button goes back to the screen of the loan with all the inputs, and Forward opens the screen again", async ({ page }) => {
        await fillOrigin(page);
        await openFromButton(page);

        await page.goBack();

        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeVisible();
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expectOriginKept(page);
        await page.goForward();
        await expect(title(page)).toBeVisible();
        await expect(page).toHaveURL(/\?ecran=remboursements$/);
        await expect(page).toHaveTitle(TAB_TITLE);
    });
});

test.describe("an address that asks for the screen without a loan", () => {
    const historyLength = (page: Page) => page.evaluate(() => window.history.length);

    test("without a result, the screen of the loan shows and replaces the address", async ({ page }) => {
        await openFromButton(page);
        await page.goBack();
        await field(page, "Taux d’intérêt").fill("");
        const length = await historyLength(page);

        await page.goForward();

        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeVisible();
        await expect(results(page).getByRole("group", { name: /^Résultat non calculé/ })).toBeVisible();
        await expect(page).toHaveTitle(/^(?!Simuler)/);
        expect(await historyLength(page)).toBe(length);
    });

    test("the purchase opens its screen and replaces the address", async ({ page }) => {
        await page.goto("./?objectif=achat&ecran=remboursements");

        await expect(originTitle(page, "Comment financer votre achat ?")).toBeVisible();
        await expect(page).toHaveURL(/\/pret-immo\/\?objectif=achat$/);
        await expect(title(page)).toHaveCount(0);
    });
});

// The first of the two zones of the screen: the loan and the form.
const formZone = (page: Page) => page.getByRole("main").locator("#loan-capacity > div > div").first();
const addButton = (page: Page) => page.getByRole("button", { name: "Ajouter un versement" });
const paymentButton = (page: Page, rank: number) => page.getByRole("button", { name: new RegExp(`^Versement ${rank}(?!\\d)`) });
const payment = (page: Page, rank: number) => page.getByRole("region", { name: new RegExp(`^Versement ${rank}(?!\\d)`) });
const amountField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Montant", exact: true });
const numberField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Avec la mensualité n°", exact: true });
const feeField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Indemnités de remboursement anticipé", exact: true });
const choice = (page: Page, rank: number, name: "Finir plus tôt" | "Payer moins chaque mois") => payment(page, rank).getByRole("radio", { name });
const removeButton = (page: Page, rank: number) => payment(page, rank).getByRole("button", { name: "Supprimer ce versement" });
const comparison = (page: Page) => results(page).getByRole("table");
const savings = (page: Page) => results(page).locator("dl > div");
const status = (page: Page) => results(page).getByRole("status");
const invitation = (page: Page) => results(page).getByText("Saisissez un versement pour voir la nouvelle date de fin et l’argent économisé.");

const addPayment = async (page: Page, amount: string, installmentNumber: string) => {
    const rank = (await page.getByRole("button", { name: /^Versement \d/ }).count()) + 1;
    await addButton(page).click();
    await amountField(page, rank).fill(amount);
    await numberField(page, rank).fill(installmentNumber);
};

test.describe("one-off payments", () => {
    test.beforeEach(async ({ page }) => {
        await openFromButton(page);
    });

    test("there is none at first, and the form says that its fields are optional", async ({ page }) => {
        await expect(page.getByRole("heading", { level: 2, name: "Versements en une fois" })).toBeVisible();
        await expect(page.getByText("Tous les champs sont facultatifs.")).toBeVisible();
        await expect(page.getByText("Aucun versement.", { exact: true })).toBeVisible();
        await expect(invitation(page)).toBeVisible();
    });

    test("a new payment is open, with the focus on its amount, and is to complete", async ({ page }) => {
        await addButton(page).click();

        await expect(amountField(page, 1)).toBeFocused();
        await expect(paymentButton(page, 1)).toHaveAttribute("aria-expanded", "true");
        await expect(paymentButton(page, 1)).toHaveText("Versement 1 À compléter");
        await expect(amountField(page, 1)).toHaveAccessibleDescription("€. Vérifiez si votre contrat fixe un montant minimum.");
        await expect(numberField(page, 1)).toHaveAccessibleDescription("De 1 à 299.");
        await expect(choice(page, 1, "Finir plus tôt")).toBeChecked();
        await expect(feeField(page, 1)).toHaveValue("");
        await expect(feeField(page, 1)).toHaveAccessibleDescription("€. Le maximum légal s’affiche quand le versement est saisi.");
        await expect(page.getByText("Aucun versement.")).toHaveCount(0);
        await expect(invitation(page)).toBeVisible();
    });

    test("20 000 € with the n° 60 finishes earlier: card, saving, comparison and announcement", async ({ page }) => {
        await addPayment(page, "20000", "60");

        await expect(paymentButton(page, 1)).toHaveText("Versement 1 20 000 €, mensualité n° 60, finir plus tôt");
        await expect(numberField(page, 1)).toHaveAccessibleDescription("Après 5 ans.");
        await expect(feeField(page, 1)).toHaveValue("380");
        await expect(feeField(page, 1)).toHaveAccessibleDescription("€. Maximum légal. Votre contrat peut prévoir moins.");
        await expect(resultCard(page)).toContainText("Votre prêt finit");
        await expect(resultCard(page)).toContainText("3 ans et 7 mois plus tôt");
        await expect(resultCard(page)).toContainText("après 21 ans et 5 mois au lieu de 25 ans");
        await expect(results(page).getByRole("heading", { level: 3 })).toHaveText(["Votre économie", "Avec et sans remboursement anticipé"]);
        await expect(savings(page)).toHaveText([
            /^Intérêts en moins\s*19\s886\s€$/,
            /^Indemnités de remboursement anticipé\s*maximum légal\s*−\s380\s€$/,
            /^Économie finale\s*19\s506\s€$/,
        ]);
        await expect(comparison(page).getByRole("columnheader")).toHaveText(["Sans", "Avec"]);
        await expect(
            comparison(page)
                .getByRole("row", { name: /^Durée/ })
                .getByRole("cell")
        ).toHaveText(["25 ans", "21 ans et 5 mois"]);
        await expect(
            comparison(page)
                .getByRole("row", { name: /^Intérêts/ })
                .getByRole("cell")
        ).toHaveText(["96 936 €", "77 050 €"]);
        await expect(status(page)).toHaveText("Votre prêt finit 3 ans et 7 mois plus tôt, économie finale : 19 506 €.");
        await expect(invitation(page)).toHaveCount(0);
    });

    test("“Payer moins chaque mois” lowers the installment and keeps the end date", async ({ page }) => {
        await addPayment(page, "20000", "60");
        await choice(page, 1, "Payer moins chaque mois").check();

        await expect(choice(page, 1, "Payer moins chaque mois")).toHaveAccessibleDescription("Mensualité plus basse, même date de fin.");
        await expect(paymentButton(page, 1)).toHaveText("Versement 1 20 000 €, mensualité n° 60, payer moins chaque mois");
        await expect(resultCard(page)).toContainText("Nouvelle mensualité de crédit");
        await expect(resultCard(page)).toContainText("790,90 €");
        await expect(resultCard(page)).toContainText("au lieu de 910,00 €, à partir de la 61e mensualité");
        await expect(savings(page).last()).toContainText("8 204 €");
        await expect(
            comparison(page)
                .getByRole("row", { name: /^Mensualité de crédit, à la fin/ })
                .getByRole("cell")
        ).toHaveText(["910,00 €", "790,90 €"]);
    });

    test("a new payment closes the others, takes the last choice, then chooses on its own", async ({ page }) => {
        await addPayment(page, "20000", "60");
        await choice(page, 1, "Payer moins chaque mois").check();

        await addButton(page).click();

        await expect(amountField(page, 2)).toBeFocused();
        await expect(paymentButton(page, 1)).toHaveAttribute("aria-expanded", "false");
        await expect(choice(page, 2, "Payer moins chaque mois")).toBeChecked();
        await choice(page, 2, "Finir plus tôt").check();
        await amountField(page, 2).fill("15000");
        await numberField(page, 2).fill("120");
        await paymentButton(page, 1).click();
        await expect(choice(page, 1, "Payer moins chaque mois")).toBeChecked();
        await expect(paymentButton(page, 2)).toHaveAttribute("aria-expanded", "true");
        await expect(resultCard(page)).toContainText("2 ans et 7 mois plus tôt");
        await expect(resultCard(page)).toContainText("Mensualité de crédit : 790,90 € à partir de la 61e");
    });

    test("a field of a new payment stays on the screen while the other payments close", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await addPayment(page, "1000", "10");
        await addPayment(page, "1000", "20");
        await paymentButton(page, 1).click();
        await expectOpened(paymentButton(page, 1));

        await addButton(page).click();

        await expect(paymentButton(page, 1)).toHaveAttribute("aria-expanded", "false");
        await expect(payment(page, 1)).toBeHidden();
        await expect(amountField(page, 3)).toBeFocused();
        await expect(amountField(page, 3)).toBeInViewport();
    });

    test("names the problem of each payment, as in the limit cases of the mockup", async ({ page }) => {
        await addPayment(page, "10000", "60");
        await expect(payment(page, 1)).toContainText("Votre contrat peut refuser ce versement : il ne dépasse pas 17 606 €, soit 10 % du capital emprunté.");
        await addPayment(page, "200000", "120");
        await addPayment(page, "5000", "200");
        await addButton(page).click();

        await expect(paymentButton(page, 1)).toContainText("10 % du capital ou moins : à vérifier");
        await expect(paymentButton(page, 2)).toContainText("Ce versement solde le prêt : 112 619 € suffisent");
        await expect(paymentButton(page, 3)).toContainText("Le prêt est déjà remboursé : ce versement ne compte pas");
        await expect(paymentButton(page, 4)).toHaveText("Versement 4 À compléter");
        await expect(resultCard(page)).toContainText("15 ans plus tôt");
        await expect(resultCard(page)).toContainText("après 10 ans au lieu de 25 ans");
        await expect(savings(page).nth(1)).toContainText("2 330 €");
        await expect(savings(page).last()).toContainText("38 851 €");
    });

    test("the fees follow the legal maximum until the user changes them", async ({ page }) => {
        await addPayment(page, "20000", "60");
        await expect(feeField(page, 1)).toHaveValue("380");
        await amountField(page, 1).fill("30000");
        await expect(feeField(page, 1)).toHaveValue("570");

        await feeField(page, 1).fill("100");
        await amountField(page, 1).fill("20000");

        await expect(feeField(page, 1)).toHaveValue("100");
        await expect(feeField(page, 1)).toHaveAccessibleDescription("€. Votre saisie.");
        await expect(savings(page).nth(1)).toContainText("votre saisie");
        await expect(savings(page).last()).toContainText("19 786 €");

        await feeField(page, 1).fill("");
        await feeField(page, 1).blur();
        await expect(feeField(page, 1)).toHaveValue("");
        await expect(savings(page).nth(1)).toHaveText(/votre saisie\s*0\s€$/);

        await payment(page, 1).getByRole("button", { name: "Remettre le maximum légal : 380 €" }).click();
        await expect(feeField(page, 1)).toBeFocused();
        await expect(feeField(page, 1)).toHaveValue("380");
        await expect(payment(page, 1).getByRole("button", { name: /^Remettre/ })).toHaveCount(0);
    });

    test("a removed payment leaves the others renumbered, with the focus on “Ajouter un versement”", async ({ page }) => {
        await addPayment(page, "20000", "60");
        await addPayment(page, "15000", "120");
        await paymentButton(page, 1).click();
        await expectOpened(paymentButton(page, 1));

        await removeButton(page, 1).click();

        await expect(addButton(page)).toBeFocused();
        await expect(page.getByRole("button", { name: /^Versement \d/ })).toHaveText([
            "Versement 1 15 000 €, mensualité n° 120, finir plus tôt 10 % du capital ou moins : à vérifier",
        ]);
    });

    test("with the keyboard: adds, fills, chooses and removes a payment", async ({ page }) => {
        await addButton(page).focus();
        await page.keyboard.press("Enter");
        await expect(amountField(page, 1)).toBeFocused();
        await page.keyboard.type("20000");
        await page.keyboard.press("Tab");
        await expect(numberField(page, 1)).toBeFocused();
        await page.keyboard.type("60");
        await page.keyboard.press("Tab");
        await expect(choice(page, 1, "Finir plus tôt")).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await expect(choice(page, 1, "Payer moins chaque mois")).toBeChecked();
        await expect(resultCard(page)).toContainText("790,90 €");

        await removeButton(page, 1).focus();
        await page.keyboard.press("Enter");

        await expect(addButton(page)).toBeFocused();
        await expect(invitation(page)).toBeVisible();
    });

    test("an invalid field replaces the result by a link, which opens its payment", async ({ page }) => {
        await addPayment(page, "20000", "320");

        await expect(numberField(page, 1)).toHaveAttribute("aria-invalid", "true");
        await expect(numberField(page, 1)).toHaveAccessibleDescription("Le numéro de la mensualité doit être compris entre 1 et 299");
        await expect(paymentButton(page, 1)).toHaveText("Versement 1 20 000 €, à corriger");
        await expect(feeField(page, 1)).toHaveValue("");
        await expect(feeField(page, 1)).toHaveAccessibleDescription("€. Le maximum légal s’affiche quand la saisie est corrigée.");
        const alert = results(page).getByRole("group", { name: "Résultat non calculé" });
        await expect(alert).toContainText("Corrigez ce champ pour voir ce que vous gagnez :");
        await expect(resultCard(page)).toHaveCount(0);
        await expect(status(page)).toHaveText("Résultat non calculé. Champs à corriger : Versement 1 : mensualité n°.");

        await paymentButton(page, 1).click();
        await expect(payment(page, 1)).toBeHidden();
        await alert.getByRole("link", { name: "Versement 1 : mensualité n°" }).click();

        await expect(paymentButton(page, 1)).toHaveAttribute("aria-expanded", "true");
        await expect(numberField(page, 1)).toBeFocused();
        await expect(page).toHaveURL(/\?ecran=remboursements$/);
    });

    test("refuses negative values, and lists the fields of every payment", async ({ page }) => {
        await addPayment(page, "-5", "60");
        await feeField(page, 1).fill("-1");
        await addPayment(page, "1000", "0");

        await expect(results(page).getByRole("group", { name: "Résultat non calculé" })).toContainText("Corrigez ces champs pour voir ce que vous gagnez :");
        await expect(results(page).getByRole("group").getByRole("link")).toHaveText([
            "Versement 1 : montant",
            "Versement 1 : indemnités de remboursement anticipé",
            "Versement 2 : mensualité n°",
        ]);
        await results(page).getByRole("link", { name: "Versement 1 : indemnités de remboursement anticipé" }).click();
        await expect(feeField(page, 1)).toBeFocused();
    });

    test("keeps the payments when the screen changes", async ({ page }) => {
        await addPayment(page, "20000", "60");
        await choice(page, 1, "Payer moins chaque mois").check();
        await feeField(page, 1).fill("100");

        await backLink(page).click();
        await openFromButton(page);

        await expect(amountField(page, 1)).toHaveValue("20000");
        await expect(numberField(page, 1)).toHaveValue("60");
        await expect(choice(page, 1, "Payer moins chaque mois")).toBeChecked();
        await expect(feeField(page, 1)).toHaveValue("100");
    });
});

// Every block of the screen: a warning, a payment that repays the loan, one after the end, a changed fee, a table with insurance.
const fillEveryState = async (page: Page) => {
    await addPayment(page, "10000", "60");
    await feeField(page, 1).fill("100");
    await addPayment(page, "200000", "120");
    await addPayment(page, "5000", "200");
    await paymentButton(page, 1).click();
    await expectOpened(paymentButton(page, 1));
};

test.describe("page quality with payments", () => {
    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, axe finds no defect and nothing goes beyond the screen, with the result and with an error`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await chooseInsuranceRate(page);
            await openFromButton(page);
            await fillEveryState(page);
            const check = async () => {
                expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
                expect(await clippedElements(formZone(page))).toEqual([]);
                // The icon of an alert of Mantine is larger than its box, on every screen.
                expect((await clippedElements(results(page))).filter((name) => !name.includes("mantine-Alert-icon"))).toEqual([]);
            };
            await check();

            await numberField(page, 1).fill("320");
            await expect(results(page).getByRole("group", { name: "Résultat non calculé" })).toBeVisible();
            await check();
        });

        test(`at ${width} px, with a text of 200 %, the payments and the result show all their text`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await chooseInsuranceRate(page);
            await openFromButton(page);
            await fillEveryState(page);
            await doubleTextSize(page);

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            expect(await clippedElements(formZone(page))).toEqual([]);
            expect(await clippedElements(results(page))).toEqual([]);
            await expect(
                comparison(page)
                    .getByRole("row", { name: /^Assurance/ })
                    .getByRole("cell")
            ).toHaveCount(2);
        });
    }
});

test.describe("page quality", () => {
    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, axe finds no defect and nothing goes beyond the screen, on the button and on the screen`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });

            expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            await openFromButton(page);

            expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            // The chart and the table have their own tests: here, the two zones of the screen.
            expect(await clippedElements(page.getByRole("main").locator("#loan-capacity > div").first())).toEqual([]);
            expect((await box(backLink(page))).height).toBeGreaterThanOrEqual(44);
        });

        test(`at ${width} px, with a text of 200 %, the button and the screen show all their text`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await doubleTextSize(page);

            expect(await clippedElements(openButton(page))).toEqual([]);
            const card = await box(resultCard(page));
            const button = await box(openButton(page));
            expect(button.x + button.width).toBeLessThanOrEqual(card.x + card.width + 1);
            await openFromButton(page);

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
            expect(await clippedElements(backLink(page))).toEqual([]);
            expect(await clippedElements(results(page))).toEqual([]);
        });
    }
});
