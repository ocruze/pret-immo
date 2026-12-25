import { describe, expect, it } from "vitest";

import { objectiveSearch, parseObjective, parseScreen } from "./objective";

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

describe("parseScreen", () => {
    it("opens the simulation for ?ecran=remboursements, for the capacity and the amount", () => {
        expect(parseScreen("?ecran=remboursements")).toBe("simulation");
        expect(parseScreen("?objectif=montant&ecran=remboursements")).toBe("simulation");
    });
});

describe("the detail without simulation", () => {
    it("opens for ?ecran=detail, for the capacity and the amount, and gives the same query back", () => {
        expect(parseScreen("?ecran=detail")).toBe("detail");
        expect(parseScreen("?objectif=montant&ecran=detail")).toBe("detail");
        expect(objectiveSearch("capacity", "detail")).toBe("?ecran=detail");
        expect(objectiveSearch("amount", "detail")).toBe("?objectif=montant&ecran=detail");
    });

    it("opens for the purchase too, and gives the same query back", () => {
        expect(parseScreen("?objectif=achat&ecran=detail")).toBe("detail");
        expect(objectiveSearch("purchase", "detail")).toBe("?objectif=achat&ecran=detail");
    });
});

describe("screen of the loan", () => {
    it("is the default: without ecran, or with an unknown value", () => {
        expect(parseScreen("")).toBe("loan");
        expect(parseScreen("?objectif=montant")).toBe("loan");
        expect(parseScreen("?ecran=autre")).toBe("loan");
    });
});

describe("objectiveSearch of the simulation", () => {
    it("adds ?ecran=remboursements to the query of the objective", () => {
        expect(objectiveSearch("capacity", "simulation")).toBe("?ecran=remboursements");
        expect(objectiveSearch("amount", "simulation")).toBe("?objectif=montant&ecran=remboursements");
        expect(objectiveSearch("amount", "loan")).toBe("?objectif=montant");
    });

    it("does the same for the purchase, and parseScreen reads it back", () => {
        expect(objectiveSearch("purchase", "simulation")).toBe("?objectif=achat&ecran=remboursements");
        expect(parseScreen("?objectif=achat&ecran=remboursements")).toBe("simulation");
    });
});
