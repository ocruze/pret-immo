import { describe, expect, it } from "vitest";

import { areRatesStale, PURCHASE_RATES } from "./purchaseRates";

describe("PURCHASE_RATES", () => {
    it("gives the average rates of August 2026 of the Observatoire Crédit Logement/CSA", () => {
        expect(PURCHASE_RATES).toEqual({
            month: "2026-08",
            source: "Observatoire Crédit Logement/CSA",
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
