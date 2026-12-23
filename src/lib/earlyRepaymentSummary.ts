import { hasInsurance, type Insurance } from "./loan";
import { formatCurrency, formatFlooredCurrency, formatRate, formatYears } from "./number";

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
