import { describe, expect, it } from "vitest";

import { buildLoanReminder, describeEarlyRepaymentLoan } from "./earlyRepaymentSummary";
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
