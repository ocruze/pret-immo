import { expect, test, type Locator, type Page } from "@playwright/test";

import {
    clippedElements,
    costLine,
    doubleTextSize,
    expectOpened,
    field,
    footer,
    header,
    horizontalOverflow,
    openDetail,
    openSection,
    results,
    section,
} from "./helpers";

const CURRENT_LOANS_FIELD = /^Crédits en cours$/;
const MONTHLY_BUDGET_FIELD = /^Budget mensuel$/;
const INTEREST_RATE_FIELD = /^Taux d’intérêt$/;
const APPLICATION_FEE_FIELD = /^Frais de dossier et de courtage$/;
const GUARANTEE_FEE_FIELD = /^Frais de garantie$/;

// The capacity card shows its label, then its amount in the next element.
const card = (page: Page, label: string) => results(page).getByText(label, { exact: true }).locator("xpath=following-sibling::*[1]");
test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("loan capacity at 3.8 % over 25 years", () => {
    test("an income of 2 600 € gives a capacity of 176 064 €", async ({ page }) => {
        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("176 064 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 176 064 €. Sans assurance, sur 25 ans.");
    });

    test("current loans of 300 € lower the capacity to 118 021 €", async ({ page }) => {
        await field(page, CURRENT_LOANS_FIELD).fill("300");

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("118 021 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 118 021 €. Sans assurance, sur 25 ans.");
    });

    test("a monthly budget of 1 000 € gives a capacity of 193 477 €", async ({ page }) => {
        await page.getByRole("radio", { name: "mon budget" }).check();
        await field(page, MONTHLY_BUDGET_FIELD).fill("1000");

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("193 477 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 193 477 €. Sans assurance, sur 25 ans.");
    });

    // The interest and insurance totals of this case (92 463 € and 12 596 €) are in the costs of the detail, which have their own tests.
    test("an insurance rate of 0.30 % of the initial capital gives a capacity of 167 941 €, with the insurance included", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await page.getByRole("radio", { name: "le taux annuel" }).check();

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("167 941 €");
        await expect(results(page).getByText("Assurance comprise, sur 25 ans", { exact: true })).toBeVisible();
    });

    test("an application fee of 500 € and a financed guarantee of 2 000 € give a net available amount of 174 064 €", async ({ page }) => {
        await openSection(page, "Frais de dossier et de courtage");
        await field(page, APPLICATION_FEE_FIELD).fill("500");
        await openSection(page, "Garantie");
        await page.getByRole("radio", { name: "caution" }).check();
        await field(page, GUARANTEE_FEE_FIELD).fill("2000");
        await page.getByRole("radio", { name: "avec le prêt" }).check();
        await openDetail(page);

        await expect(costLine(page, /^Frais de garantie/).locator("dt")).toContainText("il vous reste 174 064 € pour votre projet");
    });
});

test.describe("number field", () => {
    test("a pasted number is inserted once, with a decimal comma, and can be undone", async ({ page, context }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        const interestRate = field(page, INTEREST_RATE_FIELD);
        await page.evaluate(() => navigator.clipboard.writeText("4.25 %"));
        await interestRate.selectText();

        await page.keyboard.press("ControlOrMeta+V");
        await expect(interestRate).toHaveValue("4,25");

        await page.keyboard.press("ControlOrMeta+Z");
        await expect(interestRate).toHaveValue("3,8");
    });

    // Lighthouse sends this event to find the fields that block pasting.
    test("a paste without text is not blocked and keeps the value", async ({ page }) => {
        const interestRate = field(page, INTEREST_RATE_FIELD);
        const isBlocked = await interestRate.evaluate((input) => !input.dispatchEvent(new ClipboardEvent("paste", { cancelable: true })));

        expect(isBlocked).toBe(false);
        await expect(interestRate).toHaveValue("3,8");
    });

    test("Page Down in a number field scrolls the page and keeps the value", async ({ page }) => {
        const currentLoans = field(page, CURRENT_LOANS_FIELD);
        await currentLoans.focus();
        await page.keyboard.press("PageDown");

        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        await expect(currentLoans).toHaveValue("0");
    });
});

