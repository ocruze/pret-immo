import type { simulateEarlyRepayment } from "./earlyRepayment";
import { MONTHS_PER_YEAR, type PeriodRow } from "./loan";
import { formatFlooredCurrency, formatRate, formatWholeCurrency } from "./number";

export type YearlyChartKey = "capital" | "oneOffPayment" | "interest" | "insurance";

// A line of the legend. Each value is a piece of text that is never cut between two lines.
export type YearlyLegendRow = { key: YearlyChartKey | "capitalAfter"; label: string; values: string[] };

// What the block says above the columns, for the whole loan or for one year.
export type YearlyTexts = { sentence: string; legend: YearlyLegendRow[] };

// A column is a year. The height is the total of the year over the highest total. The share of a part is its amount over the total of the year.
// A year gained by the early repayment has no part: its height is what the loan without it repays in 12 installments.
export type YearlyColumn = {
    year: number;
    axisLabel: string | null;
    height: number;
    isGained: boolean;
    parts: { key: YearlyChartKey; share: number }[];
    // What the sentence and the legend say when the user chooses the year.
    detail: YearlyTexts;
};

export type YearlyChart = YearlyTexts & { columns: YearlyColumn[] };

// What the chart of the screen of the early repayment reads in the simulation.
type EarlyRepayment = Pick<ReturnType<typeof simulateEarlyRepayment>, "original" | "installmentIncrease">;

const LABELS: Record<YearlyChartKey, string> = {
    capital: "Capital remboursé",
    oneOffPayment: "Versements en une fois",
    interest: "Intérêts",
    insurance: "Assurance",
};
const AXIS_STEP = 5;
// The label of the chosen year needs room on both sides.
const CHOSEN_LABEL_CLEARANCE = 3;
// The early repayment tells the installments from the payments made in one go.
const INSTALLMENT_CAPITAL_LABEL = "Capital remboursé par les mensualités";

// Null when no year stays above the interest: a loan that a one-off payment repays in its first months.
const describeCrossing = (years: PeriodRow[], hasEarlyRepayment: boolean): string | null => {
    // At a rate of 0 %, every interest is exactly 0.
    if (years.every((year) => year.interest === 0)) return `Au taux de ${formatRate(0)}, vous ne payez pas d’intérêts.`;

    // The year after the last one with more interest than capital: there is no way back afterwards. The one-off payments do not count.
    // Up to the highest rate the form accepts (100 %), the capital always passes the interest before the end of a loan without them.
    const crossing = Math.max(0, ...years.filter((year) => year.capital <= year.interest).map((year) => year.period)) + 1;
    if (crossing > years.length) return null;
    const subject = hasEarlyRepayment ? "vos mensualités remboursent" : "vous remboursez";
    if (crossing === 1) return `Dès la première année, ${subject} plus de capital que d’intérêts.`;
    return `À partir de la ${crossing}e année, ${subject} plus de capital que d’intérêts.`;
};

// Says first what the early repayment of the columns is.
const describeSentence = (years: PeriodRow[], hasOneOffPayment: boolean, hasIncrease: boolean): string => {
    let prefix: string | null = null;
    if (hasOneOffPayment) prefix = "Avec vos versements.";
    else if (hasIncrease) prefix = "Avec votre hausse de mensualité.";

    return [prefix, describeCrossing(years, hasOneOffPayment || hasIncrease)].filter((part) => part !== null).join(" ");
};

// The capital of a loan of 1 year is the capital of the loan: it is floored like the capacity of the card.
// With one-off payments, the installments repay a part of it only.
const amountFormat = (years: PeriodRow[], key: YearlyChartKey): ((value: number) => string) => {
    const isWholeLoan = years.length === 1 && key === "capital" && years[0].oneOffPayment === 0;
    return isWholeLoan ? formatFlooredCurrency : formatWholeCurrency;
};

