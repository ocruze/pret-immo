import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

const CURRENT_LOANS_FIELD = /^Mensualités des crédits en cours/;
const MONTHLY_BUDGET_FIELD = /^Budget mensuel \(€\)/;
const INTEREST_RATE_FIELD = /^Taux d’intérêt/;
const APPLICATION_FEE_FIELD = /^Frais de dossier/;
const GUARANTEE_FEE_FIELD = /^Frais de garantie/;

const field = (page: Page, name: RegExp) => page.getByRole("textbox", { name });
const results = (page: Page) => page.getByRole("region", { name: "Résultats" });
// Each result card shows its label, then its value in the next element.
const card = (page: Page, label: string) => results(page).getByText(label, { exact: true }).locator("xpath=following-sibling::*[1]");
const costRow = (page: Page, label: RegExp) => results(page).getByRole("row", { name: label }).getByRole("cell").last();

const states: Record<string, (page: Page) => Promise<void>> = {
    "the initial state": async (page) => {
        await expect(card(page, "Capacité d’emprunt maximale")).toBeVisible();
    },
    "an input error": async (page) => {
        await field(page, INTEREST_RATE_FIELD).fill("");
        await expect(page.getByRole("group", { name: /Résultat non calculé/ })).toBeVisible();
    },
    "no capacity": async (page) => {
        await field(page, CURRENT_LOANS_FIELD).fill("1000");
        await expect(page.getByRole("group", { name: /Aucune capacité d’emprunt calculable/ })).toBeVisible();
    },
};

