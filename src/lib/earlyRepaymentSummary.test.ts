import { describe, expect, it } from "vitest";

import { simulateEarlyRepayment, type OneOffPaymentInput } from "./earlyRepayment";
import {
    buildEarlyRepaymentSummary,
    buildLoanReminder,
    describeEarlyRepaymentFee,
    describeEarlyRepaymentLoan,
    describeInstallmentNumber,
    describeOneOffPayment,
    describeRefusableAmount,
} from "./earlyRepaymentSummary";
import type { Insurance } from "./loan";

// The texts hold no-break spaces: the tests read them as normal spaces.
const asRead = (text: string) => text.replace(/\s/g, " ");
const sentence = (parts: { text: string }[]) => asRead(parts.map((part) => part.text).join(""));

// The loan of the issue: 176 064 € at 3.8 % over 25 years, an installment of 910,00 €.
const noInsurance: Insurance = { mode: "flat", monthlyPremium: 0 };
const initialRate: Insurance = { mode: "rate", annualRate: 0.3, basis: "initial" };
const loan = { principal: 176064.06, interestRate: 3.8, durationYears: 25, installment: 910, firstPremium: 0, insurance: noInsurance };

describe("buildLoanReminder", () => {
    it("gives the capital, the rate, the duration, the installment and no insurance", () => {
        expect(sentence(buildLoanReminder(loan))).toBe("Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, sans assurance.");
    });

    it("adds the premium of an insurance", () => {
        expect(sentence(buildLoanReminder({ ...loan, firstPremium: 44.016, insurance: initialRate }))).toBe(
            "Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, plus 44,02 € d’assurance."
        );
    });

    it("says that the premium of an insurance on the remaining capital is the one of the first month", () => {
        expect(sentence(buildLoanReminder({ ...loan, firstPremium: 44.016, insurance: { ...initialRate, basis: "remaining" } }))).toBe(
            "Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, plus 44,02 € d’assurance le premier mois."
        );
    });

    it("says “sur 1 an” for a loan of one year, and stands out the capital and the installment", () => {
        const parts = buildLoanReminder({ ...loan, durationYears: 1 });

        expect(sentence(parts)).toContain("sur 1 an,");
        expect(parts.filter((part) => part.isStrong).map((part) => asRead(part.text))).toEqual(["176 064 €", "910,00 €"]);
    });
});

describe("describeEarlyRepaymentLoan", () => {
    it("says with which loan the button simulates", () => {
        expect(asRead(describeEarlyRepaymentLoan(loan))).toBe("Avec votre prêt de 176 064 € sur 25 ans à 3,8 %.");
    });
});

const shorten = (amount: number, installmentNumber: number): OneOffPaymentInput => ({
    amount,
    installmentNumber,
    effect: "shorten",
    earlyRepaymentFee: undefined,
});
const reduce = (amount: number, installmentNumber: number): OneOffPaymentInput => ({ ...shorten(amount, installmentNumber), effect: "reduceInstallment" });

// The expected texts are those of the mockups and of the issue, with the loan of 176 064 €.
const summarize = (oneOffPayments: OneOffPaymentInput[], insurance: Insurance = noInsurance) => {
    const simulation = simulateEarlyRepayment({ principal: 176064, interestRate: 3.8, totalMonths: 300, insurance, oneOffPayments });
    return buildEarlyRepaymentSummary({ simulation, insurance });
};

const readCard = (summary: ReturnType<typeof summarize>) => {
    const card = summary?.card;
    return card === undefined ? [] : [card.label, card.amount, card.note, ...(card.detail === undefined ? [] : [card.detail])].map(asRead);
};
const readSavings = (summary: ReturnType<typeof summarize>) =>
    (summary?.savingRows ?? []).map(({ label, value, note }) => [label, asRead(value), ...(note === undefined ? [] : [note])]);
const readComparison = (summary: ReturnType<typeof summarize>) =>
    (summary?.comparisonRows ?? []).map((row) => [row.label, asRead(row.without), asRead(row.with)]);

