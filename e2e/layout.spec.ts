import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { box, clippedElements, doubleTextSize, field, horizontalOverflow, openDetail, openSection, results, section } from "./helpers";

const title = (page: Page) => page.getByRole("heading", { level: 1, name: "Combien pouvez-vous emprunter ?" });
const formZone = (page: Page) => title(page).locator("xpath=..");
const bottomZone = (page: Page) => page.locator("#loan-capacity > div").last();

// The unit shown at the right of a field. Screen readers get it from the description instead.
const visibleUnit = (page: Page, unit: string) => page.locator("form [aria-hidden=true]").filter({ hasText: new RegExp(`^${unit}$`), visible: true });

const GREEN = "rgb(15, 90, 82)";

const openAllSections = async (page: Page) => {
    for (const name of ["Assurance emprunteur", "Garantie", "Frais de dossier et de courtage"]) {
        // oxlint-disable-next-line no-await-in-loop -- one section after the other
        await openSection(page, name);
    }
    await page.getByRole("radio", { name: "le taux annuel" }).check();
    await page.getByRole("radio", { name: "caution" }).check();
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(title(page)).toBeVisible();
});

test.describe("three zones", () => {
    test("at 1280 px the form is on the left, the panel on the right, and the rest below, all across the full width", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        const form = await box(formZone(page));
        const result = await box(results(page));
        const rest = await box(bottomZone(page));

        expect(form.x).toBe(0);
        expect(result.x).toBeGreaterThanOrEqual(form.x + form.width);
        expect(result.x + result.width).toBe(1280);
        expect(result.y).toBe(form.y);
        // 11 parts for the form, 10 for the panel.
        expect(form.width / (result.width - 2)).toBeCloseTo(1.1, 1);
        expect(rest.x).toBe(0);
        expect(rest.width).toBe(1280);
        expect(rest.y).toBeGreaterThanOrEqual(Math.max(form.y + form.height, result.y + result.height));
    });

    for (const width of [320, 768]) {
        test(`at ${width} px the panel goes under the form, and the rest under the panel`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            const form = await box(formZone(page));
            const result = await box(results(page));
            const rest = await box(bottomZone(page));

            expect([form.x, result.x, rest.x]).toEqual([0, 0, 0]);
            expect([form.width, result.width, rest.width]).toEqual([width, width, width]);
            expect(result.y).toBeGreaterThanOrEqual(form.y + form.height);
            expect(rest.y).toBeGreaterThanOrEqual(result.y + result.height);
        });
    }

    test("the form is white, the panel is pale green, and 2 px green lines separate the zones", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await expect(formZone(page)).toHaveCSS("background-color", "rgb(255, 255, 255)");
        await expect(results(page)).toHaveCSS("background-color", "rgb(238, 244, 242)");
        await expect(results(page)).toHaveCSS("border-left", `2px solid ${GREEN}`);
        await expect(bottomZone(page)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(bottomZone(page)).toHaveCSS("border-top", `2px solid ${GREEN}`);

        await page.setViewportSize({ width: 768, height: 900 });
        await expect(results(page)).toHaveCSS("border-top", `2px solid ${GREEN}`);
        await expect(results(page)).toHaveCSS("border-left-width", "0px");
    });

    test("the bottom zone of the screen of the loan has the assumptions only, closed", async ({ page }) => {
        await expect(bottomZone(page).getByRole("button")).toHaveCount(1);
        await expect(page.getByRole("button", { name: "Comment c’est calculé" })).toHaveAttribute("aria-expanded", "false");
    });

    test("the bottom zone of the detail has the amortization table, then the assumptions, both closed", async ({ page }) => {
        await openDetail(page);
        const table = page.getByRole("button", { name: "Tableau d’amortissement" });
        const assumptions = page.getByRole("button", { name: "Comment c’est calculé" });

        await expect(bottomZone(page).getByRole("button")).toHaveCount(2);
        await expect(table).toHaveAttribute("aria-expanded", "false");
        await expect(assumptions).toHaveAttribute("aria-expanded", "false");
        expect((await box(table)).y).toBeLessThan((await box(assumptions)).y);
    });

    test("the footer follows the zones without an extra margin", async ({ page }) => {
        await expect(page.getByRole("contentinfo")).toHaveCSS("margin-top", "0px");
    });

    test("the last line of the footer keeps its distance from the links", async ({ page }) => {
        const footer = page.getByRole("contentinfo");
        const lastLink = await box(footer.getByRole("link", { name: "Code source (licence MIT)" }));
        const lastLine = await box(footer.getByText("Règles vérifiées en"));
        expect(lastLine.y - (lastLink.y + lastLink.height)).toBeGreaterThanOrEqual(32);
    });

    test("the panel has a level 2 title, and stays in the page in an error and without capacity", async ({ page }) => {
        await expect(results(page).getByRole("heading", { level: 2, name: "Votre capacité d’emprunt" })).toBeVisible();

        await field(page, "Taux d’intérêt").fill("");
        await expect(results(page).getByRole("heading", { level: 2, name: "Votre capacité d’emprunt" })).toBeVisible();
        await expect(results(page).getByRole("group", { name: /^Résultat non calculé/ })).toBeVisible();

        await field(page, "Taux d’intérêt").fill("3,8");
        await field(page, "Crédits en cours").fill("1000");
        await expect(results(page).getByRole("heading", { level: 2, name: "Votre capacité d’emprunt" })).toBeVisible();
        await expect(results(page).getByText("Aucune capacité d’emprunt calculable", { exact: true })).toBeVisible();
    });
});

