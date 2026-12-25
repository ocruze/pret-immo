import type { OneOffPaymentEffect } from "./earlyRepayment";
import {
    calculateMonthlyBudget,
    MAX_LOAN_DURATION_YEARS,
    MIN_LOAN_DURATION_YEARS,
    type GuaranteeType,
    type InputMode,
    type InsuranceBasis,
    type InsuranceMode,
} from "./loan";
import { INITIAL_PURCHASE_SELECTION, PURCHASE_COLUMNS, type PurchaseSelection } from "./purchaseCard";
import { PURCHASE_RATES } from "./purchaseRates";

export type GuaranteePayment = "upfront" | "financed";

export type LoanFormValues = {
    principal: number | string;
    inputMode: InputMode;
    monthlyIncome: number | string;
    currentLoanInstallments: number | string;
    monthlyBudget: number | string;
    applicationFee: number | string;
    insuranceMode: InsuranceMode;
    insuranceMonthly: number | string;
    insuranceRateAnnual: number | string;
    insuranceBasis: InsuranceBasis;
    guaranteeType: GuaranteeType;
    guaranteeFee: number | string;
    guaranteePayment: GuaranteePayment;
    interestRate: number | string;
    durationYears: number;
    // The purchase. It keeps its own rates, one per duration of the card.
    price: number | string;
    purchaseFees: number | string;
    availableContribution: number | string;
    rate15: number | string;
    rate20: number | string;
    rate25: number | string;
    otherContribution: number | string;
    otherDuration: number | string;
    otherRate: number | string;
};

// A one-off payment of the form.
export type OneOffPaymentValues = {
    // Identifies the payment: it does not change when another one is removed.
    id: number;
    amount: number | string;
    installmentNumber: number | string;
    effect: OneOffPaymentEffect;
    // Null: the user did not change the field, which then follows the legal maximum.
    earlyRepaymentFee: number | string | null;
};

export type EarlyRepaymentValues = {
    // The start of the loan. An empty month is "".
    firstMonth: string;
    firstYear: number | string;
    increaseAmount: number | string;
    // Null: the user did not change the field, which then follows the duration of the loan.
    increaseStart: number | string | null;
    oneOffPayments: OneOffPaymentValues[];
};

// Everything that the user enters and that changes a calculation or a date.
export type Inputs = { form: LoanFormValues; purchaseSelection: PurchaseSelection; earlyRepayment: EarlyRepaymentValues };

// The version of the saved format: it changes with the inputs, so that older ones are ignored.
const FORMAT_VERSION = 1;

const DEFAULT_MONTHLY_INCOME = 2600;

// The values of a first visit. The loan starts in the month of this day.
export const getInitialInputs = (today: Date): Inputs => ({
    form: {
        principal: 200000,
        inputMode: "income",
        monthlyIncome: DEFAULT_MONTHLY_INCOME,
        currentLoanInstallments: 0,
        monthlyBudget: calculateMonthlyBudget(DEFAULT_MONTHLY_INCOME, 0),
        applicationFee: 0,
        insuranceMode: "flat",
        insuranceMonthly: 0,
        insuranceRateAnnual: 0.3,
        insuranceBasis: "initial",
        guaranteeType: "none",
        guaranteeFee: 0,
        guaranteePayment: "upfront",
        interestRate: 3.8,
        durationYears: 25,
        price: 200000,
        purchaseFees: 16000,
        availableContribution: 60000,
        rate15: PURCHASE_RATES.rates[15],
        rate20: PURCHASE_RATES.rates[20],
        rate25: PURCHASE_RATES.rates[25],
        otherContribution: "",
        otherDuration: "",
        otherRate: "",
    },
    purchaseSelection: INITIAL_PURCHASE_SELECTION,
    earlyRepayment: {
        firstMonth: String(today.getMonth() + 1),
        firstYear: today.getFullYear(),
        increaseAmount: "",
        increaseStart: null,
        oneOffPayments: [],
    },
});

type Check<T> = (value: unknown) => value is T;

// One check for each field: TypeScript reports a field that the table forgets.
type Shape<T> = { [Key in keyof T]: Check<T[Key]> };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const matches =
    <T>(shape: Shape<T>): Check<T> =>
    (value): value is T => {
        if (!isRecord(value)) return false;
        for (const key in shape) if (!shape[key](value[key])) return false;
        return true;
    };

