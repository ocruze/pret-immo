import { describe, expect, it } from "vitest";

import { objectiveSearch, parseObjective } from "./objective";

describe("parseObjective", () => {
    it("opens the exact amount for ?objectif=montant", () => {
        expect(parseObjective("?objectif=montant")).toBe("amount");
    });

    it("opens the purchase for ?objectif=achat", () => {
        expect(parseObjective("?objectif=achat")).toBe("purchase");
        expect(objectiveSearch("purchase")).toBe("?objectif=achat");
    });

    it("opens the capacity without a query", () => {
        expect(parseObjective("")).toBe("capacity");
    });

    it("opens the capacity for an unknown value", () => {
        expect(parseObjective("?objectif=vente")).toBe("capacity");
    });

    it("opens the capacity for an empty value, and for another parameter", () => {
        expect(parseObjective("?objectif=")).toBe("capacity");
        expect(parseObjective("?autre=montant")).toBe("capacity");
    });

    it("finds the objective among other parameters", () => {
        expect(parseObjective("?a=1&objectif=montant")).toBe("amount");
    });
});

describe("objectiveSearch", () => {
    it("gives ?objectif=montant for the exact amount, and nothing for the capacity", () => {
        expect(objectiveSearch("amount")).toBe("?objectif=montant");
        expect(objectiveSearch("capacity")).toBe("");
    });

    it("gives a query that parseObjective reads back", () => {
        expect(parseObjective(objectiveSearch("amount"))).toBe("amount");
        expect(parseObjective(objectiveSearch("capacity"))).toBe("capacity");
    });
});
