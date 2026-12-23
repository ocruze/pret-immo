// What the user wants to calculate: the largest loan (capacity), the debt ratio of a given capital (amount), or how to finance a purchase.
export type Objective = "capacity" | "amount" | "purchase";

// The screen of an objective: its loan, or a view of that loan in detail: its costs, or its early repayment.
// The purchase has no loan, so only the first one.
export type Screen = "loan" | "costs" | "earlyRepayment";

// A view of the loan in detail.
export type LoanView = Exclude<Screen, "loan">;

const PARAMETER = "objectif";
const SCREEN_PARAMETER = "ecran";
// The value of each screen in the address. The loan is the default: its address has no screen.
const SCREEN_VALUES: Record<Screen, string | null> = { loan: null, costs: "detail", earlyRepayment: "remboursements" };
// The value of each objective in the address. The capacity is the default: its address has no query.
const VALUES: Record<Objective, string | null> = { capacity: null, amount: "montant", purchase: "achat" };

// The objective of an address. Any other value, or none, opens the capacity.
export const parseObjective = (search: string): Objective => {
    const value = new URLSearchParams(search).get(PARAMETER);
    return (Object.keys(VALUES) as Objective[]).find((objective) => VALUES[objective] === value) ?? "capacity";
};

export const parseScreen = (search: string): Screen => {
    if (parseObjective(search) === "purchase") return "loan";
    const value = new URLSearchParams(search).get(SCREEN_PARAMETER);
    return (Object.keys(SCREEN_VALUES) as Screen[]).find((screen) => SCREEN_VALUES[screen] === value) ?? "loan";
};

export const hasScreenParameter = (search: string): boolean => new URLSearchParams(search).has(SCREEN_PARAMETER);

// The query of the address for an objective and its screen.
export const objectiveSearch = (objective: Objective, screen: Screen = "loan"): string => {
    const query = new URLSearchParams();
    const value = VALUES[objective];
    if (value !== null) query.set(PARAMETER, value);
    const screenValue = SCREEN_VALUES[screen];
    if (screenValue !== null && objective !== "purchase") query.set(SCREEN_PARAMETER, screenValue);
    return query.size === 0 ? "" : `?${query}`;
};

type Address = { objective: Objective; screen: Screen };

// A move between the two views of the loan in detail: the screen stays, and only its content changes.
export const isViewChange = (from: Address, to: Address): boolean => from.objective === to.objective && from.screen !== "loan" && to.screen !== "loan";
