import type { PeriodRow } from "./loan";
import { formatFlooredCurrency, formatRate, formatWholeCurrency } from "./number";

export type YearlyChartKey = "capital" | "interest" | "insurance";

// A line of the legend. Each value is a piece of text that is never cut between two lines.
export type YearlyLegendRow = { key: YearlyChartKey; label: string; values: string[] };

// A column is a year. The height is the total of the year over the highest total. The share of a part is its amount over the total of the year.
export type YearlyColumn = {
    year: number;
    axisLabel: string | null;
    height: number;
    parts: { key: YearlyChartKey; share: number }[];
};

export type YearlyChart = { sentence: string; legend: YearlyLegendRow[]; columns: YearlyColumn[] };

const LABELS: Record<YearlyChartKey, string> = { capital: "Capital remboursé", interest: "Intérêts", insurance: "Assurance" };
const AXIS_STEP = 5;
// The early repayment tells the installments from the payments made in one go.
const INSTALLMENT_CAPITAL_LABEL = "Capital remboursé par les mensualités";

const describeCrossing = (years: PeriodRow[], isEarlyRepayment: boolean): string => {
    // At a rate of 0 %, every interest is exactly 0.
    if (years.every((year) => year.interest === 0)) return `Au taux de ${formatRate(0)}, vous ne payez pas d’intérêts.`;

    // Up to the highest rate the form accepts (100 %), the capital always passes the interest before the end of the loan.
    const crossing = years.findIndex((year) => year.capital > year.interest) + 1;
    const subject = isEarlyRepayment ? "vos mensualités remboursent" : "vous remboursez";
    if (crossing === 1) return `Dès la première année, ${subject} plus de capital que d’intérêts.`;
    return `À partir de la ${crossing}e année, ${subject} plus de capital que d’intérêts.`;
};

// The capital of a loan of 1 year is the capital of the loan: it is floored like the capacity of the card.
const describeAmounts = (years: PeriodRow[], key: YearlyChartKey): string[] => {
    const format = years.length === 1 && key === "capital" ? formatFlooredCurrency : formatWholeCurrency;
    const first = format(years[0][key]);
    if (years.length === 1) return [first];

    const last = format(years[years.length - 1][key]);
    if (first !== last) return [`${first} la première année,`, `${last} la dernière`];
    // “0 € par an” would suggest an amount that is paid.
    return [first === formatWholeCurrency(0) ? first : `${first} par an`];
};

export const buildYearlyChart = (years: PeriodRow[], hasInsurance: boolean, { isEarlyRepayment = false } = {}): YearlyChart => {
    const keys: YearlyChartKey[] = hasInsurance ? ["capital", "interest", "insurance"] : ["capital", "interest"];
    const labels = isEarlyRepayment ? { ...LABELS, capital: INSTALLMENT_CAPITAL_LABEL } : LABELS;
    const highestTotal = Math.max(...years.map((year) => year.totalRepaid));

    return {
        sentence: describeCrossing(years, isEarlyRepayment),
        legend: keys.map((key) => ({ key, label: labels[key], values: describeAmounts(years, key) })),
        columns: years.map((year) => ({
            year: year.period,
            axisLabel: year.period === 1 || year.period % AXIS_STEP === 0 ? String(year.period) : null,
            height: year.totalRepaid / highestTotal,
            parts: keys.filter((key) => year[key] > 0).map((key) => ({ key, share: year[key] / year.totalRepaid })),
        })),
    };
};