const isOneOf =
    <T>(choices: readonly T[]): Check<T> =>
    (value): value is T =>
        choices.some((choice) => choice === value);

const orNull =
    <T>(check: Check<T>): Check<T | null> =>
    (value): value is T | null =>
        value === null || check(value);

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

// A numeric field keeps any text: an empty or wrong entry comes back with its error.
const isNumberOrText = (value: unknown): value is number | string => typeof value === "string" || isFiniteNumber(value);

const isDuration = (value: unknown): value is number =>
    typeof value === "number" && Number.isInteger(value) && value >= MIN_LOAN_DURATION_YEARS && value <= MAX_LOAN_DURATION_YEARS;

const isIdentifier = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value > 0;

const isOneOffPayment = matches<OneOffPaymentValues>({
    id: isIdentifier,
    amount: isNumberOrText,
    installmentNumber: isNumberOrText,
    effect: isOneOf<OneOffPaymentEffect>(["shorten", "reduceInstallment"]),
    earlyRepaymentFee: orNull(isNumberOrText),
});

const areOneOffPayments = (value: unknown): value is OneOffPaymentValues[] =>
    Array.isArray(value) && value.every(isOneOffPayment) && new Set(value.map(({ id }) => id)).size === value.length;

const isInputs = matches<Inputs>({
    form: matches<LoanFormValues>({
        principal: isNumberOrText,
        inputMode: isOneOf<InputMode>(["income", "installment"]),
        monthlyIncome: isNumberOrText,
        currentLoanInstallments: isNumberOrText,
        monthlyBudget: isNumberOrText,
        applicationFee: isNumberOrText,
        insuranceMode: isOneOf<InsuranceMode>(["flat", "rate"]),
        insuranceMonthly: isNumberOrText,
        insuranceRateAnnual: isNumberOrText,
        insuranceBasis: isOneOf<InsuranceBasis>(["initial", "remaining"]),
        guaranteeType: isOneOf<GuaranteeType>(["none", "caution", "mortgage"]),
        guaranteeFee: isNumberOrText,
        guaranteePayment: isOneOf<GuaranteePayment>(["upfront", "financed"]),
        interestRate: isNumberOrText,
        durationYears: isDuration,
        price: isNumberOrText,
        purchaseFees: isNumberOrText,
        availableContribution: isNumberOrText,
        rate15: isNumberOrText,
        rate20: isNumberOrText,
        rate25: isNumberOrText,
        otherContribution: isNumberOrText,
        otherDuration: isNumberOrText,
        otherRate: isNumberOrText,
    }),
    purchaseSelection: matches<PurchaseSelection>({
        row: (value): value is PurchaseSelection["row"] => value === "first" || value === "other" || isFiniteNumber(value),
        column: isOneOf(PURCHASE_COLUMNS),
    }),
    earlyRepayment: matches<EarlyRepaymentValues>({
        firstMonth: isOneOf(["", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]),
        firstYear: isNumberOrText,
        increaseAmount: isNumberOrText,
        increaseStart: orNull(isNumberOrText),
        oneOffPayments: areOneOffPayments,
    }),
});

export const serializeInputs = (inputs: Inputs): string => JSON.stringify({ version: FORMAT_VERSION, inputs });

// Null for a text that the page cannot use as a whole: unreadable, incomplete, of another version, or with a wrong value.
export const parseInputs = (text: string): Inputs | null => {
    try {
        const data: unknown = JSON.parse(text);
        return isRecord(data) && data.version === FORMAT_VERSION && isInputs(data.inputs) ? data.inputs : null;
    } catch {
        return null;
    }
};

// A number and its text are the same value: a field can give back one for the other, without an entry of the user.
const isSameValue = (first: unknown, second: unknown): boolean => {
    if (typeof first === "number" && typeof second === "string") return String(first) === second;
    if (typeof first === "string" && typeof second === "number") return first === String(second);
    if (typeof first !== "object" || first === null || typeof second !== "object" || second === null) return first === second;
    const keys = Object.keys(first);
    return (
        keys.length === Object.keys(second).length &&
        keys.every((key) => isSameValue((first as Record<string, unknown>)[key], (second as Record<string, unknown>)[key]))
    );
};

export const haveSameValues = (first: Inputs, second: Inputs): boolean => isSameValue(first, second);