test.describe("form", () => {
    test("the fields come in the order of the mockup", async ({ page }) => {
        const inOrder = [
            page.getByRole("group", { name: "Partir de" }),
            field(page, "Revenu mensuel"),
            field(page, "Crédits en cours"),
            page.getByRole("slider", { name: "Durée du prêt" }),
            field(page, "Taux d’intérêt"),
            page.getByRole("heading", { level: 2, name: "Pour affiner" }),
            section(page, "Assurance emprunteur"),
            section(page, "Garantie"),
            section(page, "Frais de dossier et de courtage"),
        ];

        const handles = await Promise.all(inOrder.map((target) => target.elementHandle()));
        const follows = await page.evaluate(
            (elements) => elements.slice(1).map((element, index) => !!(elements[index]!.compareDocumentPosition(element!) & Node.DOCUMENT_POSITION_FOLLOWING)),
            handles
        );
        expect(follows).toEqual(Array(inOrder.length - 1).fill(true));
    });

    test("“Partir de” is a group of two native radio buttons, and “Comment choisir ?” is gone", async ({ page }) => {
        const group = page.getByRole("group", { name: "Partir de" });

        await expect(group.getByRole("radio")).toHaveText(["", ""]);
        await expect(group.locator("input[type=radio]")).toHaveCount(2);
        await expect(group.getByRole("radio", { name: "mon revenu" })).toBeChecked();
        await expect(page.getByText("Comment choisir ?")).toHaveCount(0);
    });

    test("the budget field is absent from “mon revenu” and appears, with the calculated budget, in “mon budget”", async ({ page }) => {
        await expect(field(page, "Budget mensuel")).toHaveCount(0);

        await page.getByRole("radio", { name: "mon budget" }).check();

        await expect(field(page, "Budget mensuel")).toHaveValue("910,00");
        await expect(field(page, "Revenu mensuel")).toHaveCount(0);
        await expect(field(page, "Crédits en cours")).toHaveCount(0);
        await expect(results(page)).toContainText("176 064 €");
    });

    test("the unit is read with the help, after the error, and the visible unit is not read twice", async ({ page }) => {
        await expect(field(page, "Revenu mensuel")).toHaveAccessibleDescription("€. Net avant impôt.");
        await expect(field(page, "Crédits en cours")).toHaveAccessibleDescription("€ par mois. Assurance comprise.");
        await expect(field(page, "Taux d’intérêt")).toHaveAccessibleDescription("% par an. Taux nominal, sans l’assurance.");
        // The unit on screen is hidden from the screen readers: the description has it.
        await expect(visibleUnit(page, "€ par mois")).toHaveCount(1);

        await field(page, "Taux d’intérêt").fill("");
        await expect(field(page, "Taux d’intérêt")).toHaveAttribute("aria-invalid", "true");
        await expect(field(page, "Taux d’intérêt")).toHaveAccessibleDescription("Veuillez saisir le taux d’intérêt % par an. Taux nominal, sans l’assurance.");
    });

    test("every field of the open sections has its unit and its help in its description", async ({ page }) => {
        await openAllSections(page);

        await expect(field(page, "Taux d’assurance")).toHaveAccessibleDescription("% par an. Exemple : 0,30 pour 0,30 % par an.");
        await expect(field(page, "Frais de garantie")).toHaveAccessibleDescription("€. Ils entrent dans le TAEG.");
        await expect(field(page, "Frais de dossier et de courtage")).toHaveAccessibleDescription(
            "€. Payés au départ, hors prêt : ils ne changent pas la mensualité. Ils entrent dans le TAEG et le coût total."
        );
        await page.getByRole("radio", { name: "la prime mensuelle" }).check();
        await expect(field(page, "Prime d’assurance")).toHaveAccessibleDescription("€ par mois. Montant payé chaque mois.");
    });

    test("the fields that refuse an empty value are marked as required, with an explanation before the first one", async ({ page }) => {
        await openAllSections(page);

        const explanation = formZone(page).getByText("Les champs marqués d’un * sont obligatoires.", { exact: true });
        await expect(explanation).toBeVisible();
        expect((await box(explanation)).y).toBeLessThan((await box(field(page, "Revenu mensuel"))).y);
        for (const name of ["Revenu mensuel", "Taux d’intérêt", "Taux d’assurance"]) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(field(page, name)).toHaveAttribute("required");
            // oxlint-disable-next-line no-await-in-loop -- idem
            await expect(formZone(page).locator("label", { hasText: name })).toHaveText(/\*$/);
        }
        for (const name of ["Crédits en cours", "Frais de garantie", "Frais de dossier et de courtage"]) {
            // oxlint-disable-next-line no-await-in-loop -- idem
            await expect(field(page, name)).not.toHaveAttribute("required");
        }
        await page.getByRole("radio", { name: "la prime mensuelle" }).check();
        await expect(field(page, "Prime d’assurance")).not.toHaveAttribute("required");
        await page.getByRole("radio", { name: "mon budget" }).check();
        await expect(field(page, "Budget mensuel")).toHaveAttribute("required");
    });

    test("each radio button is linked to its label by an id", async ({ page }) => {
        await openAllSections(page);

        const radios = await page
            .getByRole("radio")
            .evaluateAll((inputs) => inputs.map((input) => ({ id: input.id, label: document.querySelector(`label[for="${input.id}"]`)?.textContent ?? "" })));
        expect(radios).toHaveLength(11);
        expect(new Set(radios.map((radio) => radio.id)).size).toBe(11);
        for (const radio of radios) expect(radio.label).not.toBe("");
    });

    test("the units sit inside the frame of the field, at the right", async ({ page }) => {
        const input = await box(field(page, "Crédits en cours"));
        const unit = await box(visibleUnit(page, "€ par mois"));

        expect(unit.x).toBeGreaterThan(input.x + input.width / 2);
        expect(unit.x + unit.width).toBeLessThanOrEqual(input.x + input.width);
        expect(unit.y).toBeGreaterThanOrEqual(input.y);
        expect(unit.y + unit.height).toBeLessThanOrEqual(input.y + input.height);
    });

    test("the duration slider is native, between “1 an” and “25 ans au plus”, without a help text", async ({ page }) => {
        const slider = page.getByRole("slider", { name: "Durée du prêt" });

        await expect(slider).toHaveAttribute("type", "range");
        await expect(slider).toHaveAttribute("aria-valuetext", "25 ans");
        await expect(slider).not.toHaveAttribute("aria-describedby", /.+/);
        await expect(formZone(page).getByText("1 an", { exact: true })).toBeVisible();
        await expect(formZone(page).getByText("25 ans au plus", { exact: true })).toBeVisible();
        // The two bounds are at the two ends of the slider.
        const [track, highest] = [await box(slider), await box(formZone(page).getByText("25 ans au plus", { exact: true }))];
        expect(highest.x + highest.width).toBeCloseTo(track.x + track.width, 0);
        await slider.fill("22");
        await expect(slider).toHaveAttribute("aria-valuetext", "22 ans");
        await expect(formZone(page).getByText("22 ans", { exact: true })).toBeVisible();
    });

    test("the error is under the field, with an icon, and the warning of a high rate is under it too", async ({ page }) => {
        const rate = field(page, "Taux d’intérêt");

        await rate.fill("");
        await expect(rate).toHaveCSS("border-color", "rgb(168, 32, 26)");
        const error = page.getByText("Veuillez saisir le taux d’intérêt");
        await expect(error.locator("xpath=..").locator("svg.tabler-icon-alert-circle")).toBeVisible();
        expect((await box(error)).y).toBeGreaterThanOrEqual((await box(rate)).y + (await box(rate)).height);

        await rate.fill("15");
        const warning = page.getByText("Ce taux est très élevé. Vérifiez votre saisie.", { exact: true });
        await expect(warning).toBeVisible();
        expect((await box(warning)).y).toBeGreaterThanOrEqual((await box(rate)).y + (await box(rate)).height);
    });

    test("the links of “Assurance emprunteur” and “Garantie” are in their sections", async ({ page }) => {
        await openAllSections(page);

        await expect(page.getByRole("link", { name: "En savoir plus sur l’assurance (Service Public) (nouvel onglet)" })).toHaveAttribute(
            "href",
            "https://www.service-public.gouv.fr/particuliers/vosdroits/F1671"
        );
        await expect(page.getByRole("link", { name: "En savoir plus sur les garanties (La finance pour tous) (nouvel onglet)" })).toHaveAttribute(
            "href",
            /lafinancepourtous\.com/
        );
        for (const link of await page.getByRole("link", { name: /^En savoir plus/ }).all()) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect.poll(async () => (await box(link)).height).toBeGreaterThanOrEqual(44);
        }
    });
});

