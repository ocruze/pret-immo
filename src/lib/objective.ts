// What the user wants to calculate: the largest loan (capacity), the debt ratio of a given capital (amount), or how to finance a purchase.
export type Objective = "capacity" | "amount" | "purchase";

// The screen of an objective: its loan, or the early repayment of that loan. The purchase has no loan, so only the first one.
export type Screen = "loan" | "earlyRepayment";

const PARAMETER = "objectif";
const SCREEN_PARAMETER = "ecran";
const EARLY_REPAYMENT = "remboursements";
// The value of each objective in the address. The capacity is the default: its address has no query.
const VALUES: Record<Objective, string | null> = { capacity: null, amount: "montant", purchase: "achat" };

// The objective of an address. Any other value, or none, opens the capacity.
export const parseObjective = (search: string): Objective => {
    const value = new URLSearchParams(search).get(PARAMETER);
    return (Object.keys(VALUES) as Objective[]).find((objective) => VALUES[objective] === value) ?? "capacity";
};

export const parseScreen = (search: string): Screen =>
    parseObjective(search) !== "purchase" && new URLSearchParams(search).get(SCREEN_PARAMETER) === EARLY_REPAYMENT ? "earlyRepayment" : "loan";

export const hasScreenParameter = (search: string): boolean => new URLSearchParams(search).has(SCREEN_PARAMETER);

// The query of the address for an objective and its screen.
export const objectiveSearch = (objective: Objective, screen: Screen = "loan"): string => {
    const query = new URLSearchParams();
    const value = VALUES[objective];
    if (value !== null) query.set(PARAMETER, value);
    if (screen === "earlyRepayment" && objective !== "purchase") query.set(SCREEN_PARAMETER, EARLY_REPAYMENT);
    return query.size === 0 ? "" : `?${query}`;
};
