import type { OneOffPaymentEffect, OneOffPaymentInput, OneOffPaymentOutcome, simulateEarlyRepayment } from "./earlyRepayment";
import { hasInsurance, type Insurance } from "./loan";
import {
    formatCeiledCurrency,
    formatCurrency,
    formatDuration,
    formatExactCurrency,
    formatFlooredCurrency,
    formatRate,
    formatWholeCurrency,
    formatYears,
    removeResidue,
} from "./number";
import type { SummaryRow } from "./resultSummary";

// A piece of the reminder of the loan. A strong piece stands out on the screen.
export type ReminderPart = { text: string; isStrong?: boolean };

// The loan whose early repayment the screen simulates.
type Loan = { principal: number; interestRate: number; durationYears: number };

// Under the button that opens the screen.
export const describeEarlyRepaymentLoan = ({ principal, interestRate, durationYears }: Loan): string =>
    `Avec votre prêt de ${formatFlooredCurrency(principal)} sur ${formatYears(durationYears)} à ${formatRate(interestRate)}.`;

// The loan in one sentence, at the top of the screen. The capital is floored like the capacity.
// The premium is the one of the first month: an insurance on the remaining capital falls afterwards.
export const buildLoanReminder = (params: Loan & { installment: number; firstPremium: number; insurance: Insurance }): ReminderPart[] => {
    const { principal, interestRate, durationYears, installment, firstPremium, insurance } = params;
    const isPremiumFalling = insurance.mode === "rate" && insurance.basis === "remaining";
    const premium = hasInsurance(insurance)
        ? `plus ${formatCurrency(firstPremium)} d’assurance${isPremiumFalling ? " le premier mois" : ""}`
        : "sans assurance";
    return [
        { text: "Votre prêt : " },
        { text: formatFlooredCurrency(principal), isStrong: true },
        { text: ` à ${formatRate(interestRate)} sur ${formatYears(durationYears)}, ` },
        { text: formatCurrency(installment), isStrong: true },
        { text: ` par mois, ${premium}.` },
    ];
};

type Simulation = ReturnType<typeof simulateEarlyRepayment>;

export type EarlyRepaymentSummary = {
    // The card: what changes, then why.
    card: { label: string; amount: string; note: string; detail?: string };
    savingRows: SummaryRow[];
    comparisonRows: { label: string; without: string; with: string }[];
    // The result in one short sentence, for screen readers.
    status: string;
};

const describeCard = ({ original, simulated, monthsGained, hasReducedInstallment }: Simulation): EarlyRepaymentSummary["card"] => {
    const installment = formatCurrency(simulated.installment);

    if (monthsGained > 0) {
        return {
            label: "Votre prêt finit",
            amount: `${formatDuration(monthsGained)} plus tôt`,
            note: `après ${formatDuration(simulated.durationMonths)} au lieu de ${formatDuration(original.durationMonths)}`,
            ...(hasReducedInstallment ? { detail: `Mensualité de crédit : ${installment} à partir de la ${simulated.installmentStart}e` } : {}),
        };
    }
    if (hasReducedInstallment) {
        return {
            label: "Nouvelle mensualité de crédit",
            amount: installment,
            note: `au lieu de ${formatCurrency(original.installment)}, à partir de la ${simulated.installmentStart}e mensualité`,
        };
    }
    return { label: "Votre prêt finit", amount: "À la même date", note: "Votre dernière mensualité est plus petite" };
};

// Whose fees the total is: the legal maximum, or what the user entered.
const describeFees = (payments: Extract<Simulation["oneOffPayments"][number], { status: "counted" }>[]): string => {
    if (payments.every((payment) => payment.isAtLegalMaximum)) return "maximum légal";
    return payments.length === 1 ? "votre saisie" : "total de vos versements en une fois";
};

const buildSavingRows = (simulation: Simulation, insurance: Insurance): SummaryRow[] => {
    const { monthsGained, interestSaved, insuranceSaved, earlyRepaymentFees, netSaving, oneOffPayments } = simulation;
    const counted = oneOffPayments.filter((payment) => payment.status === "counted");
    const isCost = Math.round(netSaving) < 0;
    // An amount of zero has no minus sign.
    const fees = `${Math.round(earlyRepaymentFees) > 0 ? "−\u00A0" : ""}${formatWholeCurrency(earlyRepaymentFees)}`;

    return [
        { label: "Intérêts en moins", value: formatWholeCurrency(interestSaved) },
        ...(hasInsurance(insurance)
            ? [
                  {
                      label: "Assurance en moins",
                      value: formatWholeCurrency(insuranceSaved),
                      ...(monthsGained > 0 ? { note: "le prêt finit plus tôt" } : {}),
                  },
              ]
            : []),
        { label: "Indemnités de remboursement anticipé", value: fees, note: describeFees(counted) },
        { label: isCost ? "Coût en plus" : "Économie finale", value: formatWholeCurrency(Math.abs(netSaving)), emphasized: true },
    ];
};