test.describe("visual identity", () => {
    // Press Tab like a keyboard user until the target has the focus.
    const tabTo = async (page: Page, target: Locator) => {
        /* oxlint-disable no-await-in-loop -- the keys must go one after the other */
        for (let presses = 0; presses < 120; presses++) {
            await page.keyboard.press("Tab");
            if (await target.evaluate((element) => element === document.activeElement)) return;
        }
        /* oxlint-enable no-await-in-loop */
        throw new Error("The keyboard never reached the target.");
    };

    // The outline is cut when an ancestor clips its content closer than the outline reaches.
    const isOutlineClipped = (target: Locator) =>
        target.evaluate((element) => {
            const style = getComputedStyle(element);
            const reach = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
            const box = element.getBoundingClientRect();
            for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
                const { overflowX, overflowY } = getComputedStyle(parent);
                if (overflowX === "visible" && overflowY === "visible") continue;
                const area = parent.getBoundingClientRect();
                if (box.left - reach < area.left || box.right + reach > area.right || box.top - reach < area.top || box.bottom + reach > area.bottom) {
                    return true;
                }
            }
            return false;
        });

    const INK = "rgb(20, 32, 30)";
    // The outline of a radio button goes around its tile, which the radio button covers without being visible.
    const tileOf = (target: Locator) => target.locator("xpath=ancestor::label");
    const focusTargets: Record<string, { getTarget: (page: Page) => Locator; getOutlined?: (target: Locator) => Locator; color: string }> = {
        "a text field": { getTarget: (page) => field(page, INTEREST_RATE_FIELD), color: INK },
        "a radio button": { getTarget: (page) => page.getByRole("radio", { name: "mon revenu" }), getOutlined: tileOf, color: INK },
        "the duration slider": { getTarget: (page) => page.getByRole("slider", { name: "Durée du prêt" }), color: INK },
        "a footer link": { getTarget: (page) => footer(page).getByRole("link", { name: "Mentions légales" }), color: "rgb(255, 255, 255)" },
    };

    const expectFocusOutline = async (target: Locator, color: string) => {
        await expect(target).toHaveCSS("outline-style", "solid");
        await expect(target).toHaveCSS("outline-width", "3px");
        await expect(target).toHaveCSS("outline-color", color);
        expect(await isOutlineClipped(target)).toBe(false);
    };

    for (const [name, { getTarget, getOutlined = (target: Locator) => target, color }] of Object.entries(focusTargets)) {
        test(`${name} shows a 3 px outline when the keyboard reaches it`, async ({ page }) => {
            const target = getTarget(page);
            await tabTo(page, target);

            await expectFocusOutline(getOutlined(target), color);
        });
    }

    test("the amortization table shows its outline at 320 px, where it scrolls", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await openDetail(page);
        const button = page.getByRole("button", { name: "Tableau d’amortissement" });
        await button.click();
        // The panel cuts the outline until it is fully open.
        await expectOpened(button);
        const table = page.getByRole("region", { name: "Zone de défilement du tableau d’amortissement" });
        await expect(table).toBeVisible();
        await tabTo(page, table);

        await expectFocusOutline(table, INK);
        // The first column, which stays in view, would hide an inner outline.
        await expect(table).toHaveCSS("outline-offset", "2px");
    });

    // The label is above the field, the error and the help are below it.
    const gapsAroundField = (target: Locator) =>
        target.evaluate((input) => {
            const root = input.closest(".mantine-InputWrapper-root")!;
            const box = input.getBoundingClientRect();
            const below = root.querySelector(".mantine-InputWrapper-error") ?? root.querySelector(".mantine-InputWrapper-description")!;
            return [
                box.top - root.querySelector(".mantine-InputWrapper-label")!.getBoundingClientRect().bottom,
                below.getBoundingClientRect().top - box.bottom,
            ];
        });

    test("the outline of a field does not cover the text above and below it", async ({ page }) => {
        await field(page, /^Revenu mensuel$/).fill("-1");
        // 3 px of outline and 2 px of offset.
        expect(Math.min(...(await gapsAroundField(field(page, /^Revenu mensuel$/))))).toBeGreaterThanOrEqual(5);

        await field(page, /^Revenu mensuel$/).fill("2600");
        expect(Math.min(...(await gapsAroundField(field(page, /^Revenu mensuel$/))))).toBeGreaterThanOrEqual(5);
    });

    test("the outline of a field in an open section is not cut and does not cover the text around it", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await page.getByRole("radio", { name: "le taux annuel" }).check();
        const rate = field(page, /^Taux d’assurance$/);
        await tabTo(page, rate);

        await expectFocusOutline(rate, INK);
        expect(Math.min(...(await gapsAroundField(rate)))).toBeGreaterThanOrEqual(5);
    });

    test("the outline of a section button is not cut", async ({ page }) => {
        const button = section(page, "Garantie");
        await tabTo(page, button);

        await expectFocusOutline(button, INK);
    });

    test("a warning has the attention color, an input error has the error color", async ({ page }) => {
        const attention = "rgb(122, 75, 0)";
        const error = "rgb(168, 32, 26)";

        await field(page, INTEREST_RATE_FIELD).fill("15");
        await expect(page.getByText("Ce taux est très élevé. Vérifiez votre saisie.", { exact: true })).toHaveCSS("color", attention);
        await field(page, CURRENT_LOANS_FIELD).fill("1000");
        await expect(page.getByText("Aucune capacité d’emprunt calculable", { exact: true })).toHaveCSS("color", attention);

        await field(page, INTEREST_RATE_FIELD).fill("");
        await expect(page.getByRole("group", { name: /Résultat non calculé/ }).getByText(/^Résultat non calculé/)).toHaveCSS("color", error);
        await expect(page.locator(".mantine-InputWrapper-error")).toHaveCSS("color", error);
    });

    test("every link of the header and the footer is a target of 44 px at least", async ({ page }) => {
        const links = await page.locator("header a, footer a").all();
        // The logo, three objectives and the link to the calculation in the header, then the links of the footer.
        expect(links).toHaveLength(13);
        const heights = await Promise.all(links.map((link) => link.evaluate((element) => element.getBoundingClientRect().height)));
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    });

    test("the capacity card has the result style: green background, white amount, and a yellow dimension line as wide as the amount", async ({ page }) => {
        const amount = card(page, "Capacité d’emprunt maximale");
        const dimension = amount.locator("xpath=following-sibling::*[1]");

        await expect(amount).toHaveCSS("color", "rgb(255, 255, 255)");
        await expect(amount.locator("xpath=..")).toHaveCSS("background-color", "rgb(10, 67, 61)");
        await expect(dimension.locator("path")).toHaveCSS("stroke", "rgb(255, 223, 94)");

        const amountBox = await amount.boundingBox();
        const dimensionBox = await dimension.boundingBox();
        expect(dimensionBox?.width).toBeCloseTo(amountBox?.width ?? 0, 0);
    });
});

