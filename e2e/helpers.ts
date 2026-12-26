import { expect, type Locator, type Page } from "@playwright/test";

// The colors of src/theme.tsx, as the browser gives them.
export const COLORS = {
    white: "rgb(255, 255, 255)",
    ink: "rgb(20, 32, 30)",
    action: "rgb(15, 90, 82)",
    result: "rgb(10, 67, 61)",
    ground: "rgb(238, 244, 242)",
    soft: "rgb(221, 232, 229)",
    fieldBorder: "rgb(116, 131, 127)",
    error: "rgb(168, 32, 26)",
    errorBackground: "rgb(253, 238, 236)",
    attention: "rgb(122, 75, 0)",
};

export const header = (page: Page) => page.getByRole("banner");
export const footer = (page: Page) => page.getByRole("contentinfo");
export const results = (page: Page) => page.getByRole("region", { name: "Résultat", exact: true });
export const field = (page: Page, name: string | RegExp) => page.getByRole("textbox", { name, exact: true });
// The title of a section of “Pour affiner” starts the name of its button, which ends with the value of the section.
export const section = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}\\s`) });
export const income = (page: Page) => field(page, "Revenu mensuel");
export const resultCard = (page: Page) => results(page).locator("[data-surface=result]").first();
// The sentence that describes the loan, in the header of the detail.
export const reminder = (page: Page) => page.getByText(/^Votre prêt\s:/);
// The card of the purchase: its table, the selected cell, then the rate of a duration.
export const purchaseTable = (page: Page) => results(page).getByRole("table", { name: "Carte de l’apport et de la durée" });
export const selectedCell = (page: Page) => purchaseTable(page).getByRole("button", { pressed: true });
export const rate = (page: Page, years: number) => field(page, `Taux d’intérêt sur ${years} ans, en % par an`);
// The zones of the detail, from top to bottom: its header, the costs, the simulation when it is on, then the bottom zone.
export const detailHeader = (page: Page) => page.locator("#loan-capacity > div").first();
export const costsZone = (page: Page) => page.getByRole("region", { name: "Coûts du prêt", exact: true });
export const simulationZone = (page: Page) => page.locator("#simulation");
export const simulationSwitch = (page: Page) => page.getByRole("switch", { name: "Simuler des remboursements anticipés", exact: true });
export const detailTitle = (page: Page) => page.getByRole("heading", { level: 1, name: "Votre prêt en détail" });
// A table of the costs without simulation is a list under its title. With one, it is a table with that name.
type CostsTitle = "Ce que vous remboursez" | "Ce que le prêt coûte";
export const costsList = (page: Page, title: CostsTitle) =>
    costsZone(page).getByRole("heading", { level: 3, name: title, exact: true }).locator("xpath=..").locator("dl > div");
export const costsTable = (page: Page, title: CostsTitle) => costsZone(page).getByRole("table", { name: title, exact: true });
// A line of any list of the costs, the rates included: the term (with its note), then its value.
export const costLine = (page: Page, term: RegExp) =>
    costsZone(page)
        .locator("dl > div")
        .filter({ has: page.locator("dt", { hasText: term }) });
export const detailButton = (page: Page) => results(page).getByRole("button", { name: "Voir ce prêt en détail" });
export const earlyRepaymentButton = (page: Page) => results(page).getByRole("button", { name: "Simuler des remboursements anticipés" });
export const compareButton = (page: Page) => results(page).getByRole("button", { name: "Comparer avec un autre apport ou une autre durée", exact: true });
// The entries of the simulation. A payment is a section of an accordion, with its rank.
export const increaseField = (page: Page) => field(page, "Montant de la hausse");
export const startField = (page: Page) => field(page, "À partir de la mensualité n°");
export const addButton = (page: Page) => page.getByRole("button", { name: "Ajouter un versement" });
export const paymentButton = (page: Page, rank: number) => page.getByRole("button", { name: new RegExp(`^Versement ${rank}(?!\\d)`) });
export const payment = (page: Page, rank: number) => page.getByRole("region", { name: new RegExp(`^Versement ${rank}(?!\\d)`) });
export const amountField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Montant", exact: true });
export const numberField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Avec la mensualité n°", exact: true });
export const feeField = (page: Page, rank: number) => payment(page, rank).getByRole("textbox", { name: "Indemnités de remboursement anticipé", exact: true });
export const addPayment = async (page: Page, amount: string, installmentNumber: string) => {
    const rank = (await page.getByRole("button", { name: /^Versement \d/ }).count()) + 1;
    await addButton(page).click();
    await amountField(page, rank).fill(amount);
    await numberField(page, rank).fill(installmentNumber);
};
// What the simulation changes in the page.
export const repaidSentence = (page: Page) => costsZone(page).getByText(/^Vous rembourserez/);
export const tableButton = (page: Page) => page.getByRole("button", { name: "Tableau d’amortissement" });
// The form is on the screen of the loan, and the chart and the table are in the detail: goes back, changes the loan, opens the detail again.
export const onLoan = async (page: Page, change: () => Promise<unknown>) => {
    await backToLoan(page);
    await change();
    await openDetail(page);
};
// The detail of the loan of the result, then the way back to it.
export const openDetail = async (page: Page) => {
    await detailButton(page).click();
    await expect(detailTitle(page)).toBeVisible();
};
// The simulation, from the button of the result. The example payment: 20 000 € with the installment 60.
export const openSimulation = async (page: Page) => {
    await earlyRepaymentButton(page).click();
    await expect(detailTitle(page)).toBeVisible();
};
export const simulatePayment = async (page: Page) => {
    await openSimulation(page);
    await addPayment(page, "20000", "60");
};
export const backToLoan = async (page: Page) => {
    await page.getByRole("link", { name: "Modifier ce prêt" }).click();
    await expect(detailTitle(page)).toHaveCount(0);
};

// The content of an accordion has its final height when the opening is over: Mantine removes the height from the style.
export const expectOpened = async (button: Locator) => {
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const content = button.locator("xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' mantine-Accordion-item ')]//*[@role='region']");
    await expect(content).not.toHaveAttribute("style", /height/);
};
export const openSection = async (page: Page, name: string) => {
    await section(page, name).click();
    await expectOpened(section(page, name));
};

export const chooseInsuranceRate = async (page: Page) => {
    await openSection(page, "Assurance emprunteur");
    await page.getByRole("radio", { name: "le taux annuel" }).check();
};
export const addFinancedGuarantee = async (page: Page, fee: string) => {
    await openSection(page, "Garantie");
    await page.getByRole("radio", { name: "caution" }).check();
    await field(page, "Frais de garantie").fill(fee);
    await page.getByRole("radio", { name: "avec le prêt" }).check();
};

// 2 600 € of income, 300 € of loans, 22 years, 3.8 %, an insurance of 0.30 % of the initial capital,
// 500 € of application fee, a guarantee of 2 000 € paid with the loan.
export const fillFullExample = async (page: Page) => {
    await field(page, "Crédits en cours").fill("300");
    await page.getByRole("slider", { name: "Durée du prêt" }).fill("22");
    await chooseInsuranceRate(page);
    await addFinancedGuarantee(page, "2000");
    await openSection(page, "Frais de dossier et de courtage");
    await field(page, "Frais de dossier et de courtage").fill("500");
};

// The example of the chart “année par année”: 4 200 € of income, 250 € of loans, 25 years, 3.8 %,
// an insurance of 0.30 % of the remaining capital. The capacity is 225 151,84 €.
export const fillYearExample = async (page: Page) => {
    await field(page, /^Revenu mensuel$/).fill("4200");
    await field(page, "Crédits en cours").fill("250");
    await chooseInsuranceRate(page);
    await page.getByRole("radio", { name: "capital restant dû" }).check();
};

// The three states of the simulator.
export const states: Record<string, (page: Page) => Promise<void>> = {
    "the initial state": async (page) => {
        await expect(results(page).getByText("Capacité d’emprunt maximale", { exact: true })).toBeVisible();
    },
    "an input error": async (page) => {
        await field(page, "Taux d’intérêt").fill("");
        await expect(page.getByRole("group", { name: /Résultat non calculé/ })).toBeVisible();
    },
    "no capacity": async (page) => {
        await field(page, "Crédits en cours").fill("1000");
        await expect(page.getByRole("group", { name: /Aucune capacité d’emprunt calculable/ })).toBeVisible();
    },
};

export const box = async (target: Locator) => {
    const result = await target.boundingBox();
    if (result === null) throw new Error("The element has no box.");
    return result;
};

// A text size of 200 %.
export const doubleTextSize = (page: Page) => page.addStyleTag({ content: "html { font-size: 32px; }" });

export const horizontalOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

// The elements whose content is cut, or that leave the screen at the sides.
export const clippedElements = (target: Locator) =>
    target.evaluate((root) => {
        const found: string[] = [];
        for (const element of [root, ...root.querySelectorAll("*")]) {
            // The text for screen readers is cut on purpose.
            if (element.closest(".mantine-VisuallyHidden-root") !== null) continue;
            if (element instanceof SVGElement && !(element instanceof SVGSVGElement)) continue;
            const area = element.getBoundingClientRect();
            // The lines of an accordion go 8 px beyond the block that holds it, on purpose.
            const room = element.querySelector(".mantine-Accordion-item") === null ? 1 : 9;
            const overflowing = element.scrollWidth > element.clientWidth + room || element.scrollHeight > element.clientHeight + 1;
            if (overflowing || area.left < -1 || area.right > window.innerWidth + 1) found.push(`${element.tagName}.${element.getAttribute("class")}`);
        }
        return found;
    });

// Hovers every year of the chart “année par année”: neither its columns nor its height move.
export const expectChartStillOnEveryYear = async (page: Page, chart: Locator) => {
    const columnList = chart.locator("[aria-hidden='true']").first();
    const layout = async () => {
        const [whole, list] = await Promise.all([box(chart), box(columnList)]);
        return { height: whole.height, columns: list };
    };
    await columnList.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const usual = await layout();
    const columns = await Promise.all((await columnList.locator("> *").all()).map(box));

    for (const [index, column] of columns.entries()) {
        // oxlint-disable-next-line no-await-in-loop -- one year after the other
        await page.mouse.move(column.x + column.width / 2, column.y + column.height / 2);
        // oxlint-disable-next-line no-await-in-loop
        await expect(chart.locator("p:visible").first()).toHaveText(new RegExp(`^${index === 0 ? "1re" : `${index + 1}e`}\\s`));
        // oxlint-disable-next-line no-await-in-loop
        expect(await layout()).toEqual(usual);
    }
};