// A field: its label, its control and its help.
type FieldParts = { label: Locator; control: Locator; help: Locator };

// The top of the first line of text on screen. The box of the element also depends on its line height and margins.
const textTop = (target: Locator) =>
    target.evaluate((element) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const text = walker.currentNode;
            if (text.textContent!.trim() === "" || text.parentElement!.closest(".mantine-VisuallyHidden-root") !== null) continue;
            const range = document.createRange();
            range.selectNodeContents(text);
            return range.getBoundingClientRect().top;
        }
        throw new Error("The element has no text on screen.");
    });

const numberField = (page: Page, name: string): FieldParts => {
    const control = field(page, name);
    const wrapper = page.locator(".mantine-InputWrapper-root").filter({ has: control });
    return { label: wrapper.locator("label"), control, help: wrapper.locator(".mantine-InputWrapper-description") };
};

const duration = (page: Page): FieldParts => ({
    label: page.locator("label", { hasText: "Durée du prêt" }),
    control: page.getByRole("slider", { name: "Durée du prêt" }),
    help: page.getByText("1 an", { exact: true }),
});

// Two fields on one line: the two labels, the middles of the two controls and the two helps are at the same height, to 1 px.
const expectAligned = async (left: FieldParts, right: FieldParts) => {
    const [leftControl, rightControl] = [await box(left.control), await box(right.control)];
    expect(rightControl.x, "the fields are side by side").toBeGreaterThanOrEqual(leftControl.x + leftControl.width);
    const gaps = {
        label: (await textTop(left.label)) - (await textTop(right.label)),
        control: leftControl.y + leftControl.height / 2 - (rightControl.y + rightControl.height / 2),
        help: (await textTop(left.help)) - (await textTop(right.help)),
    };
    for (const [part, gap] of Object.entries(gaps)) expect(Math.abs(gap), `${part}: ${gap} px`).toBeLessThanOrEqual(1);
};