const HCSF_URL = "https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers";

test.describe("links", () => {
    const EXTERNAL_LINKS = [
        "En savoir plus sur l’assurance (Service Public)",
        "En savoir plus sur les garanties (La finance pour tous)",
        "Limite de 35 % et durée (HCSF)",
        "Assurance emprunteur (Service Public)",
        "TAEG (Service Public)",
        "Taux moyens (Observatoire Crédit Logement/CSA)",
        "Code source (licence MIT)",
    ];

    test("the external links open a new tab, and say it with an icon and a text for screen readers", async ({ page }) => {
        await openSection(page, "Assurance emprunteur");
        await openSection(page, "Garantie");

        for (const name of EXTERNAL_LINKS) {
            const link = page.getByRole("link", { name: `${name} (nouvel onglet)`, exact: true });
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(link).toHaveAttribute("target", "_blank");
            // oxlint-disable-next-line no-await-in-loop -- idem
            await expect(link).toHaveAttribute("rel", /noreferrer/);
            // oxlint-disable-next-line no-await-in-loop -- idem
            await expect(link.locator("svg.tabler-icon-external-link")).toBeVisible();
        }
        await expect(page.locator("a[target=_blank]")).toHaveCount(EXTERNAL_LINKS.length);
    });

    for (const [width, size] of [
        [768, "16px"],
        [320, "32px"],
    ] as const) {
        test(`the icon of an external link follows the last word at ${width} px, with a text of ${size}`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await page.addStyleTag({ content: `html { font-size: ${size}; }` });

            const gaps = await page.locator("footer a[target=_blank]").evaluateAll((links) =>
                links.map((link) => {
                    const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
                    let text: Node | null = null;
                    while (walker.nextNode()) {
                        if (walker.currentNode.parentElement!.closest(".mantine-VisuallyHidden-root") === null) text = walker.currentNode;
                    }
                    const range = document.createRange();
                    range.selectNodeContents(text!);
                    const lastLine = [...range.getClientRects()].at(-1)!;
                    const icon = link.querySelector(".tabler-icon-external-link")!.getBoundingClientRect();
                    return { gap: icon.left - lastLine.right, sameLine: icon.top < lastLine.bottom && icon.bottom > lastLine.top };
                })
            );
            expect(gaps).toHaveLength(5);
            for (const { gap, sameLine } of gaps) {
                expect(sameLine).toBe(true);
                expect(gap).toBeGreaterThanOrEqual(0);
                expect(gap).toBeLessThanOrEqual(20);
            }
        });
    }

    test("the mouse pointer is a hand on every link and accordion", async ({ page }) => {
        const cursors = await page
            .locator("a, .mantine-Accordion-control")
            .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).cursor));
        expect(new Set(cursors)).toEqual(new Set(["pointer"]));
    });
});

