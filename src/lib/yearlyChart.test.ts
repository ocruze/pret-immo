import { describe, expect, it } from "vitest";

import { simulateEarlyRepayment, type OneOffPaymentInput } from "./earlyRepayment";
import { calculateMaxLoanPrincipal, calculateMonthlyBudget, groupByYear, hasInsurance, simulateLoan, type Insurance } from "./loan";
import { axisLabelFor, buildYearlyChart } from "./yearlyChart";

const noInsurance: Insurance = { mode: "flat", monthlyPremium: 0 };
const initialRate: Insurance = { mode: "rate", annualRate: 0.3, basis: "initial" };
const remainingRate: Insurance = { mode: "rate", annualRate: 0.3, basis: "remaining" };

// A loan of the mockup: budget of 910 €, 3.8 % unless said otherwise, 25 years unless said otherwise.
const chartFor = (insurance: Insurance, { years = 25, interestRate = 3.8 }: { years?: number; interestRate?: number } = {}) => {
    const totalMonths = years * 12;
    const principal = calculateMaxLoanPrincipal({ monthlyBudget: 910, interestRate, totalMonths, insurance });
    const simulation = simulateLoan({ principal, interestRate, totalMonths, insurance, applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false });
    return buildYearlyChart(groupByYear(simulation.amortizationTable, simulation.insurancePerMonth), hasInsurance(insurance));
};

// The texts hold no-break spaces: the tests write them as they are shown.
const nbsp = (text: string) =>
    text
        .replace(/ €/g, "\u00A0€")
        .replace(/(\d) (\d{3})/g, "$1\u202F$2")
        .replace(/ %/g, "\u00A0%");

