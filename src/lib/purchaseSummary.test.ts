import { describe, expect, it } from "vitest";

import type { Insurance } from "./loan";
import { validatePurchaseInputs, type PurchaseInputs } from "./purchase";
import { buildPurchaseCard, type PurchaseSelection } from "./purchaseCard";
import { buildPurchaseSummary } from "./purchaseSummary";

// The amounts of the screen have no-break spaces: the expected texts use plain spaces.
const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value).replace(/[\u00A0\u202F]/g, " "));

// The example of issue #13: a purchase of 216 000 €, an income of 3 600 €, 60 000 € of contribution available, 1 000 € of application fee.
const INPUTS: PurchaseInputs = {
    price: 200000,
    purchaseFees: 16000,
    availableContribution: 60000,
    monthlyIncome: 3600,
    currentLoanInstallments: 0,
    rates: { 15: 3.14, 20: 3.27, 25: 3.35 },
    otherContribution: undefined,
    otherDuration: undefined,
    otherRate: undefined,
};
const NO_INSURANCE: Insurance = { mode: "flat", monthlyPremium: 0 };

type Options = {
    inputs?: Partial<PurchaseInputs>;
    selection?: PurchaseSelection;
    insurance?: Insurance;
    applicationFee?: number;
    guaranteeFee?: number;
    isGuaranteeFinanced?: boolean;
    isFormValid?: boolean;
};

const summaryOf = (options: Options = {}) => {
    const inputs = { ...INPUTS, ...options.inputs };
    const params = {
        inputs,
        errors: validatePurchaseInputs(inputs),
        isFormValid: options.isFormValid ?? true,
        insurance: options.insurance ?? NO_INSURANCE,
        applicationFee: options.applicationFee ?? 1000,
        guaranteeFee: options.guaranteeFee ?? 0,
        isGuaranteeFinanced: options.isGuaranteeFinanced ?? false,
    };
    return buildPurchaseSummary({ ...params, card: buildPurchaseCard(params), selection: options.selection ?? { row: 40000, column: 20 } });
};

// The calculated summary, with plain spaces.
const setting = (options?: Options) => {
    const summary = summaryOf(options);
    if (summary === null || summary.kind !== "setting") throw new Error("The setting is not calculated.");
    return plain(summary) as typeof summary;
};
const values = (options?: Options) => Object.fromEntries(setting(options).rows.map((row) => [row.label, row.value]));
const notes = (options?: Options) => Object.fromEntries(setting(options).rows.map((row) => [row.label, row.note]));

describe("buildPurchaseSummary", () => {
    it("says the example of the issue: 1 000,05 € a month, under the limit at 27,8 %", () => {
        expect(setting().context).toBe("40 000 € d’apport, sur 20 ans au taux de 3,27 %");
        expect(setting().loan).toEqual({ installment: "1 000,05 €", verdict: "Sous la limite de 35 %", isOverLimit: false });
        expect(values()).toEqual({
            "Taux d’endettement": "27,8 %",
            "Capital emprunté": "176 000 €",
            "Intérêts sur toute la durée": "64 012 €",
            "Épargne conservée": "19 000 €",
        });
        expect(notes()).toEqual({
            "Taux d’endettement": "1 000,05 € par mois sur un revenu de 3 600,00 €",
            "Capital emprunté": "216 000 € d’achat, moins 40 000 € d’apport",
            "Intérêts sur toute la durée": "240 mensualités",
            "Épargne conservée": "60 000 € disponibles, moins 40 000 € d’apport et 1 000 € de frais de dossier et de courtage",
        });
    });

    it("counts the insurance in the debt ratio: 29,0 % with 0,30 % of the initial capital", () => {
        const insurance: Insurance = { mode: "rate", annualRate: 0.3, basis: "initial" };

        expect(values({ insurance })["Taux d’endettement"]).toBe("29,0 %");
        expect(setting({ insurance }).loan?.installment).toBe("1 000,05 €");
    });

    it("says that a setting is above the limit: 36,0 % for 30 000 € over 15 years", () => {
        const options: Options = { inputs: { availableContribution: 30000 }, selection: { row: 30000, column: 15 } };

        expect(setting(options).loan).toEqual({ installment: "1 297,04 €", verdict: "Au-dessus de la limite de 35 %", isOverLimit: true });
        expect(values(options)["Taux d’endettement"]).toBe("36,0 %");
    });

    it("gives the missing sum when the kept savings are negative", () => {
        const summary = setting({ selection: { row: "first", column: 20 } });

        expect(summary.shortfall).toEqual({
            title: "Il vous manque 1 000 €",
            message: "L’apport utilisé et les frais de dossier et de courtage dépassent votre apport disponible de 1 000 €.",
        });
        expect(Object.fromEntries(summary.rows.map((row) => [row.label, row.value]))["Épargne conservée"]).toBe("-1 000 €");
        expect(setting().shortfall).toBeNull();
    });

    it("explains a financed guarantee in the capital, and a guarantee paid upfront in the kept savings", () => {
        const financed: Options = { guaranteeFee: 2000, isGuaranteeFinanced: true };
        expect(values(financed)["Capital emprunté"]).toBe("178 000 €");
        expect(notes(financed)["Capital emprunté"]).toBe("216 000 € d’achat, moins 40 000 € d’apport, plus 2 000 € de frais de garantie");
        expect(values(financed)["Épargne conservée"]).toBe("19 000 €");

        const upfront: Options = { guaranteeFee: 2000 };
        expect(values(upfront)["Épargne conservée"]).toBe("17 000 €");
        expect(notes(upfront)["Épargne conservée"]).toBe(
            "60 000 € disponibles, moins 40 000 € d’apport, 1 000 € de frais de dossier et de courtage et 2 000 € de frais de garantie"
        );
        expect(notes(upfront)["Capital emprunté"]).toBe("216 000 € d’achat, moins 40 000 € d’apport");
    });

    it("names each fee paid upfront when they make the savings negative", () => {
        const shortfallOf = (applicationFee: number) =>
            setting({ selection: { row: "first", column: 20 }, applicationFee, guaranteeFee: 2000 }).shortfall?.message;

        expect(shortfallOf(0)).toBe("L’apport utilisé et les frais de garantie dépassent votre apport disponible de 2 000 €.");
        expect(shortfallOf(1000)).toBe(
            "L’apport utilisé, les frais de dossier et de courtage et les frais de garantie dépassent votre apport disponible de 3 000 €."
        );
    });

    it("keeps only the savings without a loan: 14 000 € with 230 000 € of contribution available", () => {
        const summary = setting({ inputs: { availableContribution: 230000 }, selection: { row: "first", column: 20 }, guaranteeFee: 2000 });

        expect(summary.context).toBe("216 000 € d’apport");
        expect(summary.loan).toBeNull();
        expect(summary.rows).toEqual([{ label: "Épargne conservée", value: "14 000 €", note: "230 000 € disponibles, moins 216 000 € d’apport" }]);
        expect(summary.shortfall).toBeNull();
    });
});