test.describe("page structure", () => {
    test("the title of the page says what the page does", async ({ page }) => {
        await expect(page).toHaveTitle("Simulateur de capacité d’emprunt – Prêt immo");
    });

    test("the first Tab shows a link to the main content, and Enter puts the focus on it", async ({ page }) => {
        const link = page.getByRole("link", { name: "Aller au contenu principal" });
        await expect(link).not.toBeInViewport();

        await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport({ ratio: 1 });
        await page.setViewportSize({ width: 320, height: 800 });
        await doubleTextSize(page);
        const area = (await link.boundingBox())!;
        expect(area.x - 5).toBeGreaterThanOrEqual(0);
        expect(area.x + area.width + 5).toBeLessThanOrEqual(320);

        await page.keyboard.press("Enter");
        await expect(page.getByRole("main")).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(page.getByRole("radio", { name: "mon revenu" })).toBeFocused();
        await expect(link).not.toBeInViewport();
    });

    test("the page has one header, one main containing the calculator, and one footer", async ({ page }) => {
        await expect(header(page)).toHaveCount(1);
        await expect(footer(page)).toHaveCount(1);
        await expect(page.getByRole("main")).toHaveCount(1);
        await expect(page.getByRole("main").locator("#loan-capacity")).toBeVisible();
    });

    test("the page has the description of the issue and the site icon", async ({ page }) => {
        await expect(page.locator('meta[name="description"]')).toHaveAttribute(
            "content",
            "Estimez votre capacité d’emprunt immobilier et comprenez chaque étape du calcul : budget mensuel, intérêts, assurance et TAEG."
        );
        const icon = page.locator('link[rel="icon"]');
        await expect(icon).toHaveAttribute("href", /\/pret-immo\/favicon\.svg$/);
        const response = await page.request.get((await icon.getAttribute("href")) ?? "");
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toContain("image/svg+xml");
    });
});

