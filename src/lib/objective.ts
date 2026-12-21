// What the user wants to calculate: the largest loan (capacity), or the debt ratio of a given capital (amount).
export type Objective = "capacity" | "amount";

const PARAMETER = "objectif";
const AMOUNT_VALUE = "montant";

// The objective of an address. Any other value, or none, opens the capacity.
export const parseObjective = (search: string): Objective => (new URLSearchParams(search).get(PARAMETER) === AMOUNT_VALUE ? "amount" : "capacity");

// The query of the address for an objective. The capacity is the default: its address has no query.
export const objectiveSearch = (objective: Objective): string => (objective === "amount" ? `?${PARAMETER}=${AMOUNT_VALUE}` : "");
