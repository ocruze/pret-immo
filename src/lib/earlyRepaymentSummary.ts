import {
    REFUSABLE_SHARE,
    type InstallmentIncreaseStatus,
    type OneOffPaymentEffect,
    type OneOffPaymentInput,
    type OneOffPaymentOutcome,
    type simulateEarlyRepayment,
} from "./earlyRepayment";
import { formatInstallmentDate, type FirstInstallment } from "./installmentDate";
import { hasInsurance, type Insurance } from "./loan";
import type { Loan } from "./loanDetail";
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

// The loan in one sentence, at the top of the screen. The capital is floored like the capacity.
// The premium is the one of the first month: an insurance on the remaining capital falls afterwards.
export const buildLoanReminder = ({ principal, interestRate, durationYears, insurance, simulation }: Loan): ReminderPart[] => {
    const isPremiumFalling = insurance.mode === "rate" && insurance.basis === "remaining";
    const premium = hasInsurance(insurance)
        ? `plus ${formatCurrency(simulation.insurancePerMonth[0] ?? 0)} d’assurance${isPremiumFalling ? " le premier mois" : ""}`
        : "sans assurance";
    return [
        { text: "Votre prêt : " },
        { text: formatFlooredCurrency(principal), isStrong: true },
        { text: ` à ${formatRate(interestRate)} sur ${formatYears(durationYears)}, ` },
        { text: formatCurrency(simulation.installment), isStrong: true },
        { text: ` par mois, ${premium}.` },
    ];
};

type Simulation = ReturnType<typeof simulateEarlyRepayment>;

export type EarlyRepaymentSummary = {
    // The card: what changes, then why.
    card: { label: string; amount: string; note: string; detail?: string };
    savingRows: SummaryRow[];
    // The result in one short sentence, for screen readers.
    status: string;
};

const describeCard = (simulation: Simulation, firstInstallment: FirstInstallment | undefined): EarlyRepaymentSummary["card"] => {
    const { original, simulated, monthsGained, hasReducedInstallment, installmentIncrease } = simulation;
    const installment = formatCurrency(simulated.installment);

    if (monthsGained === 0 && hasReducedInstallment) {
        return {
            label: "Nouvelle mensualité de crédit",
            amount: installment,
            note: `au lieu de ${formatCurrency(original.installment)}, à partir de la ${simulated.installmentStart}e mensualité`,
        };
    }
    // The amount is not the installment: the card gives the new one too, after an increase or a lower installment.
    const newInstallment =
        hasReducedInstallment || installmentIncrease === "counted"
            ? { detail: `Mensualité de crédit : ${installment} à partir de la ${simulated.installmentStart === 1 ? "1re" : `${simulated.installmentStart}e`}` }
            : {};
    if (monthsGained > 0) {
        return {
            label: "Votre prêt finit",
            amount: `${formatDuration(monthsGained)} plus tôt`,
            note:
                firstInstallment === undefined
                    ? `après ${formatDuration(simulated.durationMonths)} au lieu de ${formatDuration(original.durationMonths)}`
                    : `en ${formatInstallmentDate(firstInstallment, simulated.durationMonths)} au lieu de ${formatInstallmentDate(firstInstallment, original.durationMonths)}`,
            ...newInstallment,
        };
    }
    return { label: "Votre prêt finit", amount: "À la même date", note: "Votre dernière mensualité est plus petite", ...newInstallment };
};

type CountedPayment = Extract<Simulation["oneOffPayments"][number], { status: "counted" }>;

export const listCountedPayments = ({ oneOffPayments }: Simulation): CountedPayment[] => oneOffPayments.filter((payment) => payment.status === "counted");

// Whose fees the total is: the legal maximum, or what the user entered.
export const describeFeeSource = (payments: CountedPayment[]): string => {
    if (payments.every((payment) => payment.isAtLegalMaximum)) return "maximum légal";
    return payments.length === 1 ? "votre saisie" : "total de vos versements en une fois";
};

const buildSavingRows = (simulation: Simulation, insurance: Insurance): SummaryRow[] => {
    const { monthsGained, interestSaved, insuranceSaved, earlyRepaymentFees, netSaving } = simulation;
    const counted = listCountedPayments(simulation);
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
        // An increase has no fee: without a one-off payment, there is no line.
        ...(counted.length > 0 ? [{ label: "Indemnités de remboursement anticipé", value: fees, note: describeFeeSource(counted) }] : []),
        { label: isCost ? "Coût en plus" : "Économie finale", value: formatWholeCurrency(Math.abs(netSaving)), emphasized: true },
    ];
};

const describeStatus = (simulation: Simulation, card: EarlyRepaymentSummary["card"], savingRows: SummaryRow[]): string => {
    const { label, amount } = card;
    const isNewInstallment = simulation.monthsGained === 0 && simulation.hasReducedInstallment;
    // “Votre prêt finit” and its amount make one sentence.
    const change = isNewInstallment ? `${label} : ${amount}` : `${label} ${amount.charAt(0).toLowerCase()}${amount.slice(1)}`;
    const saving = savingRows[savingRows.length - 1];
    return `${change}, ${saving.label.toLowerCase()} : ${saving.value}.`;
};

// Whether a payment or the increase counts: without one, the simulation is the loan as it is.
export const hasEarlyRepayment = (simulation: Simulation): boolean =>
    listCountedPayments(simulation).length > 0 || simulation.installmentIncrease === "counted";