test.describe("header", () => {
    test("the header has a white background and links to the top and to the assumptions", async ({ page }) => {
        await expect(header(page)).toHaveCSS("background-color", "rgb(255, 255, 255)");
        await expect(header(page).getByRole("button")).toHaveCount(0);
        await expect(header(page).getByRole("link", { name: "Prêt immo" })).toHaveAttribute("href", "#top");
        await expect(header(page).getByRole("link", { name: /^(Comment c’est calculé|Le calcul)$/ })).toHaveAttribute("href", "#hypotheses");
    });

    test("the logo link goes back to the top of the page", async ({ page }) => {
        await page.evaluate(() => window.scrollTo(0, 600));
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

        await header(page).getByRole("link", { name: "Prêt immo" }).click();

        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    });

    test("the link is named “Le calcul” at 320 px, as shown", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });

        await expect(header(page).getByRole("link", { name: "Le calcul", exact: true })).toBeVisible();
        await expect(header(page).getByRole("link", { name: "Comment c’est calculé" })).toHaveCount(0);
    });

    test("the link is named “Comment c’est calculé” at 768 px, as shown", async ({ page }) => {
        await page.setViewportSize({ width: 768, height: 800 });

        await expect(header(page).getByRole("link", { name: "Comment c’est calculé", exact: true })).toBeVisible();
        await expect(header(page).getByRole("link", { name: "Le calcul" })).toHaveCount(0);
    });
});

test.describe("footer", () => {
    test("the footer has the three blocks of the issue, with level 2 titles", async ({ page }) => {
        const titles = footer(page).getByRole("heading", { level: 2 });

        await expect(titles).toHaveText(["Un simulateur pour comprendre", "Les règles utilisées", "Le site"]);
        await expect(footer(page).getByRole("heading")).toHaveCount(3);
        await expect(footer(page)).toContainText("Le résultat est une estimation, pas une offre de crédit ni un conseil.");
        await expect(footer(page)).toContainText("Vos saisies restent dans votre navigateur.");
        await expect(footer(page)).toContainText("Règles vérifiées en décembre 2026");
    });

    test("the footer links go to the sources, the legal notice, the assumptions and the repository", async ({ page }) => {
        const links: Record<string, string> = {
            "Limite de 35 % et durée (HCSF) (nouvel onglet)": HCSF_URL,
            "Assurance emprunteur (Service Public) (nouvel onglet)": "https://www.service-public.gouv.fr/particuliers/vosdroits/F1671",
            "TAEG (Service Public) (nouvel onglet)": "https://www.service-public.gouv.fr/particuliers/vosdroits/F2456",
            "Taux moyens (Observatoire Crédit Logement/CSA) (nouvel onglet)":
                "https://lobservatoire.creditlogement.fr/wp-content/uploads/sites/2/2026/12/TDB_L_Observatoire_Credit_Logement_CSA_novembre2026.pdf",
            Simulateur: "#top",
            "Comment c’est calculé": "#hypotheses",
            "Mentions légales": "/pret-immo/mentions-legales.html",
            "Code source (licence MIT) (nouvel onglet)": "https://github.com/ocruze/pret-immo",
        };
        await expect(footer(page).getByRole("link")).toHaveCount(Object.keys(links).length);
        await expect(footer(page).getByRole("listitem").filter({ hasNotText: "(nouvel onglet)" })).toHaveText([
            "Simulateur",
            "Comment c’est calculé",
            "Mentions légales",
        ]);

        for (const [name, href] of Object.entries(links)) {
            // oxlint-disable-next-line no-await-in-loop -- one assertion after the other keeps the failure readable
            await expect(footer(page).getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
        }
    });

    test("the repository link has a Git icon", async ({ page }) => {
        await expect(footer(page).getByRole("link", { name: "Code source (licence MIT)" }).locator("svg.tabler-icon-brand-git")).toBeVisible();
    });

    test("the blocks are one column at 320 px and three columns at 768 px", async ({ page }) => {
        const titles = footer(page).getByRole("heading", { level: 2 });

        await page.setViewportSize({ width: 320, height: 640 });
        const narrow = await titles.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect()));
        expect(new Set(narrow.map((box) => Math.round(box.left))).size).toBe(1);
        expect(narrow[1].top).toBeGreaterThan(narrow[0].bottom);
        expect(narrow[2].top).toBeGreaterThan(narrow[1].bottom);

        await page.setViewportSize({ width: 768, height: 800 });
        const wide = await titles.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect()));
        expect(new Set(wide.map((box) => Math.round(box.top))).size).toBe(1);
        expect(wide[1].left).toBeGreaterThan(wide[0].right);
        expect(wide[2].left).toBeGreaterThan(wide[1].right);
    });

    test("the footer has the green background of the result", async ({ page }) => {
        await expect(footer(page)).toHaveCSS("background-color", "rgb(10, 67, 61)");
    });
});

