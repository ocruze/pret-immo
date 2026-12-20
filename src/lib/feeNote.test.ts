import { describe, expect, it } from "vitest";

import { describeFees } from "./feeNote";

const base = { applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false, principal: 104363 };

describe("describeFees", () => {
    it("says nothing without fees", () => {
        expect(describeFees(base)).toBeNull();
        expect(describeFees({ ...base, isGuaranteeFinanced: true })).toBeNull();
    });

    it("says that the application fee is not in the amounts", () => {
        expect(describeFees({ ...base, applicationFee: 500 })).toBe("Sans les frais de dossier.");
    });

    it("says that a guarantee fee paid in cash is not in the amounts", () => {
        expect(describeFees({ ...base, guaranteeFee: 2000 })).toBe("Sans les frais de garantie, payés comptant.");
    });

    it("says that a guarantee fee paid with the loan is in the capital", () => {
        expect(describeFees({ ...base, guaranteeFee: 2000, isGuaranteeFinanced: true })).toBe(
            "Les frais de garantie, payés avec le prêt, sont dans le capital."
        );
    });

    it("says both when the application fee and a guarantee fee paid in cash are not in the amounts", () => {
        expect(describeFees({ ...base, applicationFee: 500, guaranteeFee: 2000 })).toBe("Sans les frais de dossier ni de garantie.");
    });

    it("gives the sentence of the mockup for an application fee and a guarantee fee paid with the loan", () => {
        expect(describeFees({ ...base, applicationFee: 500, guaranteeFee: 2000, isGuaranteeFinanced: true })).toBe(
            "Sans les frais de dossier. Les frais de garantie, payés avec le prêt, sont dans le capital."
        );
    });

    it("explains that the rates cannot be calculated when the fees reach the capacity, whatever the fees are", () => {
        const explanation = "Les frais atteignent ou dépassent la capacité d’emprunt : le TAEG et le taux effectif hors assurance ne sont pas calculables.";
        // 2 600 € of income, 900 € of loans, 25 years, a guarantee of 2 000 € paid with the loan: capacity of 1 934 €.
        expect(describeFees({ ...base, principal: 1934, guaranteeFee: 2000, isGuaranteeFinanced: true })).toBe(explanation);
        expect(describeFees({ ...base, principal: 1934, guaranteeFee: 2000 })).toBe(explanation);
        expect(describeFees({ ...base, principal: 1934, applicationFee: 1934 })).toBe(explanation);
        expect(describeFees({ ...base, principal: 1934, applicationFee: 1000, guaranteeFee: 934 })).toBe(explanation);
    });

    it("keeps the usual sentence when the fees stay under the capacity", () => {
        expect(describeFees({ ...base, principal: 1934, applicationFee: 1000 })).toBe("Sans les frais de dossier.");
    });
});
