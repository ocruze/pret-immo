import type { ErrorFieldName, ScreenFieldName } from "../../lib/errorFields";

// Stable ids: a link outside the form puts the focus on a field through its id.
export const FIELD_IDS = {
    principal: "principal",
    monthlyIncome: "monthly-income",
    currentLoanInstallments: "current-loan-installments",
    monthlyBudget: "monthly-budget",
    durationYears: "duration-years",
    interestRate: "interest-rate",
    insuranceMonthly: "insurance-monthly",
    insuranceRateAnnual: "insurance-rate-annual",
    guaranteeFee: "guarantee-fee",
    applicationFee: "application-fee",
    price: "price",
    purchaseFees: "purchase-fees",
    availableContribution: "available-contribution",
    rate15: "rate-15",
    rate20: "rate-20",
    rate25: "rate-25",
    otherContribution: "other-contribution",
    otherDuration: "other-duration",
    otherRate: "other-rate",
} as const;

// The selected cell of the purchase: the way back from the detail puts the focus on it.
export const SELECTED_CELL_ID = "selected-cell";

// The fields of the early repayment are not in the list: their name is also their id.
const isScreenField = (name: ErrorFieldName): name is ScreenFieldName => name in FIELD_IDS;

export const fieldId = (name: ErrorFieldName): string => (isScreenField(name) ? FIELD_IDS[name] : name);

// The line of a field in the box of the errors. A field without a message under it is described by this line.
export const errorLineId = (name: ErrorFieldName): string => `${fieldId(name)}-error-line`;

// The sections of “Pour affiner”. The parent keeps the open ones.
export const FORM_SECTIONS = { insurance: "insurance", guarantee: "guarantee", applicationFee: "application-fee" } as const;

// The section that holds a field. The fields that are not in this list are always visible.
const FIELD_SECTIONS: Partial<Record<ScreenFieldName, string>> = {
    insuranceMonthly: FORM_SECTIONS.insurance,
    insuranceRateAnnual: FORM_SECTIONS.insurance,
    guaranteeFee: FORM_SECTIONS.guarantee,
    applicationFee: FORM_SECTIONS.applicationFee,
};

// The fields of a one-off payment are in its section, whose name is theirs without its last part. The increase is always visible.
export const fieldSection = (name: ErrorFieldName): string | undefined => {
    if (isScreenField(name)) return FIELD_SECTIONS[name];
    return name.startsWith("one-off-payment-") ? name.slice(0, name.lastIndexOf("-")) : undefined;
};