test.describe("neighbouring fields", () => {
    for (const width of [768, 1280]) {
        test.describe(`at ${width} px`, () => {
            test.beforeEach(async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
            });

            for (const [name, path] of [
                ["the capacity", "./"],
                ["the amount", "./?objectif=montant"],
            ] as const) {
                test(`on the screen of ${name}, the duration is aligned with the interest rate`, async ({ page }) => {
                    await page.goto(path);

                    await expectAligned(duration(page), numberField(page, "Taux d’intérêt"));
                    await expectAligned(numberField(page, "Revenu mensuel"), numberField(page, "Crédits en cours"));
                });
            }

            test("the fields of the purchase are aligned", async ({ page }) => {
                await page.goto("./?objectif=achat");

                await expectAligned(numberField(page, "Frais d’achat"), numberField(page, "Apport disponible"));
                await expectAligned(numberField(page, "Revenu mensuel"), numberField(page, "Crédits en cours"));
            });

            test("the fields of the early repayments are aligned", async ({ page }) => {
                await page.goto("./?ecran=remboursements");
                await page.getByRole("button", { name: "Ajouter un versement" }).click();

                await expectAligned(numberField(page, "Montant"), numberField(page, "Avec la mensualité n°"));
                await expectAligned(numberField(page, "Montant de la hausse"), numberField(page, "À partir de la mensualité n°"));
            });
        });
    }
});