test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("loan capacity at 3.8 % over 25 years", () => {
    test("an income of 2 600 € gives a capacity of 176 064 €", async ({ page }) => {
        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("176 064 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 176 064 €.");
    });

    test("current loans of 300 € lower the capacity to 118 021 €", async ({ page }) => {
        await field(page, CURRENT_LOANS_FIELD).fill("300");

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("118 021 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 118 021 €.");
    });

    test("a monthly budget of 1 000 € gives a capacity of 193 477 €", async ({ page }) => {
        await page.getByRole("radio", { name: /^Mon budget mensuel/ }).check();
        await field(page, MONTHLY_BUDGET_FIELD).fill("1000");

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("193 477 €");
        await expect(page.getByRole("status")).toHaveText("Capacité d’emprunt : 193 477 €.");
    });

    test("an insurance rate of 0.30 % of the initial capital shows its capacity, interest and insurance totals", async ({ page }) => {
        await page.getByRole("radio", { name: /^Taux d’assurance/ }).check();
        await page.getByRole("button", { name: "Coûts sur la durée" }).click();

        await expect(card(page, "Capacité d’emprunt maximale")).toHaveText("167 941 €");
        await expect(costRow(page, /^Intérêts/)).toHaveText("92 463 €");
        await expect(costRow(page, /^Assurance/)).toHaveText("12 596 €");
    });

    test("an application fee of 500 € and a financed guarantee of 2 000 € give a net available amount of 174 064 €", async ({ page }) => {
        await field(page, APPLICATION_FEE_FIELD).fill("500");
        await page.getByRole("radio", { name: /^Caution/ }).check();
        await field(page, GUARANTEE_FEE_FIELD).fill("2000");
        await page.getByRole("radio", { name: /^Financés/ }).check();

        await expect(card(page, "Montant net disponible")).toHaveText("174 064 €");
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

    test("Page Down in a number field scrolls the page and keeps the value", async ({ page }) => {
        const currentLoans = field(page, CURRENT_LOANS_FIELD);
        await currentLoans.focus();
        await page.keyboard.press("PageDown");

        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        await expect(currentLoans).toHaveValue("0");
    });
});

test.describe("input error", () => {
    test("an empty interest rate shows no result and names the field", async ({ page }) => {
        await field(page, INTEREST_RATE_FIELD).fill("");

        await expect(page.getByRole("status")).toHaveText("Résultat non calculé : corrigez les champs en erreur.");
        await expect(page.getByRole("group", { name: /Résultat non calculé/ })).toContainText("Taux d’intérêt (%)");
        await expect(page.getByText("Capacité d’emprunt maximale")).toHaveCount(0);
        await expect(results(page)).toHaveCount(0);
    });
});

test.describe("page quality", () => {
    for (const [name, prepare] of Object.entries(states)) {
        test(`axe finds no defect in ${name}`, async ({ page }) => {
            await prepare(page);

            const { violations } = await new AxeBuilder({ page }).analyze();
            expect(violations).toEqual([]);
        });
    }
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

    const focusTargets = {
        "a text field": (page: Page) => field(page, INTEREST_RATE_FIELD),
        "a radio button": (page: Page) => page.getByRole("radio", { name: /^Mon revenu mensuel/ }),
        "the duration slider": (page: Page) => page.getByRole("slider", { name: "Durée du prêt" }),
    };

    for (const [name, getTarget] of Object.entries(focusTargets)) {
        test(`${name} shows a 3 px ink outline when the keyboard reaches it`, async ({ page }) => {
            const target = getTarget(page);
            await tabTo(page, target);

            await expect(target).toHaveCSS("outline-style", "solid");
            await expect(target).toHaveCSS("outline-width", "3px");
            await expect(target).toHaveCSS("outline-color", "rgb(20, 32, 30)");
            expect(await isOutlineClipped(target)).toBe(false);
        });
    }

    test("every link of the header and the footer is a target of 44 px at least", async ({ page }) => {
        const links = await page.locator("header a, footer a").all();
        expect(links).toHaveLength(8);
        const heights = await Promise.all(links.map((link) => link.evaluate((element) => element.getBoundingClientRect().height)));
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    });

    test("a footer link shows a 3 px white outline when the keyboard reaches it", async ({ page }) => {
        const target = footer(page).getByRole("link", { name: "Mentions légales" });
        await tabTo(page, target);

        await expect(target).toHaveCSS("outline-style", "solid");
        await expect(target).toHaveCSS("outline-width", "3px");
        await expect(target).toHaveCSS("outline-color", "rgb(255, 255, 255)");
        expect(await isOutlineClipped(target)).toBe(false);
    });

    test("the page loads Archivo from the site and requests no other origin", async ({ browser, page }) => {
        const siteUrl = page.url();
        // A new context has an empty cache: the font must come from the network.
        const context = await browser.newContext();
        const freshPage = await context.newPage();
        const origins = new Set<string>();
        freshPage.on("request", (request) => {
            if (request.url().startsWith("http")) origins.add(new URL(request.url()).origin);
        });
        const fontResponse = freshPage.waitForResponse((response) => response.url().endsWith("/pret-immo/fonts/archivo.woff2"));

        await freshPage.goto(siteUrl);

        expect((await fontResponse).status()).toBe(200);
        await expect
            .poll(() => freshPage.evaluate(() => [...document.fonts].some((face) => face.family.replaceAll('"', "") === "Archivo" && face.status === "loaded")))
            .toBe(true);
        await expect(freshPage.locator("body")).toHaveCSS("font-family", /^Archivo,/);
        expect([...origins]).toEqual([new URL(siteUrl).origin]);
        await context.close();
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

    for (const width of [320, 768, 1280]) {
        test(`the page does not scroll horizontally at ${width} px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await expect(card(page, "Capacité d’emprunt maximale")).toBeVisible();

            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            expect(overflow).toBeLessThanOrEqual(0);
        });
    }
});

const HCSF_URL = "https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers";
const header = (page: Page) => page.getByRole("banner");
const footer = (page: Page) => page.getByRole("contentinfo");

test.describe("page structure", () => {
    test("the page has one header, one main containing the calculator, and one footer", async ({ page }) => {
        await expect(header(page)).toHaveCount(1);
        await expect(footer(page)).toHaveCount(1);
        await expect(page.getByRole("main")).toHaveCount(1);
        await expect(page.getByRole("main").locator("#loan-capacity")).toBeVisible();
    });

    test("the header has no menu button and no link to the calculator", async ({ page }) => {
        await expect(header(page).getByRole("button")).toHaveCount(0);
        await expect(page.getByRole("link", { name: /Capacité d.emprunt/ })).toHaveCount(0);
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
            "Limite de 35 % et durée (HCSF)": HCSF_URL,
            "Assurance emprunteur (Service Public)": "https://www.service-public.gouv.fr/particuliers/vosdroits/F1671",
            "TAEG (Service Public)": "https://www.service-public.gouv.fr/particuliers/vosdroits/F2456",
            "Comment c’est calculé": "#hypotheses",
            "Mentions légales": "/pret-immo/mentions-legales.html",
            "Code source (licence MIT)": "https://github.com/ocruze/pret-immo",
        };
        await expect(footer(page).getByRole("link")).toHaveCount(Object.keys(links).length);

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
    const ASSUMPTIONS_TITLE = "Hypothèses (pédagogiques)";
    const ASSUMPTIONS_TEXT =
        "Budget mensuel : 35 % du revenu net avant impôt, moins les mensualités des crédits en cours (règle du Haut Conseil de stabilité financière, HCSF, assurance comprise). Mensualités constantes, taux nominal annuel converti en taux mensuel par division par 12, budget mensuel traité comme un plafond (mensualité crédit + assurance). L’application retient le mois le plus élevé, le HCSF l’année la plus élevée. Le résultat est un peu plus prudent si l’assurance porte sur le capital restant dû. TAEG estimé via un calcul d’IRR sur des flux mensuels, avec les frais de dossier et de garantie modélisés comme payés au départ. Les frais de notaire de l’achat ne sont pas dans le TAEG. Le TAEG compte toute l’assurance saisie, même la part que la banque n’exige pas. Il ne compte pas les frais de courtier, de compte bancaire et d’évaluation du bien. La capacité d’emprunt et le montant net disponible sont affichés à l’euro inférieur, pour ne jamais dépasser le budget mensuel. Les totaux sont arrondis à l’euro : un écart de 1 € entre deux totaux est possible.";

    const assumptionsButton = (page: Page) => page.getByRole("button", { name: ASSUMPTIONS_TITLE });
    const headerLink = (page: Page) => header(page).getByRole("link", { name: "Comment c’est calculé" });
    const footerLink = (page: Page) => footer(page).getByRole("link", { name: "Comment c’est calculé" });

    for (const [name, prepare] of Object.entries(states)) {
        test(`the panel is shown outside the results in ${name}`, async ({ page }) => {
            await prepare(page);

            await expect(assumptionsButton(page)).toBeVisible();
            await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "false");
            await expect(results(page).getByRole("button", { name: ASSUMPTIONS_TITLE })).toHaveCount(0);
            await expect(page.getByRole("main").getByRole("button", { name: ASSUMPTIONS_TITLE })).toHaveCount(1);
        });

        test(`the header link opens the panel and focuses its button in ${name}`, async ({ page }) => {
            await prepare(page);

            await headerLink(page).click();

            await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
            await expect(assumptionsButton(page)).toBeFocused();
            await expect(page.getByText(ASSUMPTIONS_TEXT, { exact: true })).toBeVisible();
        });
    }

    test("the panel comes right after the results", async ({ page }) => {
        const resultsBox = await results(page).boundingBox();
        const buttonBox = await assumptionsButton(page).boundingBox();
        const gap = (buttonBox?.y ?? 0) - ((resultsBox?.y ?? 0) + (resultsBox?.height ?? 0));

        expect(gap).toBeGreaterThan(0);
        expect(gap).toBeLessThan(80);
    });

    test("the other panels stay in the results and keep their state when the panel opens", async ({ page }) => {
        const costs = results(page).getByRole("button", { name: "Coûts sur la durée" });
        await costs.click();
        await expect(costs).toHaveAttribute("aria-expanded", "true");

        await headerLink(page).click();

        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(costs).toHaveAttribute("aria-expanded", "true");
        await expect(results(page).getByRole("button", { name: "Tableau d’amortissement" })).toHaveAttribute("aria-expanded", "false");
    });

    test("the footer link opens the panel and focuses its button after a manual close", async ({ page }) => {
        await assumptionsButton(page).click();
        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
        await assumptionsButton(page).click();
        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "false");
        await footerLink(page).focus();

        await footerLink(page).click();

        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(assumptionsButton(page)).toBeFocused();
    });

    test("a fresh load of #hypotheses opens the panel, and the footer link still works after a manual close", async ({ page }) => {
        // The page of beforeEach is already loaded: a real load needs a new document.
        await page.goto("about:blank");
        await page.goto("./#hypotheses");

        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
        await assumptionsButton(page).click();
        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "false");

        await footerLink(page).click();

        await expect(assumptionsButton(page)).toHaveAttribute("aria-expanded", "true");
        await expect(assumptionsButton(page)).toBeFocused();
    });
});

test.describe("text at 200 %", () => {
    // Text at 200 % means a root font size of 32 px. No text may overflow its box or leave the screen.
    const clippedElements = (container: Locator) =>
        container.evaluate((root) => {
            const problems: string[] = [];
            for (const element of [root, ...root.querySelectorAll("*")]) {
                if (element instanceof SVGElement && !(element instanceof SVGSVGElement)) continue;
                const box = element.getBoundingClientRect();
                const overflowing = element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1;
                const outside = box.left < -1 || box.right > window.innerWidth + 1;
                if (overflowing || outside) problems.push(`${element.tagName}.${element.getAttribute("class")}`);
            }
            return problems;
        });

    test("the header and the footer show all their text without overflow at 1280 px", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.addStyleTag({ content: "html { font-size: 32px; }" });
        await expect(footer(page)).toContainText("Règles vérifiées en décembre 2026");

        expect(await clippedElements(header(page))).toEqual([]);
        expect(await clippedElements(footer(page))).toEqual([]);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        const headerHeight = (await header(page).boundingBox())?.height ?? 0;
        expect(headerHeight).toBeGreaterThan(100);
    });
});