const buildComparisonRows = (simulation: Simulation, insurance: Insurance): EarlyRepaymentSummary["comparisonRows"] => {
    const { original, simulated, hasReducedInstallment } = simulation;
    const row = (label: string, format: (value: number) => string, key: "durationMonths" | "installment" | "interest" | "insurance") => ({
        label,
        without: format(original[key]),
        with: format(simulated[key]),
    });

    return [
        row("Durée", formatDuration, "durationMonths"),
        row(hasReducedInstallment ? "Mensualité de crédit, à la fin" : "Mensualité de crédit", formatCurrency, "installment"),
        row("Intérêts", formatWholeCurrency, "interest"),
        ...(hasInsurance(insurance) ? [row("Assurance", formatWholeCurrency, "insurance")] : []),
    ];
};

const describeStatus = (simulation: Simulation, savingRows: SummaryRow[]): string => {
    const { label, amount } = describeCard(simulation);
    const isNewInstallment = simulation.monthsGained === 0 && simulation.hasReducedInstallment;
    // “Votre prêt finit” and its amount make one sentence.
    const change = isNewInstallment ? `${label} : ${amount}` : `${label} ${amount.charAt(0).toLowerCase()}${amount.slice(1)}`;
    const saving = savingRows[savingRows.length - 1];
    return `${change}, ${saving.label.toLowerCase()} : ${saving.value}.`;
};

// Null without an early repayment that counts: the panel then invites to enter one.
export const buildEarlyRepaymentSummary = ({ simulation, insurance }: { simulation: Simulation; insurance: Insurance }): EarlyRepaymentSummary | null => {
    if (!simulation.oneOffPayments.some((payment) => payment.status === "counted")) return null;

    const savingRows = buildSavingRows(simulation, insurance);
    return {
        card: describeCard(simulation),
        savingRows,
        comparisonRows: buildComparisonRows(simulation, insurance),
        status: describeStatus(simulation, savingRows),
    };
};

// The choice after a payment, in the header of the payment.
const EFFECTS: Record<OneOffPaymentEffect, string> = { shorten: "finir plus tôt", reduceInstallment: "payer moins chaque mois" };

const describeProblem = (outcome: OneOffPaymentOutcome): string | undefined => {
    if (outcome.status === "afterEnd") return "Le prêt est déjà remboursé : ce versement ne compte pas";
    if (outcome.status !== "counted") return undefined;
    // The upper euro, so that the amount shown repays the loan.
    if (outcome.isPayingOff) return `Ce versement solde le prêt : ${formatCeiledCurrency(outcome.capitalBefore)} suffisent`;
    return outcome.isAtMostTenPercent ? "10 % du capital ou moins : à vérifier" : undefined;
};

// The two lines of the header of a payment. Without a result, during an error, no payment has an outcome.
export const describeOneOffPayment = (params: {
    input: OneOffPaymentInput;
    outcome: OneOffPaymentOutcome | undefined;
    // A field of this payment is in error.
    hasError: boolean;
}): { summary: string; problem?: string } => {
    const { input, outcome, hasError } = params;
    const { amount = 0, installmentNumber, effect } = input;

    if (hasError) return { summary: amount > 0 ? `${formatExactCurrency(amount)}, à corriger` : "à corriger" };
    if (amount === 0 || installmentNumber === undefined) return { summary: "À compléter" };

    const problem = outcome === undefined ? undefined : describeProblem(outcome);
    return {
        summary: `${formatExactCurrency(amount)}, mensualité n° ${installmentNumber}, ${EFFECTS[effect]}`,
        ...(problem === undefined ? {} : { problem }),
    };
};

export const describeRefusableAmount = (principal: number): string =>
    `Votre contrat peut refuser ce versement : il ne dépasse pas ${formatFlooredCurrency(principal / 10)}, soit 10\u00A0% du capital emprunté.`;

// Under the number: the time from the start of the loan to the payment, which comes right after this installment.
export const describeInstallmentNumber = (installmentNumber: number | undefined, totalMonths: number): string =>
    installmentNumber === undefined ? `De 1 à ${totalMonths - 1}.` : `Après ${formatDuration(installmentNumber)}.`;

// The field of the fees: its value, its help, and the button that brings the legal maximum back.
export const describeEarlyRepaymentFee = (params: {
    // Null: the user did not change the field, which then follows the legal maximum.
    entered: number | string | null;
    outcome: OneOffPaymentOutcome | undefined;
    hasErrors: boolean;
}): { value: number | string; help: string; restore?: string } => {
    const { entered, outcome, hasErrors } = params;
    // A payment after the end of the loan has no fee. Without amount or number, there is no maximum yet.
    const maximumFee = outcome?.status === "counted" ? outcome.maximumFee : outcome?.status === "afterEnd" ? 0 : undefined;
    const roundedMaximum = maximumFee === undefined ? undefined : Math.round(removeResidue(maximumFee));

    if (entered !== null) {
        return {
            value: entered,
            help: "Votre saisie.",
            ...(maximumFee === undefined ? {} : { restore: `Remettre le maximum légal : ${formatWholeCurrency(maximumFee)}` }),
        };
    }
    if (roundedMaximum !== undefined) return { value: roundedMaximum, help: "Maximum légal. Votre contrat peut prévoir moins." };
    return { value: "", help: `Le maximum légal s’affiche quand ${hasErrors ? "la saisie est corrigée" : "le versement est saisi"}.` };
};
