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
    it("opens the early repayment for ?ecran=remboursements, for the capacity and the amount", () => {
        expect(parseScreen("?ecran=remboursements")).toBe("earlyRepayment");
        expect(parseScreen("?objectif=montant&ecran=remboursements")).toBe("earlyRepayment");
    });
});

describe("screen of the loan", () => {
    it("is the default: without ecran, or with an unknown value", () => {
        expect(parseScreen("")).toBe("loan");
        expect(parseScreen("?objectif=montant")).toBe("loan");
        expect(parseScreen("?ecran=autre")).toBe("loan");
    });

    it("is the only one of the purchase", () => {
        expect(parseScreen("?objectif=achat&ecran=remboursements")).toBe("loan");
        expect(objectiveSearch("purchase", "earlyRepayment")).toBe("?objectif=achat");
    });
});

describe("objectiveSearch of the early repayment", () => {
    it("adds ?ecran=remboursements to the query of the objective", () => {
        expect(objectiveSearch("capacity", "earlyRepayment")).toBe("?ecran=remboursements");
        expect(objectiveSearch("amount", "earlyRepayment")).toBe("?objectif=montant&ecran=remboursements");
        expect(objectiveSearch("amount", "loan")).toBe("?objectif=montant");
    });
});