// Null without an early repayment that counts: the panel then invites to enter one.
// Without the month and the year of the first installment, the texts give durations instead of dates.
export const buildEarlyRepaymentSummary = (params: {
    simulation: Simulation;
    insurance: Insurance;
    firstInstallment?: FirstInstallment;
}): EarlyRepaymentSummary | null => {
    const { simulation, insurance, firstInstallment } = params;
    if (!hasEarlyRepayment(simulation)) return null;

    const card = describeCard(simulation, firstInstallment);
    const savingRows = buildSavingRows(simulation, insurance);
    return { card, savingRows, status: describeStatus(simulation, card, savingRows) };
};

// What the screen shows, in short sentences for screen readers: the result, then the entries that need attention.
// The loss of the result is said too: an emptied message is never read. The end of the loan follows the month and the year of the first installment.
export const describeEarlyRepaymentStatus = (params: {
    result: EarlyRepaymentSummary | null;
    simulation: Simulation;
    yearError: string | undefined;
    firstInstallment?: FirstInstallment;
}): string => {
    const { result, simulation, yearError, firstInstallment } = params;
    const loanEnd = firstInstallment === undefined ? "" : ` Fin du prêt : ${formatInstallmentDate(firstInstallment, simulation.original.durationMonths)}.`;
    return [
        result?.status ?? `Aucun remboursement anticipé compté.${loanEnd}`,
        ...(simulation.installmentIncrease === "afterEnd" ? ["Hausse de la mensualité : ne compte pas."] : []),
        ...simulation.oneOffPayments.flatMap((payment, index) => {
            if (payment.status === "afterEnd") return [`Versement ${index + 1} : ne compte pas.`];
            if (payment.status !== "counted") return [];
            if (payment.isPayingOff) return [`Versement ${index + 1} : solde le prêt.`];
            return payment.isAtMostTenPercent ? [`Versement ${index + 1} : votre contrat peut le refuser.`] : [];
        }),
        ...(yearError === undefined ? [] : [`${yearError}.`]),
    ].join(" ");
};

// The choice after a payment, in the header of the payment.
const EFFECTS: Record<OneOffPaymentEffect, string> = { shorten: "finir plus tôt", reduceInstallment: "payer moins chaque mois" };

// An open payment already shows the warning of 10 % in its block: its header does not repeat it.
const describeProblem = (outcome: OneOffPaymentOutcome, isOpen: boolean): string | undefined => {
    if (outcome.status === "afterEnd") return "Le prêt est déjà remboursé : ce versement ne compte pas";
    if (outcome.status !== "counted") return undefined;
    // The upper euro, so that the amount shown repays the loan.
    if (outcome.isPayingOff) return `Ce versement solde le prêt : ${formatCeiledCurrency(outcome.capitalBefore)} suffisent`;
    return outcome.isAtMostTenPercent && !isOpen ? "10 % du capital ou moins : à vérifier" : undefined;
};

// The two lines of the header of a payment. Without a result, during an error, no payment has an outcome.
export const describeOneOffPayment = (params: {
    input: OneOffPaymentInput;
    outcome: OneOffPaymentOutcome | undefined;
    // A field of this payment is in error.
    hasError: boolean;
    isOpen: boolean;
}): { summary: string; problem?: string } => {
    const { input, outcome, hasError, isOpen } = params;
    const { amount = 0, installmentNumber, effect } = input;

    if (hasError) return { summary: amount > 0 ? `${formatExactCurrency(amount)}, à corriger` : "à corriger" };
    if (amount === 0 || installmentNumber === undefined) return { summary: "À compléter" };

    const problem = outcome === undefined ? undefined : describeProblem(outcome, isOpen);
    return {
        summary: `${formatExactCurrency(amount)}, mensualité n° ${installmentNumber}, ${EFFECTS[effect]}`,
        ...(problem === undefined ? {} : { problem }),
    };
};

export const describeRefusableAmount = (principal: number): string =>
    `Votre contrat peut refuser ce versement : il ne dépasse pas ${formatFlooredCurrency(principal * REFUSABLE_SHARE)}, soit ${formatRate(REFUSABLE_SHARE * 100)} du capital emprunté.`;

// The end of a sentence that names the month of an installment, when the dates are known.
const describeMonth = (firstInstallment: FirstInstallment | undefined, installmentNumber: number): string =>
    firstInstallment === undefined ? "" : `, en ${formatInstallmentDate(firstInstallment, installmentNumber)}`;

// Under the number: the time from the start of the loan to the payment, which comes right after this installment.
export const describeInstallmentNumber = (installmentNumber: number | undefined, totalMonths: number, firstInstallment?: FirstInstallment): string =>
    installmentNumber === undefined
        ? `De 1 à ${totalMonths - 1}.`
        : `Après ${formatDuration(installmentNumber)}${describeMonth(firstInstallment, installmentNumber)}.`;

// Under the number of the increase: its range, always, then the installments already paid when it starts, and its month.
// Without an amount, the number is not checked: a wrong one has no delay.
export const describeIncreaseStart = (installmentNumber: number | undefined, totalMonths: number, firstInstallment?: FirstInstallment): string => {
    const range = `De 1 à ${totalMonths - 1}, obligatoire avec une hausse.`;
    const advice = "Souvent possible après un ou deux ans.";
    if (installmentNumber === undefined || !Number.isInteger(installmentNumber) || installmentNumber < 1 || installmentNumber >= totalMonths) {
        return `${range} ${advice}`;
    }
    const delay = installmentNumber === 1 ? "Dès la première mensualité" : `Après ${formatDuration(installmentNumber - 1)}`;
    return `${range} ${delay}${describeMonth(firstInstallment, installmentNumber)}. ${advice}`;
};

// Under the number of the increase. Without a result, during an error, there is no status.
export const describeIncreaseProblem = (status: InstallmentIncreaseStatus | undefined): string | undefined =>
    status === "afterEnd" ? "Le prêt est déjà remboursé : cette hausse ne compte pas." : undefined;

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
