import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    expectChartStillOnEveryYear,
    box,
    chooseInsuranceRate,
    clippedElements,
    costsTable,
    costsZone,
    detailButton,
    detailHeader,
    doubleTextSize,
    expectOpened,
    field,
    fillYearExample,
    header,
    horizontalOverflow,
    openSection,
    results,
    simulationSwitch,
    simulationZone,
} from "./helpers";

const BUTTON = "Simuler des remboursements anticipés";
const TITLE = "Votre prêt en détail";
const TAB_TITLE = "Votre prêt en détail – Prêt immo";

const title = (page: Page) => page.getByRole("heading", { level: 1, name: TITLE });
const markedObjective = (page: Page) => header(page).getByRole("navigation", { name: "Que voulez-vous calculer ?" }).locator("[aria-current]");

// The amounts of the screen have no-break spaces.
const asRead = (text: string) => new RegExp(`^${text.replace(/[.?*+()|[\]\\]/g, "\\$&").replace(/ /g, "\\s")}$`);
const reminder = (page: Page) => page.getByText(/^Votre prêt\s:/);
const chart = (page: Page) => page.locator("section", { has: page.getByRole("heading", { level: 2, name: "Votre prêt, année par année" }) });
const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
const openButton = (page: Page) => results(page).getByRole("button", { name: BUTTON });
const resultCard = (page: Page) => results(page).locator("[data-surface=result]").first();

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("button in the panel of the result", () => {
    for (const [name, path] of [
        ["the capacity", "./"],
        ["the amount", "./?objectif=montant"],
    ] as const) {
        test(`${name} has it under the card, without help`, async ({ page }) => {
            await page.goto(path);

            await expect(openButton(page)).not.toHaveAttribute("aria-describedby", /.+/);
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
        test(`from ${name}: its address, its tab title, ${marked} marked, and the focus on the switch of the simulation`, async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 500 });
            await page.goto(path);
            await openButton(page).focus();

            await page.keyboard.press("Enter");

            await expect(simulationSwitch(page)).toBeFocused();
            await expect(simulationSwitch(page)).toBeChecked();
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
        await expect(
            results(page).getByText("Saisissez une hausse ou ajoutez un versement pour voir la nouvelle date de fin et l’argent économisé.")
        ).toBeVisible();
        await expect(results(page).getByRole("heading", { level: 3 })).toHaveCount(0);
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
        await expect(page).toHaveTitle(/^(?!Votre prêt en détail)/);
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

        await expect(originTitle(page, "Combien pouvez-vous emprunter ?")).toBeFocused();
        await expect(page).toHaveURL(/\/pret-immo\/$/);
        await expectOriginKept(page);
        await page.goForward();
        await expect(title(page)).toBeFocused();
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
        await expect(page).toHaveTitle(/^(?!Votre prêt en détail)/);
        expect(await historyLength(page)).toBe(length);
    });
});

// The first of the two parts of the zone of the simulation: the form.
const formZone = (page: Page) => simulationZone(page).locator("> div").first();
const addButton = (page: Page) => page.getByRole("button", { name: "Ajouter un versement" });
const paymentButton = (page: Page, rank: number) => page.getByRole("button", { name: new RegExp(`^Versement ${rank}(?!\\d)`) });
const payment = (page: Page, rank: number) => page.getByRole("region", { name: new RegExp(`^Versement ${rank}(?!\\d)`) });
const amountField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Montant", exact: true });
const numberField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Avec la mensualité n°", exact: true });
const feeField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Indemnités de remboursement anticipé", exact: true });
const choice = (page: Page, rank: number, name: "Finir plus tôt" | "Payer moins chaque mois") => payment(page, rank).getByRole("radio", { name });
const removeButton = (page: Page, rank: number) => payment(page, rank).getByRole("button", { name: "Supprimer ce versement" });
// A line of “Ce que vous remboursez” with a simulation: its amounts without and with it.
const repaidCells = (page: Page, row: RegExp) => costsTable(page, "Ce que vous remboursez").getByRole("row", { name: row }).getByRole("cell");
const savings = (page: Page) => results(page).locator("dl > div");
const status = (page: Page) => results(page).getByRole("status");
const invitation = (page: Page) =>
    results(page).getByText("Saisissez une hausse ou ajoutez un versement pour voir la nouvelle date de fin et l’argent économisé.");