describe("buildPurchaseSummary, link to “Un montant précis”", () => {
    it("writes the loan, the duration and the rate of the setting: 176 000 €, 20 years, 3,27 %", () => {
        expect(setting().link).toEqual({
            help: "Ouvre « Un montant précis » avec 176 000 €, sur 20 ans à 3,27 % : coûts, TAEG et tableau d’amortissement.",
            values: { principal: 176000, durationYears: 20, interestRate: 3.27 },
        });
    });

    it("counts the financed guarantee in the principal, and keeps a free duration and rate", () => {
        const options: Options = {
            inputs: { otherContribution: 42500, otherDuration: 22, otherRate: 3.3 },
            selection: { row: "other", column: "other" },
            guaranteeFee: 2000,
            isGuaranteeFinanced: true,
        };

        expect(setting(options).link?.values).toEqual({ principal: 175500, durationYears: 22, interestRate: 3.3 });
    });

    it("writes a principal without a floating-point residue", () => {
        // 200 000,10 + 16 000,20 − 40 000 is 176 000,30000000002.
        expect(setting({ inputs: { price: 200000.1, purchaseFees: 16000.2 } }).link?.values.principal).toBe(176000.3);
    });

    it("is absent without a loan", () => {
        expect(setting({ inputs: { availableContribution: 230000 }, selection: { row: "first", column: 20 } }).link).toBeNull();
    });
});

describe("buildPurchaseSummary for a setting that is not calculated", () => {
    const messageOf = (options: Options) => {
        const summary = summaryOf(options);
        return summary?.kind === "unavailable" ? summary.message : summary;
    };
    const rates = { 15: 3.14, 20: undefined, 25: 3.35 };
    const freeColumn: PurchaseSelection = { row: 40000, column: "other" };
    const freeRow: PurchaseSelection = { row: "other", column: 20 };

    it("says that the rate of the column is to correct", () => {
        expect(messageOf({ inputs: { rates } })).toBe("Le taux sur 20 ans est à corriger : le détail de ce réglage n’est pas calculé.");
    });

    it.each([
        { name: "nothing", inputs: {} },
        { name: "a duration alone", inputs: { otherDuration: 22 } },
        { name: "a rate alone", inputs: { otherRate: 3.3 } },
    ])("asks for a duration and its rate when the free column has $name", ({ inputs }) => {
        expect(messageOf({ inputs, selection: freeColumn })).toBe(
            "Saisissez une durée et son taux dans la colonne « Autre durée », ou choisissez une autre case."
        );
    });

    it("asks for an other contribution when the free row is empty", () => {
        expect(messageOf({ selection: freeRow })).toBe("Saisissez un autre apport, ou choisissez une case de la carte.");
    });

    it.each([
        { name: "duration", inputs: { otherDuration: 30, otherRate: 3.3 } },
        { name: "rate", inputs: { otherDuration: 22, otherRate: -1 } },
    ])("says that the free column is to correct with a $name in error", ({ inputs }) => {
        expect(messageOf({ inputs, selection: freeColumn })).toBe("L’autre durée est à corriger : ce réglage n’est pas calculé.");
    });

    it("says that the other contribution is to correct when it is in error", () => {
        expect(messageOf({ inputs: { otherContribution: 75000 }, selection: freeRow })).toBe("L’autre apport est à corriger : ce réglage n’est pas calculé.");
    });

    it("says nothing with an error in the form", () => {
        expect(summaryOf({ inputs: { price: undefined }, isFormValid: false })).toBeNull();
    });
});
