import { describe, expect, it } from "vitest";

import { simulateEarlyRepayment, type InstallmentIncreaseInput, type OneOffPaymentInput } from "./earlyRepayment";
import {
    buildEarlyRepaymentSummary,
    buildLoanReminder,
    describeEarlyRepaymentFee,
    describeEarlyRepaymentStatus,
    describeIncreaseProblem,
    describeIncreaseStart,
    describeInstallmentNumber,
    describeOneOffPayment,
    describeRefusableAmount,
    hasEarlyRepayment,
} from "./earlyRepaymentSummary";
import type { FirstInstallment } from "./installmentDate";
import { calculateMaxLoanPrincipal, simulateLoan, type Insurance } from "./loan";
import type { Loan } from "./loanDetail";

// The texts hold no-break spaces: the tests read them as normal spaces.
const asRead = (text: string) => text.replace(/\s/g, " ");
const sentence = (parts: { text: string }[]) => asRead(parts.map((part) => part.text).join(""));

// The loan of the issue: 176 064 € at 3.8 % over 25 years, an installment of 910,00 €.
const noInsurance: Insurance = { mode: "flat", monthlyPremium: 0 };
const initialRate: Insurance = { mode: "rate", annualRate: 0.3, basis: "initial" };
const loanWith = (insurance: Insurance, durationYears = 25): Loan => {
    const terms = { principal: 176064.06, interestRate: 3.8, insurance, applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false };
    const simulation = simulateLoan({ ...terms, totalMonths: durationYears * 12 });
    return { ...terms, principalName: "le capital à emprunter", durationYears, guaranteeType: "none", simulation };
};

