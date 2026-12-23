import { describe, expect, it } from "vitest";

import { calculateMaxLoanPrincipal, groupByYear, hasInsurance, simulateLoan, type Insurance } from "./loan";
import { buildYearlyChart } from "./yearlyChart";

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

describe("on the screen of the early repayment", () => {
    const earlyRepaymentChart = (years: number, interestRate = 3.8) => {
        const totalMonths = years * 12;
        const principal = calculateMaxLoanPrincipal({ monthlyBudget: 910, interestRate, totalMonths, insurance: noInsurance });
        const { amortizationTable, insurancePerMonth } = simulateLoan({
            principal,
            interestRate,
            totalMonths,
            insurance: noInsurance,
            applicationFee: 0,
            guaranteeFee: 0,
            isGuaranteeFinanced: false,
        });
        return buildYearlyChart(groupByYear(amortizationTable, insurancePerMonth), false, { isEarlyRepayment: true });
    };

    it("names the capital repaid by the installments, in the legend and in the sentence", () => {
        const { sentence, legend } = earlyRepaymentChart(25);

        expect(sentence).toBe("À partir de la 8e année, vos mensualités remboursent plus de capital que d’intérêts.");
        expect(legend.map((row) => row.label)).toEqual(["Capital remboursé par les mensualités", "Intérêts"]);
    });

    it("says it from the first year over 15 years, and keeps the sentence of a rate of 0 %", () => {
        expect(earlyRepaymentChart(15).sentence).toBe("Dès la première année, vos mensualités remboursent plus de capital que d’intérêts.");
        expect(earlyRepaymentChart(25, 0).sentence).toBe(nbsp("Au taux de 0 %, vous ne payez pas d’intérêts."));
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
            { period: 1, capital: 100, interest: 50, insurance: 503.82, totalRepaid: 653.82, capitalAfter: 100 },
            { period: 2, capital: 150, interest: 50, insurance: 503.6, totalRepaid: 703.6, capitalAfter: 0 },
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
