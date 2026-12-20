import { describe, expect, it } from "vitest";

import { summarizeGuarantee, summarizeInsurance } from "./formSummary";

const NBSP = "\u00A0";
const NNBSP = "\u202F";

describe("summarizeInsurance", () => {
    it("shows a premium of 0 € or a rate of 0 % as not entered", () => {
        expect(summarizeInsurance({ mode: "flat", monthlyPremium: 0 })).toBe("non saisie");
        expect(summarizeInsurance({ mode: "rate", annualRate: 0, basis: "initial" })).toBe("non saisie");
    });

    it("shows a rate per year", () => {
        expect(summarizeInsurance({ mode: "rate", annualRate: 0.3, basis: "remaining" })).toBe(`0,3${NBSP}% par an`);
    });

    it("shows a premium per month, with cents", () => {
        expect(summarizeInsurance({ mode: "flat", monthlyPremium: 40 })).toBe(`40,00${NBSP}\u20AC par mois`);
    });
});

describe("summarizeGuarantee", () => {
    it("shows no guarantee, whatever the hidden fee", () => {
        expect(summarizeGuarantee("none", 2000)).toBe("aucune");
    });

    it("shows only the type without fee", () => {
        expect(summarizeGuarantee("caution", 0)).toBe("caution");
    });

    it("shows the type and the fee, with cents only when it has some", () => {
        expect(summarizeGuarantee("caution", 2000)).toBe(`caution, 2${NNBSP}000${NBSP}\u20AC`);
        expect(summarizeGuarantee("mortgage", 1500.5)).toBe(`hypothèque, 1${NNBSP}500,50${NBSP}\u20AC`);
    });
});