test.describe("assumptions panel", () => {
    const ASSUMPTIONS_TITLE = "Comment c’est calculé";
    // The first term of the list: the link must show the start of the text.
    const firstTerm = (page: Page) => page.locator("#hypotheses dt").first();

    const assumptionsButton = (page: Page) => page.getByRole("button", { name: ASSUMPTIONS_TITLE });
    const headerLink = (page: Page) => header(page).getByRole("link", { name: "Comment c’est calculé" });
    const footerLink = (page: Page) => footer(page).getByRole("link", { name: "Comment c’est calculé" });

    test("a fresh load of #hypotheses opens the panel on screen, and the footer link still works after a manual close", async ({ page }) => {
        // The page of beforeEach is already loaded: a real load needs a new document.
        await page.goto("about:blank");
        await page.goto("./#hypotheses");

        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(assumptionsButton(page)).toBeFocused();
        await expect(firstTerm(page)).toBeInViewport();
        await assumptionsButton(page).click();
        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "false");

        await footerLink(page).click();

        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(assumptionsButton(page)).toBeFocused();
    });

    test("adding #hypotheses to the address of an open page opens the panel", async ({ page }) => {
        await page.goto("./#hypotheses");

        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(assumptionsButton(page)).toBeFocused();
    });

    test("the link puts #hypotheses in the address", async ({ page }) => {
        await headerLink(page).click();

        await expect(page).toHaveURL(/#hypotheses$/);
    });
});

test.describe("text at 200 %", () => {
    // Text at 200 % means a root font size of 32 px. No text may overflow its box or leave the screen.
    test("the header and the footer show all their text without overflow at 1280 px", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await doubleTextSize(page);
        await expect(footer(page)).toContainText("Règles vérifiées en décembre 2026");

        expect(await clippedElements(header(page))).toEqual([]);
        expect(await clippedElements(footer(page))).toEqual([]);
        const overflow = await horizontalOverflow(page);
        expect(overflow).toBeLessThanOrEqual(0);
    });

    const expectAmountInsideCard = async (page: Page) => {
        const amount = card(page, "Capacité d’emprunt maximale");
        const amountBox = await amount.boundingBox();
        const cardBox = await amount.locator("xpath=..").boundingBox();
        expect(amountBox!.x + amountBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width);
    };

    for (const width of [320, 768, 1280]) {
        test(`the capacity stays inside its card at ${width} px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await doubleTextSize(page);

            await expectAmountInsideCard(page);
        });
    }

    test("a capacity of eight digits stays inside its card at 320 px, without larger text", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await field(page, /^Revenu mensuel$/).fill("260000");
        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("17 606 432 €");

        await expectAmountInsideCard(page);
    });
});
