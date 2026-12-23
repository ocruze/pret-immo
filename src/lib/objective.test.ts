import { describe, expect, it } from "vitest";

import { isViewChange, objectiveSearch, parseObjective, parseScreen } from "./objective";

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

describe("the view of the costs", () => {
    it("opens for ?ecran=detail, for the capacity and the amount, and gives the same query back", () => {
        expect(parseScreen("?ecran=detail")).toBe("costs");
        expect(parseScreen("?objectif=montant&ecran=detail")).toBe("costs");
        expect(objectiveSearch("capacity", "costs")).toBe("?ecran=detail");
        expect(objectiveSearch("amount", "costs")).toBe("?objectif=montant&ecran=detail");
    });

    it("opens for the purchase too, and gives the same query back", () => {
        expect(parseScreen("?objectif=achat&ecran=detail")).toBe("costs");
        expect(objectiveSearch("purchase", "costs")).toBe("?objectif=achat&ecran=detail");
    });
});

describe("screen of the loan", () => {
    it("is the default: without ecran, or with an unknown value", () => {
        expect(parseScreen("")).toBe("loan");
        expect(parseScreen("?objectif=montant")).toBe("loan");
        expect(parseScreen("?ecran=autre")).toBe("loan");
    });
});

describe("objectiveSearch of the early repayment", () => {
    it("adds ?ecran=remboursements to the query of the objective", () => {
        expect(objectiveSearch("capacity", "earlyRepayment")).toBe("?ecran=remboursements");
        expect(objectiveSearch("amount", "earlyRepayment")).toBe("?objectif=montant&ecran=remboursements");
        expect(objectiveSearch("amount", "loan")).toBe("?objectif=montant");
    });

    it("does the same for the purchase, and parseScreen reads it back", () => {
        expect(objectiveSearch("purchase", "earlyRepayment")).toBe("?objectif=achat&ecran=remboursements");
        expect(parseScreen("?objectif=achat&ecran=remboursements")).toBe("earlyRepayment");
    });
});

describe("isViewChange", () => {
    it("is a move between the two views of the loan of one objective", () => {
        expect(isViewChange({ objective: "amount", screen: "costs" }, { objective: "amount", screen: "earlyRepayment" })).toBe(true);
        expect(isViewChange({ objective: "capacity", screen: "earlyRepayment" }, { objective: "capacity", screen: "costs" })).toBe(true);
    });

    it("is not a move to or from the screen of the loan, or to another objective", () => {
        expect(isViewChange({ objective: "capacity", screen: "loan" }, { objective: "capacity", screen: "costs" })).toBe(false);
        expect(isViewChange({ objective: "capacity", screen: "earlyRepayment" }, { objective: "capacity", screen: "loan" })).toBe(false);
        expect(isViewChange({ objective: "capacity", screen: "costs" }, { objective: "amount", screen: "costs" })).toBe(false);
    });
});