const describeAmounts = (years: PeriodRow[], key: YearlyChartKey): string[] => {
    // The one-off payments are a few amounts in a few years: the legend gives their total.
    if (key === "oneOffPayment") return [`${formatWholeCurrency(years.reduce((sum, year) => sum + year.oneOffPayment, 0))} au total`];

    const format = amountFormat(years, key);
    const first = format(years[0][key]);
    if (years.length === 1) return [first];

    const last = format(years[years.length - 1][key]);
    if (first !== last) return [`${first} la première année,`, `${last} la dernière`];
    // “0 € par an” would suggest an amount that is paid.
    return [first === formatWholeCurrency(0) ? first : `${first} par an`];
};

// The amounts of one year, on the lines of the legend of the loan, then what is left to repay.
// A year gained by the early repayment has no row: nothing is paid.
const describeYear = (period: number, years: PeriodRow[], keys: YearlyChartKey[], labels: Record<YearlyChartKey, string>): YearlyTexts => {
    const row = years.at(period - 1);
    const year = `${period === 1 ? "1re" : `${period}e`} année`;
    if (row === undefined) return { sentence: `${year} : vous ne payez plus rien.`, legend: [] };

    return {
        sentence: `${year} : vous remboursez ${formatWholeCurrency(row.totalRepaid)}.`,
        legend: [
            ...keys.map((key) => ({ key, label: labels[key], values: [amountFormat(years, key)(row[key])] })),
            { key: "capitalAfter", label: "Capital restant dû", values: [formatWholeCurrency(row.capitalAfter)] },
        ],
    };
};

// The axis goes to the end of the loan without early repayment. The gained years count in the scale.
const buildColumns = (
    years: PeriodRow[],
    keys: YearlyChartKey[],
    labels: Record<YearlyChartKey, string>,
    earlyRepayment: EarlyRepayment | undefined
): YearlyColumn[] => {
    const columnCount = earlyRepayment === undefined ? years.length : Math.ceil(earlyRepayment.original.durationMonths / MONTHS_PER_YEAR);
    // Without the insurance.
    const gainedTotal = columnCount > years.length ? MONTHS_PER_YEAR * (earlyRepayment?.original.installment ?? 0) : 0;
    const highestTotal = Math.max(gainedTotal, ...years.map((row) => row.totalRepaid));

    return Array.from({ length: columnCount }, (_, index) => {
        const period = index + 1;
        const row = years.at(index);
        const total = row?.totalRepaid ?? gainedTotal;
        return {
            year: period,
            axisLabel: period === 1 || period % AXIS_STEP === 0 ? String(period) : null,
            height: total / highestTotal,
            isGained: row === undefined,
            parts: row === undefined ? [] : keys.filter((key) => row[key] > 0).map((key) => ({ key, share: row[key] / total })),
            detail: describeYear(period, years, keys, labels),
        };
    });
};

export const buildYearlyChart = (years: PeriodRow[], hasInsurance: boolean, { earlyRepayment }: { earlyRepayment?: EarlyRepayment } = {}): YearlyChart => {
    const hasOneOffPayment = years.some((year) => year.oneOffPayment > 0);
    const hasIncrease = earlyRepayment?.installmentIncrease === "counted";
    const keys: YearlyChartKey[] = [
        "capital",
        ...(hasOneOffPayment ? (["oneOffPayment"] as const) : []),
        "interest",
        ...(hasInsurance ? (["insurance"] as const) : []),
    ];
    // Without an entry that counts, the chart of the early repayment is the one of the loan, with the same words.
    const labels = hasOneOffPayment || hasIncrease ? { ...LABELS, capital: INSTALLMENT_CAPITAL_LABEL } : LABELS;

    return {
        sentence: describeSentence(years, hasOneOffPayment, hasIncrease),
        legend: keys.map((key) => ({ key, label: labels[key], values: describeAmounts(years, key) })),
        columns: buildColumns(years, keys, labels, earlyRepayment),
    };
};

// The label under a column. The chosen year is always named: the labels that are too close to it give way.
export const axisLabelFor = ({ year, axisLabel }: YearlyColumn, selectedYear: number | null): string | null => {
    if (selectedYear === null) return axisLabel;
    if (year === selectedYear) return String(year);
    return Math.abs(year - selectedYear) < CHOSEN_LABEL_CLEARANCE ? null : axisLabel;
};