describe("buildEarlyRepaymentSummary", () => {
    it("has nothing to show without a payment that counts", () => {
        expect(summarize([])).toBeNull();
        expect(summarize([{ ...shorten(20000, 60), installmentNumber: undefined }])).toBeNull();
    });

    it("says how much earlier the loan ends, what is saved, and compares", () => {
        const summary = summarize([shorten(20000, 60)]);

        expect(readCard(summary)).toEqual(["Votre prêt finit", "3 ans et 7 mois plus tôt", "après 21 ans et 5 mois au lieu de 25 ans"]);
        expect(readSavings(summary)).toEqual([
            ["Intérêts en moins", "19 886 €"],
            ["Indemnités de remboursement anticipé", "− 380 €", "maximum légal"],
            ["Économie finale", "19 506 €"],
        ]);
        expect(summary?.savingRows.at(-1)?.emphasized).toBe(true);
        expect(readComparison(summary)).toEqual([
            ["Durée", "25 ans", "21 ans et 5 mois"],
            ["Mensualité de crédit", "910,00 €", "910,00 €"],
            ["Intérêts", "96 936 €", "77 050 €"],
        ]);
        expect(asRead(summary?.status ?? "")).toBe("Votre prêt finit 3 ans et 7 mois plus tôt, économie finale : 19 506 €.");
    });

    it("says the new installment when the end date does not move", () => {
        const summary = summarize([reduce(20000, 60)]);

        expect(readCard(summary)).toEqual(["Nouvelle mensualité de crédit", "790,90 €", "au lieu de 910,00 €, à partir de la 61e mensualité"]);
        expect(readSavings(summary)).toEqual([
            ["Intérêts en moins", "8 584 €"],
            ["Indemnités de remboursement anticipé", "− 380 €", "maximum légal"],
            ["Économie finale", "8 204 €"],
        ]);
        expect(readComparison(summary)).toEqual([
            ["Durée", "25 ans", "25 ans"],
            ["Mensualité de crédit, à la fin", "910,00 €", "790,90 €"],
            ["Intérêts", "96 936 €", "88 352 €"],
        ]);
        expect(asRead(summary?.status ?? "")).toBe("Nouvelle mensualité de crédit : 790,90 €, économie finale : 8 204 €.");
    });

    it("gives the last installment too when the loan ends earlier", () => {
        const summary = summarize([reduce(20000, 60), shorten(15000, 120)]);

        expect(readCard(summary)).toEqual([
            "Votre prêt finit",
            "2 ans et 7 mois plus tôt",
            "après 22 ans et 5 mois au lieu de 25 ans",
            "Mensualité de crédit : 790,90 € à partir de la 61e",
        ]);
    });

    it("sums the fees of the payments that count, in the limit cases of the mockup", () => {
        const summary = summarize([shorten(10000, 60), shorten(200000, 120), shorten(5000, 200)]);

        expect(readCard(summary)).toEqual(["Votre prêt finit", "15 ans plus tôt", "après 10 ans au lieu de 25 ans"]);
        expect(readSavings(summary)).toEqual([
            ["Intérêts en moins", "41 181 €"],
            ["Indemnités de remboursement anticipé", "− 2 330 €", "maximum légal"],
            ["Économie finale", "38 851 €"],
        ]);
        expect(readComparison(summary).at(-1)).toEqual(["Intérêts", "96 936 €", "55 755 €"]);
    });

    it("adds the insurance when the loan has one", () => {
        const summary = summarize([shorten(20000, 60)], initialRate);

        expect(readSavings(summary)[1]).toEqual(["Assurance en moins", "1 893 €", "le prêt finit plus tôt"]);
        expect(readComparison(summary).at(-1)).toEqual(["Assurance", "13 205 €", "11 312 €"]);
    });

    it("does not explain an insurance saving by an earlier end when the date does not move", () => {
        expect(readSavings(summarize([reduce(20000, 60)], initialRate))[1]).toEqual(["Assurance en moins", "0 €"]);
    });

    it("says whose fees are not the legal maximum, and writes 0 € without minus", () => {
        const own = summarize([{ ...shorten(20000, 60), earlyRepaymentFee: 0 }]);
        const several = summarize([shorten(20000, 60), { ...reduce(15000, 120), earlyRepaymentFee: 0 }]);

        expect(readSavings(own)[1]).toEqual(["Indemnités de remboursement anticipé", "0 €", "votre saisie"]);
        expect(readSavings(several)[1]).toEqual(["Indemnités de remboursement anticipé", "− 380 €", "total de vos versements en une fois"]);
    });

    it("says “À la même date” for a gain of less than one month", () => {
        const summary = summarize([shorten(100, 60)]);

        expect(readCard(summary)).toEqual(["Votre prêt finit", "À la même date", "Votre dernière mensualité est plus petite"]);
        expect(readSavings(summary)[0]).toEqual(["Intérêts en moins", "114 €"]);
        expect(asRead(summary?.status ?? "")).toMatch(/^Votre prêt finit à la même date, économie finale : /);
    });

    it("turns the saving into a cost when the fees are higher", () => {
        const summary = summarize([shorten(5000, 294)]);

        expect(readSavings(summary)).toEqual([
            ["Intérêts en moins", "59 €"],
            ["Indemnités de remboursement anticipé", "− 95 €", "maximum légal"],
            ["Coût en plus", "36 €"],
        ]);
        expect(asRead(summary?.status ?? "")).toContain("coût en plus : 36 €.");
    });
});

