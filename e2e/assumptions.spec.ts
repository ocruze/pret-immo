import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { clippedElements, doubleTextSize, expectOpened, horizontalOverflow, states } from "./helpers";

const TERMS = [
    "Revenu mensuel",
    "Crédits en cours",
    "Taux d’intérêt",
    "Garantie",
    "Budget mensuel",
    "Taux d’endettement",
    "Mensualité",
    "Mois le plus élevé",
    "TAEG",
    "Ce que le TAEG ne compte pas",
    "Coût de l’achat",
    "Épargne conservée",
    "Carte de l’achat",
    "Taux moyens",
    "Remboursement anticipé",
    "Indemnités de remboursement anticipé",
    "Arrondis",
];

const button = (page: Page) => page.getByRole("button", { name: "Comment c’est calculé" });
const terms = (page: Page) => page.locator("#hypotheses dt");
const definition = (page: Page, term: string) => page.locator("#hypotheses dt", { hasText: new RegExp(`^${term}$`) }).locator("xpath=following-sibling::dd[1]");
const openByHeaderLink = async (page: Page) => {
    await page
        .getByRole("banner")
        .getByRole("link", { name: /^(Comment c’est calculé|Le calcul)$/ })
        .click();
    await expect(button(page)).toHaveAttribute("aria-expanded", "true");
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("how it is calculated", () => {
    test("the section is named “Comment c’est calculé”, and the old name is gone", async ({ page }) => {
        await expect(button(page)).toBeVisible();
        await expect(page.getByText("Hypothèses (pédagogiques)")).toHaveCount(0);
        await expect(page.locator("#hypotheses")).toHaveCount(1);
    });

    test("the list has the seventeen terms, in order", async ({ page }) => {
        await openByHeaderLink(page);

        await expect(page.locator("#hypotheses dl")).toHaveCount(1);
        await expect(terms(page)).toHaveText(TERMS);
    });

    for (const [term, phrases] of Object.entries({
        "Revenu mensuel": ["Le revenu net avant impôt, sans les revenus exceptionnels.", "La banque ne retient qu’une partie des loyers."],
        "Crédits en cours": [
            "Toutes les mensualités, assurance comprise : auto, consommation, immobilier.",
            "Un prêt relais ne compte pas s’il finance au plus 80 % de la valeur nette du bien vendu.",
        ],
        "Taux d’intérêt": ["Le taux nominal annuel, sans l’assurance ni les frais."],
        Garantie: [
            "Une caution passe par un organisme",
            "Une hypothèque porte sur le bien",
            "frais d’inscription",
            "l’hypothèque légale spéciale du prêteur de deniers",
            "Elle remplace le privilège de prêteur de deniers (PPD) depuis le 1er janvier 2022.",
        ],
        "Budget mensuel": [
            "35 % du revenu net avant impôt, moins les mensualités des crédits en cours, assurance comprise",
            "Haut Conseil de stabilité financière (HCSF)",
            "Le budget est un plafond : il couvre la mensualité de crédit et l’assurance.",
        ],
        "Taux d’endettement": [
            "Le total des crédits par mois divisé par le revenu.",
            "la mensualité de crédit, l’assurance du mois le plus élevé et les crédits en cours",
            "La limite d’endettement est de 35 % du revenu.",
            "L’objectif « Un montant précis »",
            "la capacité d’emprunt et le revenu nécessaire pour revenir à 35 %",
            "Le simulateur n’applique pas la dérogation du HCSF : il la signale seulement.",
            "Une banque peut accepter un dossier au-dessus de la limite pour une part réduite de ses prêts.",
        ],
        Mensualité: ["Sans remboursement anticipé, la mensualité de crédit est constante.", "Le taux mensuel est le taux nominal annuel divisé par 12."],
        "Mois le plus élevé": [
            "Le simulateur retient le mois le plus cher, le HCSF l’année la plus chère.",
            "Si l’assurance porte sur le capital restant dû, le résultat est un peu plus prudent.",
        ],
        TAEG: [
            "Il exprime le coût complet du prêt : intérêts, assurance et frais.",
            "taux de rendement interne",
            "Les frais de dossier, de courtage et de garantie comptent comme payés au départ.",
            "Toute l’assurance saisie est comptée, même la part que la banque n’exige pas.",
        ],
        "Ce que le TAEG ne compte pas": ["Les frais de notaire de l’achat, de compte bancaire et d’évaluation du bien."],
        "Coût de l’achat": [
            "Le prix du bien plus les frais d’achat.",
            "Le capital emprunté est le coût de l’achat, plus la garantie payée avec le prêt, moins l’apport utilisé.",
            "Si l’apport utilisé atteint le coût de l’achat, il n’y a pas d’emprunt.",
            "Le prix du bien est le capital emprunté, moins la garantie payée avec le prêt, plus l’apport disponible, moins les frais d’achat.",
        ],
        "Épargne conservée": [
            "L’apport disponible, moins l’apport utilisé, les frais de dossier et de courtage et la garantie payée comptant.",
            "Sans emprunt, ces frais ne sont pas déduits.",
        ],
        "Carte de l’achat": [
            "Plus une case est foncée, plus les intérêts sont élevés",
            "relatives aux intérêts les plus élevés de la carte",
            "Une case hachurée dépasse la limite d’endettement de 35 %",
        ],
        "Taux moyens": [
            "des taux moyens de novembre 2026 de l’Observatoire Crédit Logement/CSA : 3,44 % sur 15 ans, 3,69 % sur 20 ans et 3,72 % sur 25 ans",
            "Ces taux ne comptent ni l’assurance, ni la garantie.",
        ],
        "Remboursement anticipé": [
            "La hausse de la mensualité s’ajoute à la mensualité de crédit à partir du numéro saisi.",
            "La hausse dépend de votre contrat.",
            "Un versement en une fois réduit le capital restant dû juste après la mensualité du numéro saisi.",
            "Avec « Finir plus tôt », la mensualité de crédit ne change pas.",
            "Avec « Payer moins chaque mois », la mensualité de crédit baisse dans la même proportion que le capital restant dû.",
            "La date de fin prévue juste avant ce versement ne change pas.",
            "Votre contrat peut refuser un versement de 10 % ou moins du capital emprunté, sauf si ce versement solde le prêt.",
            "L’assurance s’arrête à la nouvelle fin du prêt.",
            "Un taux d’assurance sur le capital restant dû suit le nouveau capital.",
            "une année en pointillés a la hauteur de 12 mensualités de crédit d’origine, sans l’assurance",
        ],
        "Indemnités de remboursement anticipé": [
            "La banque peut demander des indemnités pour un versement en une fois, seulement si votre contrat les prévoit.",
            "six mois d’intérêts sur le capital remboursé, sans dépasser 3 % du capital restant dû avant le versement",
            "Le simulateur propose ce maximum, que vous pouvez modifier.",
            "Le simulateur ne compte pas d’indemnités pour une hausse de la mensualité.",
            "vente après un changement de lieu de travail, décès, fin forcée de l’activité professionnelle",
            "Dans ces cas, saisissez 0 €.",
            "L’économie finale est égale aux intérêts en moins, plus l’assurance en moins, moins les indemnités.",
        ],
        Arrondis: [
            "La capacité et la somme qui reste pour votre projet sont affichées à l’euro inférieur, pour ne jamais dépasser le budget.",
            "Le taux d’endettement est arrondi au dixième le plus proche, sans contredire le verdict",
            "au-dessus de la limite il vaut au moins 35,1 %, sous la limite au plus 35,0 %",
            "Le revenu nécessaire est affiché à l’euro supérieur.",
            "Les totaux sont arrondis à l’euro : un écart de 1 € entre deux totaux est possible.",
            "Les montants du tableau d’amortissement sont arrondis au centime : leur somme peut différer de quelques centimes du total affiché.",
            "Le montant qui suffit pour solder le prêt est affiché à l’euro supérieur.",
            "Les indemnités maximales sont arrondies à l’affichage seulement.",
            "le prix du bien part du capital arrondi à l’euro inférieur : la mensualité de « Financer un achat » peut différer d’un centime.",
        ],
    })) {
        test(`the point “${term}” keeps its key phrases`, async ({ page }) => {
            await openByHeaderLink(page);

            for (const phrase of phrases) {
                // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
                await expect(definition(page, term)).toContainText(phrase);
            }
        });
    }

    test("a line of text is at most 46 em wide", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await openByHeaderLink(page);

        const widths = await page
            .locator("#hypotheses dd")
            .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().width / parseFloat(getComputedStyle(element).fontSize)));
        expect(widths).toHaveLength(TERMS.length);
        for (const width of widths) expect(width).toBeLessThanOrEqual(46.01);
    });

    for (const [name, prepare] of Object.entries(states)) {
        test(`the section is shown, and the header link opens it, in ${name}`, async ({ page }) => {
            await prepare(page);

            await expect(button(page)).toHaveAttribute("aria-expanded", "false");
            await openByHeaderLink(page);
            await expect(terms(page)).toHaveText(TERMS);
        });

        test(`axe finds no violation with the section open in ${name}`, async ({ page }) => {
            await prepare(page);
            await openByHeaderLink(page);

            const { violations } = await new AxeBuilder({ page }).analyze();
            expect(violations).toEqual([]);
        });
    }

    for (const [width, height] of [
        [320, 640],
        [768, 800],
        [1280, 800],
    ]) {
        for (const [name, prepare] of Object.entries(states)) {
            for (const link of ["header", "footer"] as const) {
                test(`the ${link} link shows the title and the start of the text at ${width} px in ${name}`, async ({ page }) => {
                    await page.setViewportSize({ width, height });
                    await prepare(page);

                    const scope = link === "header" ? page.getByRole("banner") : page.getByRole("contentinfo");
                    await scope.getByRole("link", { name: /^(Comment c’est calculé|Le calcul)$/ }).click();

                    await expect(button(page)).toBeFocused();
                    await expect(button(page)).toBeInViewport();
                    await expect(terms(page).first()).toBeInViewport({ ratio: 1 });
                    await expect(definition(page, "Revenu mensuel")).toBeInViewport({ ratio: 1 });
                });
            }
        }
    }

    for (const [width, height] of [
        [320, 640],
        [768, 800],
        [1280, 800],
        [1280, 500],
    ]) {
        for (const [name, prepare] of Object.entries(states)) {
            test(`the link puts the title at the top of the screen, as far as the page allows, at ${width}x${height} px in ${name}`, async ({ page }) => {
                await page.setViewportSize({ width, height });
                await prepare(page);

                await openByHeaderLink(page);

                // The page grows while the panel opens: the scroll comes when the panel is full.
                await expect
                    .poll(() =>
                        page.evaluate(() => {
                            const top = document.querySelector("#hypotheses button")!.getBoundingClientRect().top;
                            const atEnd = window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 1;
                            return Math.abs(top) <= 1 || atEnd;
                        })
                    )
                    .toBe(true);
            });
        }
    }

    for (const width of [320, 768, 1280]) {
        test(`at text 200 %, the section shows all its text without overflow at ${width} px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await doubleTextSize(page);
            await openByHeaderLink(page);
            await expectOpened(button(page));

            expect(await clippedElements(page.locator("#hypotheses"))).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }
});
