import { describe, expect, it } from "vitest";

import { areRatesStale, describeRatesMonth, PURCHASE_RATES } from "./purchaseRates";

describe("PURCHASE_RATES", () => {
    it("gives the average rates of August 2026 of the Observatoire Crédit Logement/CSA", () => {
        expect(PURCHASE_RATES).toEqual({
            month: "2026-08",
            source: "Observatoire Crédit Logement/CSA",
            sourceUrl: "https://lobservatoire.creditlogement.fr/wp-content/uploads/sites/2/2026/09/TDB_L_Observatoire_Credit_Logement_CSA_aout2026.pdf",
            rates: { 15: 3.14, 20: 3.27, 25: 3.35 },
        });
    });
});

describe("areRatesStale", () => {
    it("warns from the seventh month after the month of the rates", () => {
        expect(areRatesStale("2026-08", new Date(2027, 1, 28))).toBe(false);
        expect(areRatesStale("2026-08", new Date(2027, 2, 1))).toBe(true);
    });
});

describe("describeRatesMonth", () => {
    it("says the month in French, after “de” or “d’”", () => {
        expect(describeRatesMonth("2026-08")).toBe("d’août 2026");
        expect(describeRatesMonth("2027-03")).toBe("de mars 2027");
        expect(describeRatesMonth("2027-04")).toBe("d’avril 2027");
        expect(describeRatesMonth("2026-10")).toBe("d’octobre 2026");
    });
});