const addPayment = async (page: Page, amount: string, installmentNumber: string) => {
    const rank = (await page.getByRole("button", { name: /^Versement \d/ }).count()) + 1;
    await addButton(page).click();
    await amountField(page, rank).fill(amount);
    await numberField(page, rank).fill(installmentNumber);
};

// The screen reads the month of the first installment in the browser: a fixed clock makes the dates known.
const openInMonth = async (page: Page, month: string) => {
    await page.clock.setFixedTime(new Date(`${month}-15T12:00:00`));
    await page.goto("./");
    await openFromButton(page);
};

test.describe("one-off payments", () => {
    test.beforeEach(async ({ page }) => {
        // The first installment of the examples of the issue.
        await openInMonth(page, "2027-02");
    });

    test("there is none at first: the block says what a payment is, and has the button that adds one", async ({ page }) => {
        await expect(page.getByRole("heading", { level: 3, name: "Versements en une fois" })).toBeVisible();
        await expect(page.getByText("Une somme en plus, au moment de votre choix. Exemple : 20 000 € après 5 ans.")).toBeVisible();
        await expect(page.getByRole("button", { name: /^Versement \d/ })).toHaveCount(0);
        await expect(page.getByText(/^Aucun versement/)).toHaveCount(0);
        await expect(addButton(page).locator("svg")).toHaveAttribute("aria-hidden", "true");
        await expect(invitation(page)).toBeVisible();
    });

    test("the title of a payment is one level under the title of its block", async ({ page }) => {
        await addButton(page).click();

        await expect(formZone(page).getByRole("heading", { level: 4 })).toHaveText(/^Versement 1/);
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
        await expect(invitation(page)).toBeVisible();
    });

    test("20 000 € with the n° 60 finishes earlier: card, saving, costs and announcement", async ({ page }) => {
        await addPayment(page, "20000", "60");

        await expect(paymentButton(page, 1)).toHaveText("Versement 1 20 000 €, mensualité n° 60, finir plus tôt");
        await expect(numberField(page, 1)).toHaveAccessibleDescription("Après 5 ans, en janvier 2032.");
        await expect(feeField(page, 1)).toHaveValue("380");
        await expect(feeField(page, 1)).toHaveAccessibleDescription("€. Maximum légal. Votre contrat peut prévoir moins.");
        await expect(resultCard(page)).toContainText("Votre prêt finit");
        await expect(resultCard(page)).toContainText("3 ans et 7 mois plus tôt");
        await expect(resultCard(page)).toContainText("en juin 2048 au lieu de janvier 2052");
        await expect(results(page).getByRole("heading", { level: 3 })).toHaveText(["Votre économie"]);
        await expect(savings(page)).toHaveText([
            /^Intérêts en moins\s*19\s886\s€$/,
            /^Indemnités de remboursement anticipé\s*maximum légal\s*−\s380\s€$/,
            /^Économie finale\s*19\s506\s€$/,
        ]);
        await expect(repaidCells(page, /^Intérêts/)).toHaveText(["96 936 €", "77 050 €"]);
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
        await expect(resultCard(page)).toContainText("en janvier 2037 au lieu de janvier 2052");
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
            // The payment is still open: its block shows the warning, and its header does not repeat it.
            "Versement 1 15 000 €, mensualité n° 120, finir plus tôt",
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

const monthField = (page: Page) => page.getByRole("combobox", { name: "Mois", exact: true });
const yearField = (page: Page) => field(page, "Année");
const increaseField = (page: Page) => field(page, "Montant de la hausse");
const startField = (page: Page) => field(page, "À partir de la mensualité n°");
const errorGroup = (page: Page) => results(page).getByRole("group", { name: "Résultat non calculé" });

test.describe("entries of the simulation", () => {
    test("are in three blocks, each under a thin line: the start of the loan, each month, one-off", async ({ page }) => {
        await openFromButton(page);

        await expect(formZone(page).locator("h2, h3, legend, form label")).toHaveText([
            "Simuler des remboursements anticipés",
            "Début du prêt",
            "Mois",
            "Année",
            "Hausse de la mensualité",
            "Montant de la hausse",
            "À partir de la mensualité n°",
            "Versements en une fois",
        ]);
        await expect(formZone(page).getByRole("heading", { level: 3 })).toHaveText(["Hausse de la mensualité", "Versements en une fois"]);
        await expect(formZone(page).locator("form > div")).toHaveText([
            /^Début du prêt\s*Mois de la première mensualité\. Sert à afficher les dates, ne change pas les montants\./,
            /^Chaque mois\s*Hausse de la mensualité\s*Une somme en plus tous les mois\./,
            /^Ponctuel\s*Versements en une fois\s*Une somme en plus, au moment de votre choix\./,
        ]);
        for (const block of await formZone(page).locator("form > div").all()) {
            // oxlint-disable-next-line no-await-in-loop -- one block after the other
            await expect(block).toHaveCSS("border-top", "1px solid rgb(207, 218, 215)");
        }
    });
});

test.describe("start of the loan", () => {
    test("is the current month at first, in French, and serves the dates", async ({ page }) => {
        await openInMonth(page, "2026-12");

        await expect(page.getByRole("group", { name: "Début du prêt" })).toHaveAccessibleDescription(
            "Mois de la première mensualité. Sert à afficher les dates, ne change pas les montants."
        );
        await expect(monthField(page).locator("option:checked")).toHaveText("décembre");
        await expect(yearField(page)).toHaveValue("2026");
        await expect(startField(page)).toHaveAccessibleDescription("De 1 à 299. Après 1 an, en décembre 2027. Souvent possible après un ou deux ans.");
    });

    test("a change of year moves the dates to the next year", async ({ page }) => {
        await openInMonth(page, "2026-12");
        await monthField(page).selectOption("février");
        await yearField(page).fill("2027");
        await addPayment(page, "20000", "60");

        await expect(numberField(page, 1)).toHaveAccessibleDescription("Après 5 ans, en janvier 2032.");
        await expect(startField(page)).toHaveAccessibleDescription("De 1 à 299. Après 1 an, en février 2028. Souvent possible après un ou deux ans.");
        await expect(resultCard(page)).toContainText("en juin 2048 au lieu de janvier 2052");
    });

    for (const [name, empty] of [
        ["month", (page: Page) => monthField(page).selectOption("Non précisé")],
        ["year", (page: Page) => yearField(page).fill("")],
    ] as const) {
        test(`without its ${name}, the screen gives durations and no date`, async ({ page }) => {
            await openInMonth(page, "2027-02");
            await addPayment(page, "20000", "60");

            await empty(page);

            await expect(numberField(page, 1)).toHaveAccessibleDescription("Après 5 ans.");
            await expect(startField(page)).toHaveAccessibleDescription("De 1 à 299. Après 1 an. Souvent possible après un ou deux ans.");
            await expect(resultCard(page)).toContainText("après 21 ans et 5 mois au lieu de 25 ans");
        });
    }

    test("a year out of 2000 to 2100 shows an error under the field, and keeps the result without dates", async ({ page }) => {
        await openInMonth(page, "2027-02");
        await addPayment(page, "20000", "60");

        await yearField(page).fill("1999");

        await expect(yearField(page)).toHaveAttribute("aria-invalid", "true");
        await expect(yearField(page)).toHaveAccessibleDescription("L’année doit être comprise entre 2000 et 2100 De 2000 à 2100.");
        await expect(errorGroup(page)).toHaveCount(0);
        await expect(resultCard(page)).toContainText("après 21 ans et 5 mois au lieu de 25 ans");
    });
});

test.describe("increase of the installment", () => {
    test.beforeEach(async ({ page }) => {
        await openInMonth(page, "2027-02");
    });

    test("is empty at first, from the n° 13", async ({ page }) => {
        await expect(page.getByRole("heading", { level: 3, name: "Hausse de la mensualité" })).toBeVisible();
        await expect(increaseField(page)).toHaveValue("");
        await expect(increaseField(page)).toHaveAccessibleDescription("€ par mois. Si votre contrat permet de moduler la mensualité.");
        await expect(startField(page)).toHaveValue("13");
        await expect(invitation(page)).toBeVisible();
    });

    test("starts from the n° 11 on a loan of one year, while the user does not change it", async ({ page }) => {
        const duration = () => page.getByRole("slider", { name: "Durée du prêt" });
        await backLink(page).click();
        await duration().fill("1");
        await openFromButton(page);
        await expect(startField(page)).toHaveValue("11");

        await backLink(page).click();
        await duration().fill("25");
        await openFromButton(page);
        await expect(startField(page)).toHaveValue("13");
    });

    test("alone, finishes earlier, without fees, with the new installment in the card", async ({ page }) => {
        await increaseField(page).fill("100");

        await expect(resultCard(page)).toContainText("3 ans et 7 mois plus tôt");
        await expect(resultCard(page)).toContainText("en juin 2048 au lieu de janvier 2052");
        await expect(resultCard(page)).toContainText("Mensualité de crédit : 1 010,00 € à partir de la 13e");
        await expect(savings(page)).toHaveText([/^Intérêts en moins\s*15\s040\s€$/, /^Économie finale\s*15\s040\s€$/]);
        await expect(status(page)).toHaveText("Votre prêt finit 3 ans et 7 mois plus tôt, économie finale : 15 040 €.");
        await expect(invitation(page)).toHaveCount(0);
    });

    test("adds up with two payments of different choices, as in the mockup", async ({ page }) => {
        await increaseField(page).fill("100");
        await addPayment(page, "20000", "60");
        await addPayment(page, "15000", "120");
        await choice(page, 2, "Payer moins chaque mois").check();

        await expect(resultCard(page)).toContainText("6 ans et 6 mois plus tôt");
        await expect(resultCard(page)).toContainText("Mensualité de crédit : 837,21 € à partir de la 121e");
        await expect(savings(page).first()).toContainText("32 882 €");
    });

    test("after the end of the loan, does not count and says it under the number", async ({ page }) => {
        await addPayment(page, "60000", "60");
        await increaseField(page).fill("100");
        await startField(page).fill("250");

        await expect(startField(page)).toHaveAccessibleDescription(
            "De 1 à 299. Après 20 ans et 9 mois, en novembre 2047. Souvent possible après un ou deux ans. Le prêt est déjà remboursé : cette hausse ne compte pas"
        );
        await expect(resultCard(page)).toContainText("9 ans et 8 mois plus tôt");
        await expect(resultCard(page)).not.toContainText("Mensualité de crédit");
    });

    test("does not check the number without an amount", async ({ page }) => {
        await startField(page).fill("400");

        await expect(startField(page)).not.toHaveAttribute("aria-invalid", "true");
        await expect(startField(page)).toHaveAccessibleDescription("De 1 à 299. Souvent possible après un ou deux ans.");
        await increaseField(page).fill("0");
        await expect(errorGroup(page)).toHaveCount(0);
    });

    test("with an amount, an empty number is an error, with a link to its field", async ({ page }) => {
        await increaseField(page).fill("100");
        await startField(page).fill("");

        await expect(startField(page)).toHaveAttribute("aria-invalid", "true");
        await expect(startField(page)).toHaveAccessibleDescription(
            "Veuillez saisir le numéro de la mensualité De 1 à 299. Souvent possible après un ou deux ans."
        );
        await expect(errorGroup(page)).toContainText("Corrigez ce champ pour voir ce que vous gagnez :");
        await expect(resultCard(page)).toHaveCount(0);
        await expect(status(page)).toHaveText("Résultat non calculé. Champs à corriger : Hausse de la mensualité : mensualité n°.");

        await errorGroup(page).getByRole("link", { name: "Hausse de la mensualité : mensualité n°" }).click();
        await expect(startField(page)).toBeFocused();
        await expect(page).toHaveURL(/\?ecran=remboursements$/);
    });

    test("a negative amount is an error, listed before the payments", async ({ page }) => {
        await addPayment(page, "-5", "60");
        await increaseField(page).fill("-100");

        await expect(increaseField(page)).toHaveAttribute("aria-invalid", "true");
        await expect(increaseField(page)).toHaveAccessibleDescription(/La hausse de la mensualité ne peut pas être négative/);
        await expect(errorGroup(page).getByRole("link")).toHaveText(["Hausse de la mensualité : montant", "Versement 1 : montant"]);
        await errorGroup(page).getByRole("link", { name: "Hausse de la mensualité : montant" }).click();
        await expect(increaseField(page)).toBeFocused();
    });

    test("keeps every input when the screen changes, even emptied", async ({ page }) => {
        await monthField(page).selectOption("mars");
        await yearField(page).fill("");
        await increaseField(page).fill("100");
        await startField(page).fill("24");

        await backLink(page).click();
        await openFromButton(page);

        await expect(monthField(page).locator("option:checked")).toHaveText("mars");
        await expect(yearField(page)).toHaveValue("");
        await expect(increaseField(page)).toHaveValue("100");
        await expect(startField(page)).toHaveValue("24");
    });
});

// The texts of every year take their place in the chart: only those of the chosen year, or of the loan, are visible.
const chartSentence = (page: Page) => chart(page).locator("p:visible").first();
const legendRows = (page: Page) => chart(page).locator("dl:visible > div");
// The two hidden lists: the columns, then the labels of the axis.
const columns = (page: Page) => chart(page).locator("[aria-hidden='true']").nth(0).locator("> *");
const axisLabels = async (page: Page) =>
    (await chart(page).locator("[aria-hidden='true']").nth(1).locator("> *").allTextContents()).filter((text) => text !== "");
const borderStyle = (target: Locator) => target.evaluate((element) => getComputedStyle(element).borderTopStyle);
const dashedColumns = async (page: Page) => {
    const styles = await Promise.all((await columns(page).all()).map(borderStyle));
    return styles.filter((style) => style === "dashed").length;
};
const table = (page: Page) => page.getByRole("table", { name: "Tableau d’amortissement" });
const tableRow = (page: Page, period: number) =>
    table(page)
        .locator("tbody tr")
        .nth(period - 1)
        .locator("th, td");
const chartNote = (page: Page, start: string) =>
    chart(page).getByText(
        `Année du prêt. ${start}Une année = 12 mensualités, à partir du début du prêt. Survolez ou touchez une colonne pour voir ses montants. Les montants de chaque année sont dans le tableau d’amortissement.`,
        {
            exact: true,
        }
    );
const GAINED = "En pointillés : les années que vous ne payez plus. ";
// A line of the legend: the name, then the amounts, in two elements.
const legendRow = (name: string, amounts: string) => new RegExp(`^${name}\\s*${amounts.replace(/ /g, "\\s")}$`);
const COLUMNS = ["Année", "Capital remboursé", "Intérêts", "Total remboursé", "Capital restant dû"];

// The loan of the board “deux”: 176 064,32 € with an insurance of 0,30 % of the initial capital, +100 € a month and two payments.
const openBoardWithTwoPayments = async (page: Page) => {
    await page.goto("./?objectif=montant");
    await field(page, "Capital à emprunter").fill("176064,32");
    await chooseInsuranceRate(page);
    await openFromButton(page);
    await increaseField(page).fill("100");
    await addPayment(page, "20000", "60");
    await addPayment(page, "15000", "120");
    await choice(page, 2, "Payer moins chaque mois").check();
};

test.describe("chart and table with early repayment", () => {
    test("two payments and an increase: the sentence, the legend and the part of the payments", async ({ page }) => {
        await openBoardWithTwoPayments(page);

        await expect(chartSentence(page)).toHaveText(
            "Avec vos versements. À partir de la 4e année, vos mensualités remboursent plus de capital que d’intérêts."
        );
        await expect(legendRows(page)).toHaveText([
            legendRow("Capital remboursé par les mensualités", "4 304 € la première année, 4 696 € la dernière"),
            legendRow("Versements en une fois", "35 000 € au total"),
            legendRow("Intérêts", "6 616 € la première année, 50 € la dernière"),
            legendRow("Assurance", "528 € la première année, 264 € la dernière"),
        ]);
        const swatch = await legendRows(page)
            .nth(1)
            .evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
        expect(swatch).toBe("rgb(10, 67, 61)");
        // The fifth year, from the bottom: the capital of the installments, the payment, the interest, the insurance.
        const fifth = columns(page).nth(4).locator("> *");
        await expect(fifth).toHaveCount(4);
        await expect(fifth.nth(1)).toHaveCSS("background-color", "rgb(10, 67, 61)");
        const [capital, oneOffPayment] = await Promise.all([box(fifth.nth(0)), box(fifth.nth(1))]);
        expect(oneOffPayment.y + oneOffPayment.height).toBeLessThan(capital.y);
    });

    test("the gained years are dashed columns of 12 installments, on the axis of the loan without early repayment", async ({ page }) => {
        await openBoardWithTwoPayments(page);

        await expect(columns(page)).toHaveCount(25);
        expect(await dashedColumns(page)).toBe(6);
        expect(await borderStyle(columns(page).nth(18))).toBe("none");
        expect(await borderStyle(columns(page).nth(19))).toBe("dashed");
        expect(await axisLabels(page)).toEqual(["1", "5", "10", "15", "20", "25"]);
        const [highest, gained] = await Promise.all([box(columns(page).nth(4)), box(columns(page).nth(24))]);
        expect(gained.height / highest.height).toBeCloseTo(10920 / 32648.19, 2);
        expect(gained.y + gained.height).toBeCloseTo(highest.y + highest.height, 0);
        await expect(chartNote(page, GAINED)).toBeVisible();
    });

    test("the table has a column for the payments, after the capital of the installments", async ({ page }) => {
        await openBoardWithTwoPayments(page);
        await tableButton(page).click();

        await expect(table(page).getByRole("columnheader")).toHaveText([
            "Année",
            "Capital remboursé",
            "Versements en une fois",
            "Intérêts",
            "Assurance",
            "Total remboursé",
            "Capital restant dû",
        ]);
        await expect(table(page).locator("tbody tr")).toHaveCount(19);
        await expect(tableRow(page, 5)).toHaveText(["5", "6 377,68 €", "20 000,00 €", "5 742,32 €", "528,19 €", "32 648,19 €", "127 639,20 €"].map(asRead));
        await page.getByRole("radio", { name: "mois par mois" }).check();
        await expect(tableRow(page, 60).nth(2)).toHaveText(asRead("20 000,00 €"));
    });

    test("without early repayment, is the chart of the loan: no payments, no prefix and no dashed column", async ({ page }) => {
        await openFromButton(page);

        await expect(chartSentence(page)).toHaveText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
        await expect(legendRows(page)).toHaveCount(2);
        await expect(chart(page).locator("dt:visible")).toHaveText(["Capital remboursé", "Intérêts"]);
        expect(await dashedColumns(page)).toBe(0);
        await expect(chartNote(page, "")).toBeVisible();
        await tableButton(page).click();
        await expect(table(page).getByRole("columnheader")).toHaveText(COLUMNS);
        await expect(table(page).locator("tbody tr")).toHaveCount(25);
        await expect(tableRow(page, 1).nth(1)).toHaveText(asRead("4 304,00 €"));
    });

    test("an increase alone names it, without column of payments", async ({ page }) => {
        await openFromButton(page);
        await increaseField(page).fill("100");

        await expect(chartSentence(page)).toHaveText(
            "Avec votre hausse de mensualité. À partir de la 4e année, vos mensualités remboursent plus de capital que d’intérêts."
        );
        await expect(legendRows(page)).toHaveCount(2);
        await expect(chartNote(page, GAINED)).toBeVisible();
        await tableButton(page).click();
        await expect(table(page).getByRole("columnheader")).toHaveText(COLUMNS);
    });

    test("a payment that keeps the end date has its part, without dashed column", async ({ page }) => {
        await openFromButton(page);
        await addPayment(page, "20000", "60");
        await choice(page, 1, "Payer moins chaque mois").check();

        await expect(chartSentence(page)).toHaveText(
            "Avec vos versements. À partir de la 8e année, vos mensualités remboursent plus de capital que d’intérêts."
        );
        await expect(legendRows(page).nth(1)).toHaveText(legendRow("Versements en une fois", "20 000 € au total"));
        expect(await dashedColumns(page)).toBe(0);
        await expect(chartNote(page, "")).toBeVisible();
    });

    test("a loan repaid in its first year has one full column, and no year of crossing", async ({ page }) => {
        await openFromButton(page);
        await addPayment(page, "200000", "6");

        await expect(chartSentence(page)).toHaveText("Avec vos versements.");
        await expect(legendRows(page)).toHaveText([
            legendRow("Capital remboursé par les mensualités", "2 132 €"),
            legendRow("Versements en une fois", "173 933 € au total"),
            legendRow("Intérêts", "3 328 €"),
        ]);
        await expect(columns(page)).toHaveCount(25);
        expect(await dashedColumns(page)).toBe(24);
        const [full, list] = await Promise.all([box(columns(page).first()), box(chart(page).locator("[aria-hidden='true']").first())]);
        expect(full.height).toBeCloseTo(list.height, 0);
    });

    test("an error shows the chart and the table of the loan itself, still open", async ({ page }) => {
        await openFromButton(page);
        await addPayment(page, "20000", "60");
        await tableButton(page).click();
        await expect(table(page).getByRole("columnheader", { name: "Versements en une fois" })).toBeVisible();

        await numberField(page, 1).fill("320");

        await expect(chartSentence(page)).toHaveText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
        await expect(table(page).getByRole("columnheader")).toHaveText(COLUMNS);

        await numberField(page, 1).fill("60");
        await expect(chartSentence(page)).toContainText("Avec vos versements.");
        await expect(table(page).getByRole("columnheader", { name: "Versements en une fois" })).toBeVisible();
    });

    test("the detail without the simulation has the chart and the table of the loan without early repayment", async ({ page }) => {
        await openFromButton(page);
        await addPayment(page, "20000", "60");
        await backLink(page).click();
        await detailButton(page).click();

        await expect(chartSentence(page)).toHaveText("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
        await expect(legendRows(page)).toHaveText([
            legendRow("Capital remboursé", "4 304 € la première année, 10 699 € la dernière"),
            legendRow("Intérêts", "6 616 € la première année, 221 € la dernière"),
        ]);
        await expect(columns(page)).toHaveCount(25);
        expect(await dashedColumns(page)).toBe(0);
        await expect(chartNote(page, "")).toBeVisible();
        await tableButton(page).click();
        await expect(table(page).getByRole("columnheader")).toHaveText(COLUMNS);
    });

    for (const width of [320, 768, 1280]) {
        for (const textSize of ["100 %", "200 %"]) {
            test(`at ${width} px and a text of ${textSize}, the chart and the open table stay on the screen`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await openBoardWithTwoPayments(page);
                await tableButton(page).click();
                await expectOpened(tableButton(page));
                if (textSize === "200 %") await doubleTextSize(page);

                expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
                const block = chart(page);
                for (const part of [block.locator("h2"), chartSentence(page), block.locator("dl:visible"), block.locator("p").last()]) {
                    // oxlint-disable-next-line no-await-in-loop -- one part after the other
                    expect(await clippedElements(part)).toEqual([]);
                }
                // The labels of the axis are wider than their column on purpose.
                for (const label of await block.locator("[aria-hidden='true']").nth(1).locator("> *").all()) {
                    // oxlint-disable-next-line no-await-in-loop -- one label after the other
                    const { x, width: labelWidth } = await box(label);
                    expect(x + labelWidth).toBeLessThanOrEqual(width + 1);
                }
                expect((await new AxeBuilder({ page }).include("#loan-capacity > div:last-child").analyze()).violations).toEqual([]);
            });
        }
    }
});

// The example of the chart, with 20 000 € paid with the installment n° 60.
const openExampleWithPayment = async (page: Page) => {
    await fillYearExample(page);
    await openFromButton(page);
    await addPayment(page, "20000", "60");
};

test.describe("choice of a year with early repayment", () => {
    const hoverYear = (page: Page, year: number) =>
        columns(page)
            .nth(year - 1)
            .hover();

    test("the 5th year of the example adds the payment", async ({ page }) => {
        await openExampleWithPayment(page);

        await hoverYear(page, 5);

        await expect(chartSentence(page)).toHaveText(asRead("5e année : vous remboursez 34 561 €."));
        await expect(legendRows(page)).toHaveText([
            legendRow("Capital remboursé par les mensualités", "6 406 €"),
            legendRow("Versements en une fois", "20 000 €"),
            legendRow("Intérêts", "7 559 €"),
            legendRow("Assurance", "597 €"),
            legendRow("Capital restant dû", "175 420 €"),
        ]);
    });

    test("the 8th year keeps the line of the payments at 0 €", async ({ page }) => {
        await openExampleWithPayment(page);

        await hoverYear(page, 8);

        await expect(chartSentence(page)).toHaveText(asRead("8e année : vous remboursez 14 434 €."));
        await expect(legendRows(page)).toHaveText([
            legendRow("Capital remboursé par les mensualités", "8 013 €"),
            legendRow("Versements en une fois", "0 €"),
            legendRow("Intérêts", "5 952 €"),
            legendRow("Assurance", "470 €"),
            legendRow("Capital restant dû", "152 266 €"),
        ]);
    });

    test("the 24th year is gained: the sentence only, also above its low column", async ({ page }) => {
        await openExampleWithPayment(page);
        const list = chart(page).locator("[aria-hidden='true']").first();
        await list.scrollIntoViewIfNeeded();
        const [columnList, gained] = await Promise.all([box(list), box(columns(page).nth(23))]);
        expect(gained.y).toBeGreaterThan(columnList.y + 100);

        await page.mouse.move(gained.x + gained.width / 2, columnList.y + 1);

        await expect(chartSentence(page)).toHaveText("24e année : vous ne payez plus rien.");
        await expect(chart(page).locator("dl:visible")).toHaveCount(0);
    });

    for (const width of [320, 768, 1280]) {
        test(`at ${width} px, the chart does not move from a year to another, gained years included`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await openExampleWithPayment(page);

            await expectChartStillOnEveryYear(page, chart(page));
        });
    }
});

// Every block of the screen: a warning, a payment that repays the loan, one after the end, a changed fee, a table with insurance.
const fillEveryState = async (page: Page) => {
    // The longest month, and an increase that the payment of 200 000 € leaves after the end.
    await monthField(page).selectOption("septembre");
    await increaseField(page).fill("100");
    await startField(page).fill("250");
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
                expect(await clippedElements(costsZone(page))).toEqual([]);
                // The icon of an alert of Mantine is larger than its box, on every screen.
                expect((await clippedElements(results(page))).filter((name) => !name.includes("mantine-Alert-icon"))).toEqual([]);
            };
            await check();

            await numberField(page, 1).fill("320");
            await increaseField(page).fill("-100");
            await startField(page).fill("");
            await yearField(page).fill("1999");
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
            expect(await clippedElements(costsZone(page))).toEqual([]);
            await expect(repaidCells(page, /^Assurance/)).toHaveCount(2);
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
            // The chart and the table have their own tests: here, the header, the costs and the simulation.
            for (const zone of [detailHeader(page), costsZone(page), simulationZone(page)]) {
                // oxlint-disable-next-line no-await-in-loop -- one zone after the other
                expect(await clippedElements(zone)).toEqual([]);
            }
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

test.describe("what screen readers get", () => {
    test("the message says that the result is gone, and which payment needs attention", async ({ page }) => {
        await openFromButton(page);
        await expect(status(page)).toHaveText(/^Aucun remboursement anticipé compté\. Fin du prêt : \S+ \d{4}\.$/);
        await addPayment(page, "10000", "60");
        await expect(status(page)).toContainText("Versement 1 : votre contrat peut le refuser.");

        await removeButton(page, 1).click();

        await expect(status(page)).toHaveText(/^Aucun remboursement anticipé compté\. Fin du prêt : \S+ \d{4}\.$/);
    });

    test("each table of the costs has its visible title as name", async ({ page }) => {
        await openFromButton(page);
        await addPayment(page, "20000", "60");

        await expect(costsTable(page, "Ce que vous remboursez")).toBeVisible();
        await expect(costsTable(page, "Ce que le prêt coûte")).toBeVisible();
    });

    test("at 320 px and a text of 200 %, the two totals over 100 000 € stay in their columns and do not touch", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto("./?objectif=montant");
        await doubleTextSize(page);
        await field(page, "Capital à emprunter").fill("300000");
        await openButton(page).click();
        await addPayment(page, "20000", "60");

        // The width of the text, which can be larger than its cell.
        const [without, withRepayment] = await repaidCells(page, /^Total remboursé/).evaluateAll((elements) =>
            elements.map((element) => {
                const range = document.createRange();
                range.selectNodeContents(element);
                const { left, right, top } = range.getBoundingClientRect();
                return { left, right, top };
            })
        );
        expect(withRepayment.top).toBe(without.top);
        expect(withRepayment.left).toBeGreaterThan(without.right);
        expect(withRepayment.right).toBeLessThanOrEqual(320);
    });

    test("the message names the year in error with the other fields in error", async ({ page }) => {
        await openFromButton(page);
        await addPayment(page, "20000", "400");
        await yearField(page).fill("1999");

        await expect(status(page)).toHaveText(
            "Résultat non calculé. Champs à corriger : Versement 1 : mensualité n°. L’année doit être comprise entre 2000 et 2100."
        );
    });

    test("the arrow of the list of months is hidden", async ({ page }) => {
        await openFromButton(page);

        await expect(page.locator(".mantine-NativeSelect-section svg")).toHaveAttribute("aria-hidden", "true");
    });

    test("the button that removes a payment names it", async ({ page }) => {
        await openFromButton(page);
        await addPayment(page, "20000", "60");

        await expect(removeButton(page, 1)).toHaveAccessibleName("Supprimer ce versement (versement 1)");
    });
});

test("a capital under one cent opens the screen", async ({ page }) => {
    await page.goto("./?objectif=montant");
    await field(page, "Capital à emprunter").fill("0,004");
    await openButton(page).click();

    await expect(title(page)).toBeVisible();
    await expect(chart(page)).toBeVisible();
});