test.describe("closed sections show their value", () => {
    const NBSP = "\u00A0";
    const NNBSP = "\u202F";

    test("at the start: insurance not entered, no guarantee, no application fee", async ({ page }) => {
        for (const name of ["Assurance emprunteur", "Garantie", "Frais de dossier et de courtage"]) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(section(page, name)).toHaveAttribute("aria-expanded", "false");
        }
        await expect(section(page, "Assurance emprunteur")).toHaveAccessibleName("Assurance emprunteur non saisie");
        await expect(section(page, "Garantie")).toHaveAccessibleName("Garantie aucune");
        await expect(section(page, "Frais de dossier et de courtage")).toHaveAccessibleName(`Frais de dossier et de courtage 0${NBSP}€`);
    });

    test("each value follows the fields, and stays when the section is closed", async ({ page }) => {
        await section(page, "Assurance emprunteur").click();
        await field(page, "Prime d’assurance").fill("40");
        await section(page, "Assurance emprunteur").click();
        await expect(section(page, "Assurance emprunteur")).toHaveAccessibleName(`Assurance emprunteur 40,00${NBSP}€ par mois`);

        await section(page, "Assurance emprunteur").click();
        await page.getByRole("radio", { name: "le taux annuel" }).check();
        await expect(section(page, "Assurance emprunteur")).toHaveAccessibleName(`Assurance emprunteur 0,3${NBSP}% par an`);
        await field(page, "Taux d’assurance").fill("0");
        await expect(section(page, "Assurance emprunteur")).toHaveAccessibleName("Assurance emprunteur non saisie");

        await section(page, "Garantie").click();
        await page.getByRole("radio", { name: "caution" }).check();
        await expect(section(page, "Garantie")).toHaveAccessibleName("Garantie caution");
        await field(page, "Frais de garantie").fill("2000");
        await expect(section(page, "Garantie")).toHaveAccessibleName(`Garantie caution, 2${NNBSP}000${NBSP}€`);
        await field(page, "Frais de garantie").fill("2000,5");
        await expect(section(page, "Garantie")).toHaveAccessibleName(`Garantie caution, 2${NNBSP}000,50${NBSP}€`);
        await page.getByRole("radio", { name: "hypothèque" }).check();
        await expect(section(page, "Garantie")).toHaveAccessibleName(`Garantie hypothèque, 2${NNBSP}000,50${NBSP}€`);

        await section(page, "Frais de dossier et de courtage").click();
        await field(page, "Frais de dossier et de courtage").fill("500");
        await section(page, "Frais de dossier et de courtage").click();
        await expect(section(page, "Frais de dossier et de courtage")).toHaveAccessibleName(`Frais de dossier et de courtage 500${NBSP}€`);
    });

    test("a field in error makes its section say “à corriger”, in the error color", async ({ page }) => {
        await section(page, "Assurance emprunteur").click();
        await page.getByRole("radio", { name: "le taux annuel" }).check();
        await field(page, "Taux d’assurance").fill("");
        await section(page, "Assurance emprunteur").click();

        await expect(section(page, "Assurance emprunteur")).toHaveAccessibleName("Assurance emprunteur à corriger");
        const value = section(page, "Assurance emprunteur").getByText("à corriger");
        await expect(value).toHaveCSS("color", "rgb(168, 32, 26)");
        await expect(value).toHaveCSS("font-weight", "600");
    });
});

test.describe("page quality of the open form", () => {
    test("axe finds no defect with every section open", async ({ page }) => {
        await openAllSections(page);
        await page.getByRole("radio", { name: "avec le prêt" }).check();
        await field(page, "Frais de garantie").fill("2000");

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
    });

    test("axe finds no defect with every section open and a field in error", async ({ page }) => {
        await openAllSections(page);
        await field(page, "Taux d’assurance").fill("");

        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
    });

    for (const width of [320, 768, 1280]) {
        test(`the page does not scroll horizontally at ${width} px with everything open`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await openAllSections(page);
            await field(page, "Frais de garantie").fill("2000");
            await page.getByRole("radio", { name: "avec le prêt" }).check();
            await page.getByRole("button", { name: "Comment c’est calculé" }).click();
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

            await openDetail(page);
            await page.getByRole("button", { name: "Tableau d’amortissement" }).click();

            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }

    for (const width of [320, 768, 1280]) {
        test(`at text 200 %, the form shows all its text without overflow at ${width} px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await doubleTextSize(page);
            await openAllSections(page);
            await field(page, "Taux d’intérêt").fill("");

            expect(await clippedElements(formZone(page))).toEqual([]);
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        });
    }
});