describe("buildLoanReminder", () => {
    it("gives the capital, the rate, the duration, the installment and no insurance", () => {
        expect(sentence(buildLoanReminder(loanWith(noInsurance)))).toBe("Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, sans assurance.");
    });

    it("adds the premium of an insurance", () => {
        expect(sentence(buildLoanReminder(loanWith(initialRate)))).toBe(
            "Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, plus 44,02 € d’assurance."
        );
    });

    it("says that the premium of an insurance on the remaining capital is the one of the first month", () => {
        expect(sentence(buildLoanReminder(loanWith({ ...initialRate, basis: "remaining" })))).toBe(
            "Votre prêt : 176 064 € à 3,8 % sur 25 ans, 910,00 € par mois, plus 44,02 € d’assurance le premier mois."
        );
    });

    it("says “sur 1 an” for a loan of one year", () => {
        expect(sentence(buildLoanReminder(loanWith(noInsurance, 1)))).toContain("sur 1 an,");
    });

    it("stands out the capital and the installment", () => {
        expect(
            buildLoanReminder(loanWith(noInsurance))
                .filter((part) => part.isStrong)
                .map((part) => asRead(part.text))
        ).toEqual(["176 064 €", "910,00 €"]);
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
const summarize = (
    oneOffPayments: OneOffPaymentInput[],
    insurance: Insurance = noInsurance,
    { installmentIncrease, firstInstallment }: { installmentIncrease?: InstallmentIncreaseInput; firstInstallment?: FirstInstallment } = {}
) => {
    const simulation = simulateEarlyRepayment({
        principal: 176064,
        interestRate: 3.8,
        totalMonths: 300,
        insurance,
        oneOffPayments,
        installmentIncrease,
    });
    return buildEarlyRepaymentSummary({ simulation, insurance, firstInstallment });
};

// The first installment of the examples of the issue and of the mockups.
const firstInstallment = { month: 2, year: 2027 };
const increase = (amount: number, installmentNumber: number) => ({ amount, installmentNumber });

const readCard = (summary: ReturnType<typeof summarize>) => {
    const card = summary?.card;
    return card === undefined ? [] : [card.label, card.amount, card.note, ...(card.detail === undefined ? [] : [card.detail])].map(asRead);
};
const readSavings = (summary: ReturnType<typeof summarize>) =>
    (summary?.savingRows ?? []).map(({ label, value, note }) => [label, asRead(value), ...(note === undefined ? [] : [note])]);

describe("buildEarlyRepaymentSummary", () => {
    it("has nothing to show without a payment that counts", () => {
        expect(summarize([])).toBeNull();
        expect(summarize([{ ...shorten(20000, 60), installmentNumber: undefined }])).toBeNull();
    });

    it("says how much earlier the loan ends, and what is saved", () => {
        const summary = summarize([shorten(20000, 60)]);

        expect(readCard(summary)).toEqual(["Votre prêt finit", "3 ans et 7 mois plus tôt", "après 21 ans et 5 mois au lieu de 25 ans"]);
        expect(readSavings(summary)).toEqual([
            ["Intérêts en moins", "19 886 €"],
            ["Indemnités de remboursement anticipé", "− 380 €", "maximum légal"],
            ["Économie finale", "19 506 €"],
        ]);
        expect(summary?.savingRows.at(-1)?.emphasized).toBe(true);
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
    });

    it("adds the insurance when the loan has one", () => {
        const summary = summarize([shorten(20000, 60)], initialRate);

        expect(readSavings(summary)[1]).toEqual(["Assurance en moins", "1 893 €", "le prêt finit plus tôt"]);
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

// Only a result changes the costs, the chart and the table.
describe("hasEarlyRepayment", () => {
    const simulate = (oneOffPayments: OneOffPaymentInput[], installmentIncrease?: InstallmentIncreaseInput) =>
        hasEarlyRepayment(
            simulateEarlyRepayment({ principal: 176064, interestRate: 3.8, totalMonths: 300, insurance: noInsurance, oneOffPayments, installmentIncrease })
        );

    it("needs a payment or an increase that counts", () => {
        expect(simulate([])).toBe(false);
        expect(simulate([{ ...shorten(20000, 60), amount: undefined }])).toBe(false);
        expect(simulate([], { amount: undefined, installmentNumber: 13 })).toBe(false);
        expect(simulate([shorten(20000, 60)])).toBe(true);
        expect(simulate([], increase(100, 13))).toBe(true);
    });
});

describe("buildEarlyRepaymentSummary: the increase of the installment", () => {
    it("shows an increase alone, without fees, with the new installment in the card", () => {
        const summary = summarize([], noInsurance, { installmentIncrease: increase(100, 13) });

        expect(readCard(summary)).toEqual([
            "Votre prêt finit",
            "3 ans et 7 mois plus tôt",
            "après 21 ans et 5 mois au lieu de 25 ans",
            "Mensualité de crédit : 1 010,00 € à partir de la 13e",
        ]);
        expect(readSavings(summary)).toEqual([
            ["Intérêts en moins", "15 040 €"],
            ["Économie finale", "15 040 €"],
        ]);
        expect(asRead(summary?.status ?? "")).toBe("Votre prêt finit 3 ans et 7 mois plus tôt, économie finale : 15 040 €.");
    });

    it("adds the increase to two payments with different choices, as in the mockup", () => {
        const payments = [shorten(20000, 60), { ...reduce(15000, 120), earlyRepaymentFee: 0 }];
        const summary = summarize(payments, initialRate, { installmentIncrease: increase(100, 13) });

        expect(readCard(summary)).toEqual([
            "Votre prêt finit",
            "6 ans et 6 mois plus tôt",
            "après 18 ans et 6 mois au lieu de 25 ans",
            "Mensualité de crédit : 837,21 € à partir de la 121e",
        ]);
        expect(readSavings(summary)).toEqual([
            ["Intérêts en moins", "32 882 €"],
            ["Assurance en moins", "3 433 €", "le prêt finit plus tôt"],
            ["Indemnités de remboursement anticipé", "− 380 €", "total de vos versements en une fois"],
            ["Économie finale", "35 936 €"],
        ]);
    });

    // 1 € a month from the n° 299: the loan keeps its duration, and only the card can give the new installment.
    it("gives the new installment of an increase that gains no month", () => {
        const summary = summarize([], noInsurance, { installmentIncrease: increase(1, 299) });

        expect(readCard(summary)).toEqual([
            "Votre prêt finit",
            "À la même date",
            "Votre dernière mensualité est plus petite",
            "Mensualité de crédit : 911,00 € à partir de la 299e",
        ]);
    });

    it("writes “1re” for an increase from the first installment", () => {
        expect(readCard(summarize([], noInsurance, { installmentIncrease: increase(100, 1) })).at(-1)).toBe(
            "Mensualité de crédit : 1 010,00 € à partir de la 1re"
        );
    });

    it("has nothing to show with an increase without amount", () => {
        expect(summarize([], noInsurance, { installmentIncrease: { amount: undefined, installmentNumber: 13 } })).toBeNull();
    });

    it("does not count an increase after the end of the loan: no new installment", () => {
        const summary = summarize([shorten(60000, 60)], noInsurance, { installmentIncrease: increase(100, 250) });

        expect(summary?.card.detail).toBeUndefined();
    });
});

describe("buildEarlyRepaymentSummary: the four simulations of the issue #45", () => {
    // The capacity of a budget of 1 220 € over 25 years, 225 151 €, with an insurance on the remaining capital.
    const insurance: Insurance = { mode: "rate", annualRate: 0.3, basis: "remaining" };
    const principal = calculateMaxLoanPrincipal({ monthlyBudget: 1220, interestRate: 3.8, totalMonths: 300, insurance });

    it.each<[string, OneOffPaymentInput[], InstallmentIncreaseInput | undefined, string, string | undefined, string]>([
        ["an increase", [], increase(100, 13), "2 ans et 11 mois plus tôt", "Mensualité de crédit : 1 263,71 € à partir de la 13e", "16 862 €"],
        ["a payment, to finish earlier", [shorten(20000, 60)], undefined, "2 ans et 10 mois plus tôt", undefined, "21 709 €"],
        ["a payment, to pay less each month", [reduce(20000, 60)], undefined, "1 044,61 €", undefined, "8 881 €"],
        [
            "the increase and two payments",
            [shorten(20000, 60), { ...reduce(15000, 120), earlyRepaymentFee: 0 }],
            increase(100, 13),
            "5 ans et 4 mois plus tôt",
            "Mensualité de crédit : 1 108,90 € à partir de la 121e",
            "37 523 €",
        ],
    ])("gives the card and the final saving with %s", (_, oneOffPayments, installmentIncrease, amount, detail, saving) => {
        const simulation = simulateEarlyRepayment({ principal, interestRate: 3.8, totalMonths: 300, insurance, oneOffPayments, installmentIncrease });
        const summary = buildEarlyRepaymentSummary({ simulation, insurance });

        expect(asRead(summary?.card.amount ?? "")).toBe(amount);
        expect(summary?.card.detail === undefined ? undefined : asRead(summary.card.detail)).toBe(detail);
        expect(readSavings(summary).at(-1)).toEqual(["Économie finale", saving]);
    });
});

describe("buildEarlyRepaymentSummary: the dates", () => {
    it("says the dates of the end in the card", () => {
        const summary = summarize([shorten(20000, 60)], noInsurance, { firstInstallment });

        expect(readCard(summary)).toEqual(["Votre prêt finit", "3 ans et 7 mois plus tôt", "en juin 2048 au lieu de janvier 2052"]);
        expect(asRead(summary?.status ?? "")).toBe("Votre prêt finit 3 ans et 7 mois plus tôt, économie finale : 19 506 €.");
    });

    it("says the new installment, without dates, when the end does not move", () => {
        const summary = summarize([reduce(20000, 60)], noInsurance, { firstInstallment });

        expect(readCard(summary)).toEqual(["Nouvelle mensualité de crédit", "790,90 €", "au lieu de 910,00 €, à partir de la 61e mensualité"]);
    });
});

describe("describeEarlyRepaymentStatus", () => {
    const read = (oneOffPayments: OneOffPaymentInput[], installmentIncrease?: InstallmentIncreaseInput, yearError?: string, first?: FirstInstallment) => {
        const simulation = simulateEarlyRepayment({
            principal: 176064,
            interestRate: 3.8,
            totalMonths: 300,
            insurance: noInsurance,
            oneOffPayments,
            installmentIncrease,
        });
        const result = buildEarlyRepaymentSummary({ simulation, insurance: noInsurance, firstInstallment: first });
        return asRead(describeEarlyRepaymentStatus({ result, simulation, yearError, firstInstallment: first }));
    };
    const RESULT = "Votre prêt finit 3 ans et 7 mois plus tôt, économie finale : 19 506 €.";

    it("gives the result alone when no entry needs attention", () => {
        expect(read([shorten(20000, 60)])).toBe(RESULT);
    });

    it("says that nothing counts, so that the loss of the result is read", () => {
        expect(read([])).toBe("Aucun remboursement anticipé compté.");
        expect(read([{ ...shorten(20000, 60), amount: undefined }])).toBe("Aucun remboursement anticipé compté.");
    });

    it("says the end of the loan when nothing counts and the dates are known: the screen shows it", () => {
        expect(read([], undefined, undefined, firstInstallment)).toBe("Aucun remboursement anticipé compté. Fin du prêt : janvier 2052.");
    });

    it("names the payments that repay the loan, that do not count, and that the contract may refuse", () => {
        expect(read([shorten(10000, 60), shorten(200000, 120), shorten(30000, 200)])).toMatch(
            / Versement 1 : votre contrat peut le refuser\. Versement 2 : solde le prêt\. Versement 3 : ne compte pas\.$/
        );
    });

    it("names an increase after the end of the loan", () => {
        expect(read([shorten(60000, 60)], increase(100, 250))).toMatch(/ Hausse de la mensualité : ne compte pas\.$/);
    });

    it("adds the error of the year, which removes the dates", () => {
        expect(read([shorten(20000, 60)], undefined, "L’année doit être comprise entre 2000 et 2100")).toBe(
            `${RESULT} L’année doit être comprise entre 2000 et 2100.`
        );
    });
});

describe("describeIncreaseStart", () => {
    const read = (installmentNumber: number | undefined, first?: FirstInstallment, totalMonths = 300) =>
        asRead(describeIncreaseStart(installmentNumber, totalMonths, first));

    it("says how long after the start of the loan the increase comes: the installments already paid", () => {
        expect(read(13)).toBe("De 1 à 299, obligatoire avec une hausse. Après 1 an. Souvent possible après un ou deux ans.");
        expect(read(13, firstInstallment)).toBe("De 1 à 299, obligatoire avec une hausse. Après 1 an, en février 2028. Souvent possible après un ou deux ans.");
    });

    it("has nothing before the first installment", () => {
        expect(read(1)).toBe("De 1 à 299, obligatoire avec une hausse. Dès la première mensualité. Souvent possible après un ou deux ans.");
        expect(read(1, firstInstallment)).toBe(
            "De 1 à 299, obligatoire avec une hausse. Dès la première mensualité, en février 2027. Souvent possible après un ou deux ans."
        );
    });

    it.each([undefined, 0, 300, 13.5])("gives the range without a number of the loan: %s", (installmentNumber) => {
        expect(read(installmentNumber, firstInstallment)).toBe("De 1 à 299, obligatoire avec une hausse. Souvent possible après un ou deux ans.");
    });
});

describe("describeIncreaseProblem", () => {
    it("says that an increase after the end of the loan does not count", () => {
        expect(describeIncreaseProblem("afterEnd")).toBe("Le prêt est déjà remboursé : cette hausse ne compte pas.");
    });

    it.each(["none", "counted", undefined] as const)("says nothing for %s", (status) => {
        expect(describeIncreaseProblem(status)).toBeUndefined();
    });
});

describe("describeOneOffPayment", () => {
    const describe_ = (input: OneOffPaymentInput, hasError = false, isOpen = false) => {
        const simulation = simulateEarlyRepayment({ principal: 176064, interestRate: 3.8, totalMonths: 300, insurance: noInsurance, oneOffPayments: [input] });
        const { summary, problem } = describeOneOffPayment({ input, outcome: hasError ? undefined : simulation.oneOffPayments[0], hasError, isOpen });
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

    it("does not repeat the warning of 10 % in an open payment, which shows it in its block", () => {
        expect(describe_(shorten(10000, 60), false, true)).toEqual(["10 000 €, mensualité n° 60, finir plus tôt"]);
    });

    it("keeps the other problems in the header of an open payment", () => {
        expect(describe_(shorten(200000, 120), false, true)[1]).toBe("Ce versement solde le prêt : 124 708 € suffisent");
        const input = shorten(5000, 200);
        expect(asRead(describeOneOffPayment({ input, outcome: { status: "afterEnd" }, hasError: false, isOpen: true }).problem ?? "")).toBe(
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
        expect(describeInstallmentNumber(undefined, 300, firstInstallment)).toBe("De 1 à 299.");
    });

    it("adds the month of the installment that the payment follows", () => {
        expect(describeInstallmentNumber(60, 300, firstInstallment)).toBe("Après 5 ans, en janvier 2032.");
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