describe("describeOneOffPayment", () => {
    const describe_ = (input: OneOffPaymentInput, hasError = false) => {
        const simulation = simulateEarlyRepayment({ principal: 176064, interestRate: 3.8, totalMonths: 300, insurance: noInsurance, oneOffPayments: [input] });
        const { summary, problem } = describeOneOffPayment({ input, outcome: hasError ? undefined : simulation.oneOffPayments[0], hasError });
        return problem === undefined ? [asRead(summary)] : [asRead(summary), asRead(problem)];
    };

    it("gives the amount, the installment number and the choice", () => {
        expect(describe_(shorten(20000, 60))).toEqual(["20 000 €, mensualité n° 60, finir plus tôt"]);
        expect(describe_(reduce(20000, 120))).toEqual(["20 000 €, mensualité n° 120, payer moins chaque mois"]);
    });

    it("says that a payment without amount or number is to complete", () => {
        expect(describe_({ ...shorten(20000, 60), amount: undefined })).toEqual(["À compléter"]);
        expect(describe_({ ...shorten(0, 60) })).toEqual(["À compléter"]);
        expect(describe_({ ...shorten(20000, 60), installmentNumber: undefined })).toEqual(["À compléter"]);
    });

    it("says that a field is to correct, with the amount when there is one", () => {
        expect(describe_(shorten(20000, 320), true)).toEqual(["20 000 €, à corriger"]);
        expect(describe_(shorten(-5, 60), true)).toEqual(["à corriger"]);
    });

    it("names the problem of the payment", () => {
        expect(describe_(shorten(10000, 60))[1]).toBe("10 % du capital ou moins : à vérifier");
        expect(describe_(shorten(200000, 120))[1]).toBe("Ce versement solde le prêt : 124 708 € suffisent");
        expect(describe_(shorten(200000, 60))[1]).toBe("Ce versement solde le prêt : 152 815 € suffisent");
    });

    it("says that a payment after the end of the loan does not count", () => {
        const input = shorten(5000, 200);

        expect(asRead(describeOneOffPayment({ input, outcome: { status: "afterEnd" }, hasError: false }).problem ?? "")).toBe(
            "Le prêt est déjà remboursé : ce versement ne compte pas"
        );
    });
});

describe("describeRefusableAmount", () => {
    it("gives 10 % of the borrowed capital", () => {
        expect(asRead(describeRefusableAmount(176064.06))).toBe(
            "Votre contrat peut refuser ce versement : il ne dépasse pas 17 606 €, soit 10 % du capital emprunté."
        );
    });
});

describe("describeInstallmentNumber", () => {
    it("says how long after the start of the loan the payment comes", () => {
        expect(describeInstallmentNumber(60, 300)).toBe("Après 5 ans.");
        expect(describeInstallmentNumber(61, 300)).toBe("Après 5 ans et 1 mois.");
    });

    it("gives the range without a number", () => {
        expect(describeInstallmentNumber(undefined, 300)).toBe("De 1 à 299.");
    });
});

describe("describeEarlyRepaymentFee", () => {
    const counted = { status: "counted", repaid: 15000, capitalBefore: 100000, maximumFee: 285, fee: 285 } as const;
    const outcome = { ...counted, isAtLegalMaximum: true, isPayingOff: false, isAtMostTenPercent: true };
    const read = (params: Parameters<typeof describeEarlyRepaymentFee>[0]) => {
        const { value, help, restore } = describeEarlyRepaymentFee(params);
        return { value, help, restore: restore === undefined ? undefined : asRead(restore) };
    };

    it("shows the legal maximum, rounded to the euro, while the user does not change it", () => {
        expect(read({ entered: null, outcome: { ...outcome, maximumFee: 284.6 }, hasErrors: false })).toEqual({
            value: 285,
            help: "Maximum légal. Votre contrat peut prévoir moins.",
            restore: undefined,
        });
    });

    it("keeps the entered value, even emptied, and offers the maximum back", () => {
        for (const entered of [500, ""] as const) {
            expect(read({ entered, outcome, hasErrors: false })).toEqual({
                value: entered,
                help: "Votre saisie.",
                restore: "Remettre le maximum légal : 285 €",
            });
        }
    });

    it("says when the maximum will show", () => {
        expect(read({ entered: null, outcome: { status: "incomplete" }, hasErrors: false })).toEqual({
            value: "",
            help: "Le maximum légal s’affiche quand le versement est saisi.",
            restore: undefined,
        });
        expect(read({ entered: null, outcome: undefined, hasErrors: true })).toEqual({
            value: "",
            help: "Le maximum légal s’affiche quand la saisie est corrigée.",
            restore: undefined,
        });
    });

    it("gives no fee to a payment after the end of the loan", () => {
        expect(read({ entered: null, outcome: { status: "afterEnd" }, hasErrors: false }).value).toBe(0);
    });
});
