import { describe, expect, it } from "vitest";

import { areRatesStale, describeRatesMonth, PURCHASE_RATES } from "./purchaseRates";

describe("PURCHASE_RATES", () => {
    it("gives the average rates of November 2026 of the Observatoire Crédit Logement/CSA", () => {
        expect(PURCHASE_RATES).toEqual({
            month: "2026-11",
            source: "Observatoire Crédit Logement/CSA",
            sourceUrl: "https://lobservatoire.creditlogement.fr/wp-content/uploads/sites/2/2026/12/TDB_L_Observatoire_Credit_Logement_CSA_novembre2026.pdf",
            rates: { 15: 3.44, 20: 3.69, 25: 3.72 },
        });
    });
});

describe("areRatesStale", () => {
    it("warns from the seventh month after the month of the rates", () => {
        expect(areRatesStale("2026-08", new Date(2027, 1, 28))).toBe(false);
        expect(areRatesStale("2026-08", new Date(2027, 2, 1))).toBe(true);
    });

    it("keeps the current rates without warning until 31 May 2027", () => {
        expect(areRatesStale(PURCHASE_RATES.month, new Date(2027, 4, 31))).toBe(false);
        expect(areRatesStale(PURCHASE_RATES.month, new Date(2027, 5, 1))).toBe(true);
    });
});

describe("describeRatesMonth", () => {
    it("says the month in French, after “de” or “d’”", () => {
        expect(describeRatesMonth("2026-08")).toBe("d’août 2026");
        expect(describeRatesMonth("2027-03")).toBe("de mars 2027");
        expect(describeRatesMonth("2027-04")).toBe("d’avril 2027");
        expect(describeRatesMonth("2026-10")).toBe("d’octobre 2026");
        expect(describeRatesMonth("2026-11")).toBe("de novembre 2026");
    });
});