describe("sentence", () => {
    it("says from which year the capital passes the interest: 8th year over 25 years", () => {
        expect(chartFor(noInsurance).sentence).toBe("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
    });

    it("says the 5th year over 22 years", () => {
        expect(chartFor(noInsurance, { years: 22 }).sentence).toBe("À partir de la 5e année, vous remboursez plus de capital que d’intérêts.");
    });

    it("has a year for the sentence at 100 %, the highest rate of the form: the last one", () => {
        expect(chartFor(noInsurance, { interestRate: 100 }).sentence).toBe("À partir de la 25e année, vous remboursez plus de capital que d’intérêts.");
    });

    it("says from the first year over 15 years", () => {
        expect(chartFor(noInsurance, { years: 15 }).sentence).toBe("Dès la première année, vous remboursez plus de capital que d’intérêts.");
    });

    it("says from the first year for a loan of 1 year", () => {
        expect(chartFor(noInsurance, { years: 1 }).sentence).toBe("Dès la première année, vous remboursez plus de capital que d’intérêts.");
    });

    it("says that there is no interest at a rate of 0 %", () => {
        expect(chartFor(noInsurance, { interestRate: 0 }).sentence).toBe(nbsp("Au taux de 0 %, vous ne payez pas d’intérêts."));
    });

    it("says that there is no interest at a rate of 0 % with an insurance", () => {
        expect(chartFor(initialRate, { interestRate: 0 }).sentence).toBe(nbsp("Au taux de 0 %, vous ne payez pas d’intérêts."));
    });
});

// The boards of the mockup: the loan of 176 064 € that 910 € a month repay at 3.8 % over 25 years, then the early repayments.
const payment = (amount: number, installmentNumber: number, effect: OneOffPaymentInput["effect"] = "shorten"): OneOffPaymentInput => ({
    amount,
    installmentNumber,
    effect,
    earlyRepaymentFee: undefined,
});
const earlyRepaymentChart = ({
    oneOffPayments = [],
    increase,
    insurance = noInsurance,
    years = 25,
    interestRate = 3.8,
}: {
    oneOffPayments?: OneOffPaymentInput[];
    increase?: number;
    insurance?: Insurance;
    years?: number;
    interestRate?: number;
} = {}) => {
    const totalMonths = years * 12;
    const principal = calculateMaxLoanPrincipal({ monthlyBudget: 910, interestRate, totalMonths, insurance: noInsurance });
    const simulation = simulateEarlyRepayment({
        principal,
        interestRate,
        totalMonths,
        insurance,
        oneOffPayments,
        installmentIncrease: { amount: increase, installmentNumber: 13 },
    });
    const rows = groupByYear(simulation.amortizationTable, simulation.insurancePerMonth);
    return buildYearlyChart(rows, hasInsurance(insurance), { earlyRepayment: simulation });
};

// The board “deux”: an increase of 100 € and two payments, with an insurance of 0.30 % of the initial capital.
const board = () =>
    earlyRepaymentChart({ increase: 100, insurance: initialRate, oneOffPayments: [payment(20000, 60), payment(15000, 120, "reduceInstallment")] });

describe("with a simulation of early repayments", () => {
    it.each([
        { name: "without any entry", oneOffPayments: [] },
        { name: "with a payment of 0 €", oneOffPayments: [payment(0, 60)] },
    ])("keeps the texts of the loan $name", ({ oneOffPayments }) => {
        const { sentence, legend } = earlyRepaymentChart({ oneOffPayments });

        expect(sentence).toBe("À partir de la 8e année, vous remboursez plus de capital que d’intérêts.");
        expect(legend.map((row) => row.label)).toEqual(["Capital remboursé", "Intérêts"]);
    });

    it.each([
        { name: "a payment", entry: { oneOffPayments: [payment(20000, 60, "reduceInstallment")] } },
        { name: "an increase", entry: { increase: 100 } },
    ])("names the capital repaid by the installments with $name, in the legend and in the sentence", ({ entry }) => {
        const { sentence, legend } = earlyRepaymentChart(entry);

        expect(sentence).toContain("vos mensualités remboursent plus de capital que d’intérêts.");
        expect(legend[0].label).toBe("Capital remboursé par les mensualités");
    });

    it("keeps the sentence of a rate of 0 %", () => {
        expect(earlyRepaymentChart({ interestRate: 0 }).sentence).toBe(nbsp("Au taux de 0 %, vous ne payez pas d’intérêts."));
    });
});

describe("with one-off payments", () => {
    it("gives them their line in the legend, after the capital of the installments", () => {
        const { legend } = board();

        expect(legend.map(({ key, label, values }) => ({ key, label, values }))).toEqual([
            {
                key: "capital",
                label: "Capital remboursé par les mensualités",
                values: [nbsp("4 304 € la première année,"), nbsp("4 696 € la dernière")],
            },
            { key: "oneOffPayment", label: "Versements en une fois", values: [nbsp("35 000 € au total")] },
            { key: "interest", label: "Intérêts", values: [nbsp("6 616 € la première année,"), nbsp("50 € la dernière")] },
            { key: "insurance", label: "Assurance", values: [nbsp("528 € la première année,"), nbsp("264 € la dernière")] },
        ]);
    });

    it("gives them their part in the column of their year, over the capital of the installments", () => {
        const fifth = board().columns[4];

        expect(fifth.parts.map(({ key }) => key)).toEqual(["capital", "oneOffPayment", "interest", "insurance"]);
        expect(fifth.parts[0].share).toBeCloseTo(6377.68 / 32648.19, 5);
        expect(fifth.parts[1].share).toBeCloseTo(20000 / 32648.19, 5);
        expect(fifth.height).toBe(1);
        expect(board().columns[0].parts.map(({ key }) => key)).toEqual(["capital", "interest", "insurance"]);
        expect(board().columns[0].height).toBeCloseTo(11448.19 / 32648.19, 5);
    });

    it("counts only the payments that count: the one that repays the loan, not the one after its end", () => {
        const { legend } = earlyRepaymentChart({ oneOffPayments: [payment(10000, 60), payment(200000, 120), payment(5000, 200)] });

        expect(legend.map(({ values }) => values)).toEqual([
            [nbsp("4 304 € la première année,"), nbsp("6 506 € la dernière")],
            [nbsp("122 619 € au total")],
            [nbsp("6 616 € la première année,"), nbsp("4 414 € la dernière")],
        ]);
    });

    it("has no line and no part for the payments when none counts", () => {
        const { legend, columns } = earlyRepaymentChart({ increase: 100, oneOffPayments: [payment(0, 60)] });

        expect(legend.map(({ key }) => key)).toEqual(["capital", "interest"]);
        expect(columns[4].parts.map(({ key }) => key)).toEqual(["capital", "interest"]);
    });
});

// Rows written by hand, with the loan without early repayment that they are compared with.
const year = (period: number, capital: number, interest: number) => ({
    period,
    capital,
    oneOffPayment: 0,
    interest,
    insurance: 0,
    totalRepaid: capital + interest,
    capitalAfter: 0,
});
const originalLoan = (durationMonths: number, installment = 100) => ({
    original: { durationMonths, installment, interest: 0, insurance: 0 },
    installmentIncrease: "none" as const,
});

describe("the sentence with early repayment", () => {
    const sentenceOf = (params: Parameters<typeof earlyRepaymentChart>[0]) => earlyRepaymentChart(params).sentence;
    const crossing = (year: number) => `À partir de la ${year}e année, vos mensualités remboursent plus de capital que d’intérêts.`;

    it.each([
        ["plus-tot: 20 000 € to finish earlier", [payment(20000, 60)], 6],
        ["payer-moins: 20 000 € to pay less, not the 5th year", [payment(20000, 60, "reduceInstallment")], 8],
        ["limites: three payments", [payment(10000, 60), payment(200000, 120), payment(5000, 200)], 6],
    ])("does not count the one-off payments: %s", (_, oneOffPayments, year) => {
        expect(sentenceOf({ oneOffPayments })).toBe(`Avec vos versements. ${crossing(year)}`);
    });

    it("names the payments when there is also an increase: the board “deux”, the 4th year", () => {
        expect(board().sentence).toBe(`Avec vos versements. ${crossing(4)}`);
    });

    it("names the increase when it is alone", () => {
        expect(sentenceOf({ increase: 100 })).toBe(`Avec votre hausse de mensualité. ${crossing(4)}`);
    });

    it("says it from the first year", () => {
        expect(sentenceOf({ years: 15, oneOffPayments: [payment(20000, 60)] })).toBe(
            "Avec vos versements. Dès la première année, vos mensualités remboursent plus de capital que d’intérêts."
        );
    });

    it("says nothing more when no year repays more capital than interest: a loan repaid in its 6th month", () => {
        expect(sentenceOf({ oneOffPayments: [payment(200000, 6)] })).toBe("Avec vos versements.");
    });

    it("keeps the sentence of a rate of 0 %", () => {
        expect(sentenceOf({ interestRate: 0, oneOffPayments: [payment(20000, 60)] })).toBe(
            nbsp("Avec vos versements. Au taux de 0 %, vous ne payez pas d’intérêts.")
        );
    });

    it("waits for the year after which the capital stays above the interest", () => {
        const { sentence } = buildYearlyChart([year(1, 60, 40), year(2, 30, 40), year(3, 70, 30)], false, { earlyRepayment: originalLoan(36) });

        expect(sentence).toBe("À partir de la 3e année, vous remboursez plus de capital que d’intérêts.");
    });
});

describe("the years gained by the early repayment", () => {
    const gained = (columns: { year: number; isGained: boolean }[]) => columns.filter((column) => column.isGained).map((column) => column.year);

    it("keeps the axis of the loan without early repayment: the board “deux” repays in its 19th year", () => {
        const { columns } = board();

        expect(columns).toHaveLength(25);
        expect(columns.map(({ axisLabel }) => axisLabel).filter((label) => label !== null)).toEqual(["1", "5", "10", "15", "20", "25"]);
        // The 19th year has 6 months: it stays a column with its parts.
        expect(gained(columns)).toEqual([20, 21, 22, 23, 24, 25]);
        expect(columns[18].parts.length).toBeGreaterThan(0);
    });

    it("draws them with 12 installments of the loan without early repayment, without insurance: 10 920 €", () => {
        const { columns } = board();

        expect(columns[19].parts).toEqual([]);
        expect(columns[19].height).toBeCloseTo(10920 / 32648.19, 5);
        expect(columns[24].height).toBeCloseTo(10920 / 32648.19, 5);
    });

    it("counts them in the scale when they are higher than the other years", () => {
        const { columns } = buildYearlyChart([year(1, 500, 100)], false, { earlyRepayment: originalLoan(24) });

        expect(columns.map(({ height }) => height)).toEqual([0.5, 1]);
    });

    it("has one full column for a loan repaid in its first year, with the capital rounded like the payments", () => {
        const { columns, legend } = earlyRepaymentChart({ oneOffPayments: [payment(200000, 6)] });

        expect(columns).toHaveLength(25);
        expect(gained(columns)).toHaveLength(24);
        expect(columns[0].height).toBe(1);
        expect(columns[0].parts.map(({ key }) => key)).toEqual(["capital", "oneOffPayment", "interest"]);
        expect(legend.map(({ values }) => values)).toEqual([[nbsp("2 132 €")], [nbsp("173 933 € au total")], [nbsp("3 328 €")]]);
    });

    it("has none when the payments keep the end date, or without early repayment", () => {
        expect(gained(earlyRepaymentChart({ oneOffPayments: [payment(20000, 60, "reduceInstallment")] }).columns)).toEqual([]);
        expect(gained(earlyRepaymentChart().columns)).toEqual([]);
        expect(gained(chartFor(noInsurance).columns)).toEqual([]);
    });
});

describe("legend", () => {
    it("writes the first and the last year of each part, without cents: 0,30 % of the initial capital", () => {
        const { legend } = chartFor(initialRate);

        expect(legend.map(({ key, label }) => [key, label])).toEqual([
            ["capital", "Capital remboursé"],
            ["interest", "Intérêts"],
            ["insurance", "Assurance"],
        ]);
        expect(legend[0].values).toEqual([nbsp("4 105 € la première année,"), nbsp("10 205 € la dernière")]);
        expect(legend[1].values).toEqual([nbsp("6 311 € la première année,"), nbsp("211 € la dernière")]);
    });

    it("writes “par an” when the first and the last year show the same amount: insurance of 504 €", () => {
        expect(chartFor(initialRate).legend[2].values).toEqual([nbsp("504 € par an")]);
    });

    it("compares the shown texts, not the numbers: an insurance of 503,82 € and one of 503,6 € both show 504 €", () => {
        const years = [
            { period: 1, capital: 100, oneOffPayment: 0, interest: 50, insurance: 503.82, totalRepaid: 653.82, capitalAfter: 100 },
            { period: 2, capital: 150, oneOffPayment: 0, interest: 50, insurance: 503.6, totalRepaid: 703.6, capitalAfter: 0 },
        ];

        expect(buildYearlyChart(years, true).legend[2].values).toEqual([nbsp("504 € par an")]);
    });

    it("follows an insurance on the remaining capital: 498 € then 17 €", () => {
        expect(chartFor(remainingRate).legend[2].values).toEqual([nbsp("498 € la première année,"), nbsp("17 € la dernière")]);
    });

    it("writes “0 €” without “par an” for a part that shows 0 €: the interest at a rate of 0 %", () => {
        const { legend } = chartFor(noInsurance, { interestRate: 0 });

        expect(legend[0].values).toEqual([nbsp("10 920 € par an")]);
        expect(legend[1].values).toEqual([nbsp("0 €")]);
    });

    it("keeps the insurance at a rate of 0 % with an insurance: 10 158 € of capital, 762 € of insurance a year", () => {
        const { legend } = chartFor(initialRate, { interestRate: 0 });

        expect(legend.map(({ values }) => values)).toEqual([[nbsp("10 158 € par an")], [nbsp("0 €")], [nbsp("762 € par an")]]);
    });

    it("writes the amount alone for a loan of 1 year, with the capital floored like the card", () => {
        const { legend } = chartFor(noInsurance, { years: 1 });

        expect(legend.map(({ values }) => values)).toEqual([[nbsp("10 698 €")], [nbsp("221 €")]]);
    });

    it("writes the amounts of a loan of 15 years", () => {
        const { legend } = chartFor(noInsurance, { years: 15 });

        expect(legend[0].values).toEqual([nbsp("6 290 € la première année,"), nbsp("10 699 € la dernière")]);
        expect(legend[1].values).toEqual([nbsp("4 630 € la première année,"), nbsp("221 € la dernière")]);
    });

    it("has no line for the insurance when there is none", () => {
        expect(chartFor(noInsurance).legend.map(({ key }) => key)).toEqual(["capital", "interest"]);
    });
});

describe("columns", () => {
    it("has one column per year, numbered from 1", () => {
        expect(chartFor(noInsurance).columns.map(({ year }) => year)).toEqual(Array.from({ length: 25 }, (_, index) => index + 1));
        expect(chartFor(noInsurance, { years: 1 }).columns.map(({ year }) => year)).toEqual([1]);
    });

    it("labels the axis with the year 1 then the multiples of 5: 25 years", () => {
        const labels = chartFor(noInsurance).columns.map(({ axisLabel }) => axisLabel);

        expect(labels.filter((label) => label !== null)).toEqual(["1", "5", "10", "15", "20", "25"]);
        expect(labels[1]).toBeNull();
        expect(labels[4]).toBe("5");
    });

    it("stops the axis at the duration: 22 years", () => {
        const labels = chartFor(noInsurance, { years: 22 }).columns.map(({ axisLabel }) => axisLabel);

        expect(labels.filter((label) => label !== null)).toEqual(["1", "5", "10", "15", "20"]);
    });

    it("labels the only year of a loan of 1 year", () => {
        expect(chartFor(noInsurance, { years: 1 }).columns.map(({ axisLabel }) => axisLabel)).toEqual(["1"]);
    });

    it("gives the same height to years of the same total: 10 920 € a year", () => {
        const heights = chartFor(initialRate).columns.map(({ height }) => height);

        for (const height of heights) expect(height).toBeCloseTo(1, 6);
    });

    it("gives a height relative to the highest year: 10 432,86 € over 10 914,39 €", () => {
        const { columns } = chartFor(remainingRate);

        expect(columns[0].height).toBe(1);
        expect(columns[24].height).toBeCloseTo(10432.86 / 10914.39, 4);
    });

    it("lists the parts from the bottom: capital, interest, insurance, with their share of the year", () => {
        const [first] = chartFor(initialRate).columns;

        expect(first.parts.map(({ key }) => key)).toEqual(["capital", "interest", "insurance"]);
        expect(first.parts[0].share).toBeCloseTo(4105.43 / 10920, 4);
        expect(first.parts[1].share).toBeCloseTo(6310.75 / 10920, 4);
        expect(first.parts[2].share).toBeCloseTo(503.82 / 10920, 4);
    });

    it("has shares that add up to 1", () => {
        for (const { parts } of chartFor(remainingRate).columns) {
            expect(parts.reduce((sum, part) => sum + part.share, 0)).toBeCloseTo(1, 6);
        }
    });

    it("has no part without insurance", () => {
        for (const { parts } of chartFor(noInsurance).columns) expect(parts.map(({ key }) => key)).toEqual(["capital", "interest"]);
    });

    it("does not draw a part of 0 €: the capital alone at a rate of 0 %", () => {
        for (const { parts } of chartFor(noInsurance, { interestRate: 0 }).columns) expect(parts).toEqual([{ key: "capital", share: 1 }]);
    });

    it("does not draw the interest at a rate of 0 % with an insurance", () => {
        const [first] = chartFor(initialRate, { interestRate: 0 }).columns;

        expect(first.parts.map(({ key }) => key)).toEqual(["capital", "insurance"]);
    });
});

// The example of the issue: an income of 4 200 € and current loans of 250 € give a capacity of 225 151,84 €,
// over 25 years at 3.8 %, with an insurance of 0.30 % of the remaining capital.
const exampleLoan = {
    principal: calculateMaxLoanPrincipal({
        monthlyBudget: calculateMonthlyBudget(4200, 250),
        interestRate: 3.8,
        totalMonths: 300,
        insurance: remainingRate,
    }),
    interestRate: 3.8,
    totalMonths: 300,
    insurance: remainingRate,
};
const exampleChart = () => {
    const simulation = simulateLoan({ ...exampleLoan, applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false });
    return buildYearlyChart(groupByYear(simulation.amortizationTable, simulation.insurancePerMonth), true);
};

const exampleChartWithPayments = (oneOffPayments: OneOffPaymentInput[]) => {
    const simulation = simulateEarlyRepayment({ ...exampleLoan, oneOffPayments });
    return buildYearlyChart(groupByYear(simulation.amortizationTable, simulation.insurancePerMonth), true, { earlyRepayment: simulation });
};

const detailOf = (columns: ReturnType<typeof buildYearlyChart>["columns"], year: number) => {
    const { sentence, legend } = columns[year - 1].detail;
    return { sentence, legend: legend.map(({ key, label, values }) => [key, label, ...values]) };
};

describe("the detail of a year", () => {
    it("says what the year repays, then each amount and the capital left: the 8th year of the example", () => {
        expect(exampleLoan.principal).toBeCloseTo(225151.84, 2);
        expect(detailOf(exampleChart().columns, 8)).toEqual({
            sentence: nbsp("8e année : vous remboursez 14 500 €."),
            legend: [
                ["capital", "Capital remboursé", nbsp("7 178 €")],
                ["interest", "Intérêts", nbsp("6 786 €")],
                ["insurance", "Assurance", nbsp("536 €")],
                ["capitalAfter", "Capital restant dû", nbsp("174 677 €")],
            ],
        });
    });

    // 20 000 € paid with the installment n° 60, to finish earlier.
    const withPayment = () => exampleChartWithPayments([payment(20000, 60)]).columns;

    it("adds the payment to the year that makes it: the 5th year", () => {
        expect(detailOf(withPayment(), 5)).toEqual({
            sentence: nbsp("5e année : vous remboursez 34 561 €."),
            legend: [
                ["capital", "Capital remboursé par les mensualités", nbsp("6 406 €")],
                ["oneOffPayment", "Versements en une fois", nbsp("20 000 €")],
                ["interest", "Intérêts", nbsp("7 559 €")],
                ["insurance", "Assurance", nbsp("597 €")],
                ["capitalAfter", "Capital restant dû", nbsp("175 420 €")],
            ],
        });
    });

    it("keeps the line of the payments at 0 € for a year without payment: the 8th year", () => {
        expect(detailOf(withPayment(), 8)).toEqual({
            sentence: nbsp("8e année : vous remboursez 14 434 €."),
            legend: [
                ["capital", "Capital remboursé par les mensualités", nbsp("8 013 €")],
                ["oneOffPayment", "Versements en une fois", nbsp("0 €")],
                ["interest", "Intérêts", nbsp("5 952 €")],
                ["insurance", "Assurance", nbsp("470 €")],
                ["capitalAfter", "Capital restant dû", nbsp("152 266 €")],
            ],
        });
    });

    it("says only that nothing is paid in a year gained by the early repayment: the 24th year", () => {
        expect(detailOf(withPayment(), 24)).toEqual({ sentence: "24e année : vous ne payez plus rien.", legend: [] });
    });

    it("has no line for the insurance when there is none: the 8th year of the loan of the mockup", () => {
        expect(detailOf(chartFor(noInsurance).columns, 8)).toEqual({
            sentence: nbsp("8e année : vous remboursez 10 920 €."),
            legend: [
                ["capital", "Capital remboursé", nbsp("5 613 €")],
                ["interest", "Intérêts", nbsp("5 307 €")],
                ["capitalAfter", "Capital restant dû", nbsp("136 594 €")],
            ],
        });
    });

    it("writes “1re” for the first year", () => {
        expect(detailOf(chartFor(noInsurance).columns, 1).sentence).toBe(nbsp("1re année : vous remboursez 10 920 €."));
    });

    it("floors the capital of a loan of 1 year, like the legend of the loan: 10 698,51 €", () => {
        expect(detailOf(chartFor(noInsurance, { years: 1 }).columns, 1)).toEqual({
            sentence: nbsp("1re année : vous remboursez 10 920 €."),
            legend: [
                ["capital", "Capital remboursé", nbsp("10 698 €")],
                ["interest", "Intérêts", nbsp("221 €")],
                ["capitalAfter", "Capital restant dû", nbsp("0 €")],
            ],
        });
    });

    it("leaves “0 €” after the last year, never “-0 €”, whatever the rate, the duration and the early repayments", () => {
        const charts = [0, 1.2, 3.8, 10, 100].flatMap((interestRate) =>
            [1, 7, 15, 22, 25, 30].map((years) => chartFor(remainingRate, { years, interestRate }))
        );

        for (const { columns } of [...charts, exampleChart(), exampleChartWithPayments([payment(20000, 60)]), board()]) {
            const lastPaid = [...columns].reverse().find((column) => !column.isGained);

            expect(lastPaid?.detail.legend.at(-1)?.values).toEqual([nbsp("0 €")]);
        }
    });
});

describe("the labels of the axis", () => {
    const columns = chartFor(noInsurance).columns;
    // The position of a label is its year: a shown label says the number of its column.
    const shownWith = (selectedYear: number | null) => {
        return columns.flatMap((column) => {
            const label = axisLabelFor(column, selectedYear);
            if (label === null) return [];
            expect(label).toBe(String(column.year));
            return [column.year];
        });
    };

    it("are the usual ones without a chosen year", () => {
        expect(shownWith(null)).toEqual([1, 5, 10, 15, 20, 25]);
    });

    it.each([
        { selected: 8, shown: [1, 5, 8, 15, 20, 25] },
        { selected: 24, shown: [1, 5, 10, 15, 20, 24] },
        { selected: 5, shown: [1, 5, 10, 15, 20, 25] },
        { selected: 3, shown: [3, 10, 15, 20, 25] },
    ])("always name the chosen year $selected, and drop the labels closer than 3 columns", ({ selected, shown }) => {
        expect(shownWith(selected)).toEqual(shown);
    });
});
