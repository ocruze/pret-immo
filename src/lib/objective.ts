// What the user wants to calculate: the largest loan (capacity), the debt ratio of a given capital (amount), or how to finance a purchase.
export type Objective = "capacity" | "amount" | "purchase";

const PARAMETER = "objectif";
// The value of each objective in the address. The capacity is the default: its address has no query.
const VALUES: Record<Objective, string | null> = { capacity: null, amount: "montant", purchase: "achat" };

// The objective of an address. Any other value, or none, opens the capacity.
export const parseObjective = (search: string): Objective => {
    const value = new URLSearchParams(search).get(PARAMETER);
    return (Object.keys(VALUES) as Objective[]).find((objective) => VALUES[objective] !== null && VALUES[objective] === value) ?? "capacity";
};

// The query of the address for an objective.
export const objectiveSearch = (objective: Objective): string => {
    const value = VALUES[objective];
    return value === null ? "" : `?${PARAMETER}=${value}`;
};
