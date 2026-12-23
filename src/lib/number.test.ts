import { describe, expect, it } from "vitest";

import {
    formatCurrency,
    formatExactCurrency,
    formatFlooredCurrency,
    formatEffectiveRate,
    formatCeiledCurrency,
    formatDebtRatio,
    formatRate,
    formatWholeCurrency,
    formatYears,
    parseFrenchNumber,
    formatPlainAmount,
    formatDuration,
} from "./number";

describe("parseFrenchNumber", () => {
    it.each([
        ["3,8.", 3.8],
        ["3,8, hors assurance", 3.8],
        ["3,8, 250 € de frais", 3.8],
        ["2 600,50.", 2600.5],
        ["1.000,50.", 1000.5],
    ])("ignores the punctuation after the number in %j", (text, expected) => {
        expect(parseFrenchNumber(text)).toBe(expected);
    });

    it.each(["2600\t300", "2600\n300", "2600 30"])("reads only the first number of %j", (text) => {
        expect(parseFrenchNumber(text)).toBe(2600);
    });

    it.each([
        ["3,45", 3.45],
        ["3.45", 3.45],
        ["2 600,50", 2600.5],
        ["1000.5", 1000.5],
        ["1.000,50", 1000.5],
        ["1,000.50", 1000.5],
        ["2\u00A0600,50\u202F€", 2600.5],
        ["3,8\u00A0%", 3.8],
        ["3,8 %", 3.8],
        ["22", 22],
        ["-5", -5],
        ["\u22125", -5],
    ])("reads %j as %s", (text, expected) => {
        expect(parseFrenchNumber(text)).toBe(expected);
    });

    it("reads a single separator as a decimal separator", () => {
        expect(parseFrenchNumber("1.000")).toBe(1);
        expect(parseFrenchNumber("1,000")).toBe(1);
    });

    it("reads a repeated separator as a thousands separator", () => {
        expect(parseFrenchNumber("1.000.000")).toBe(1000000);
        expect(parseFrenchNumber("1,000,000")).toBe(1000000);
    });

    it.each(["abc", "", " ", "€", ","])("returns undefined for %j", (text) => {
        expect(parseFrenchNumber(text)).toBeUndefined();
    });
});

// Intl separates thousands with U+202F (narrow no-break space) and the unit with U+00A0 (no-break space).
const NNBSP = "\u202F";
const NBSP = "\u00A0";

describe("formatCurrency", () => {
    it("shows euros with two decimals", () => {
        expect(formatCurrency(1234.5)).toBe(`1${NNBSP}234,50${NBSP}\u20AC`);
        expect(formatCurrency(0)).toBe(`0,00${NBSP}\u20AC`);
    });
});

describe("formatWholeCurrency", () => {
    it("rounds to the nearest euro", () => {
        expect(formatWholeCurrency(162646.58)).toBe(`162${NNBSP}647${NBSP}\u20AC`);
        expect(formatWholeCurrency(1234.4)).toBe(`1${NNBSP}234${NBSP}\u20AC`);
    });
});

describe("formatFlooredCurrency", () => {
    it.each([
        [124707.84, "124 707"],
        [162646.58, "162 646"],
        [0, "0"],
    ])("floors %s to the lower euro", (value, digits) => {
        expect(formatFlooredCurrency(value)).toBe(`${digits.replace(" ", NNBSP)}${NBSP}\u20AC`);
    });

    it("ignores a floating-point residue below the exact euro", () => {
        // 2600 * 0.35 * 12 is 10919.999999999998 in floating point, but is exactly 10 920.
        expect(2600 * 0.35 * 12).toBeLessThan(10920);
        expect(formatFlooredCurrency(2600 * 0.35 * 12)).toBe(`10${NNBSP}920${NBSP}\u20AC`);
    });

    it("still floors a real fraction just under the euro", () => {
        expect(formatFlooredCurrency(10919.99)).toBe(`10${NNBSP}919${NBSP}\u20AC`);
    });
});

describe("formatCeiledCurrency", () => {
    it.each([
        [2953.47, "2 954"],
        [2600.53, "2 601"],
        [3524.89, "3 525"],
        [0, "0"],
    ])("ceils %s to the upper euro", (value, digits) => {
        expect(formatCeiledCurrency(value)).toBe(`${digits.replace(" ", NNBSP)}${NBSP}\u20AC`);
    });

    it("ignores a floating-point residue above the exact euro", () => {
        expect(formatCeiledCurrency(4000.0000001)).toBe(`4${NNBSP}000${NBSP}\u20AC`);
        expect(formatCeiledCurrency(4000.0001)).toBe(`4${NNBSP}001${NBSP}\u20AC`);
    });
});

describe("formatDebtRatio", () => {
    it.each([
        [0.397582, "39,8"],
        [0.298189, "29,8"],
        [0.261, "26,1"],
        [0.260016, "26,0"],
        [0.74758, "74,8"],
        [0.349999, "35,0"],
    ])("rounds the ratio %s to the nearest tenth: %s %", (debtRatio, text) => {
        expect(formatDebtRatio(debtRatio, debtRatio > 0.35)).toBe(`${text}${NBSP}%`);
    });

    it("shows at least 35,1 % above the limit: 35,007 % is not 35,0 %", () => {
        expect(formatDebtRatio(0.35007, true)).toBe(`35,1${NBSP}%`);
    });

    it("shows at most 35,0 % under the limit: 35,08 % by less than half a cent is not 35,1 %", () => {
        // Income of 5 €, total of 1,754 €: 35,08 % but under the limit.
        expect(formatDebtRatio(0.3508, false)).toBe(`35,0${NBSP}%`);
    });

    it("keeps 35,0 % for a total exactly at the limit", () => {
        expect(formatDebtRatio(0.35, false)).toBe(`35,0${NBSP}%`);
    });
});

describe("formatExactCurrency", () => {
    it.each([
        [0, "0"],
        [500, "500"],
        [2000, "2 000"],
        [2000.5, "2 000,50"],
        [499.99, "499,99"],
    ])("shows %s without cents only when it has none", (value, text) => {
        expect(formatExactCurrency(value)).toBe(`${text.replace(" ", NNBSP)}${NBSP}\u20AC`);
    });

    it("keeps the cents of an amount that is not whole, even with a floating-point residue", () => {
        expect(formatExactCurrency(0.1 + 0.2)).toBe(`0,30${NBSP}\u20AC`);
        expect(formatExactCurrency(500.00000000001)).toBe(`500${NBSP}\u20AC`);
    });
});

describe("formatRate", () => {
    it.each([
        [3.8, "3,8"],
        [3, "3"],
        [0, "0"],
        [3.125, "3,125"],
        [3.1256, "3,126"],
        [100, "100"],
    ])("shows %s as a percentage", (value, text) => {
        expect(formatRate(value)).toBe(`${text}${NBSP}%`);
    });
});

describe("formatEffectiveRate", () => {
    it.each([
        [0.0462, "4,62"],
        [0.04131, "4,13"],
        [0.0387, "3,87"],
        [0, "0,00"],
    ])("shows the effective rate %s as a percentage with two decimals", (value, text) => {
        expect(formatEffectiveRate(value)).toBe(`${text}${NBSP}%`);
    });
});

describe("formatYears", () => {
    it.each([
        [1, "1 an"],
        [2, "2 ans"],
        [22, "22 ans"],
        [25, "25 ans"],
    ])("shows %s as a duration", (years, text) => {
        expect(formatYears(years)).toBe(text);
    });
});

describe("floating-point residue on half a cent or half a euro", () => {
    // 35 % of 2 601.10 € is exactly 910.385 €, but the floating-point product is 910.3849999999999.
    it("shows the same cents for an amount and the same amount with a residue", () => {
        expect(formatCurrency(910.3849999999999)).toBe(formatCurrency(910.385));
        expect(formatCurrency(910.385)).toMatch(/^910,39/);
    });

    it("shows the same euro for a total and the same total with a residue", () => {
        expect(formatWholeCurrency(200749.49999999997)).toBe(formatWholeCurrency(200749.5));
    });

    it("still rounds down an amount that is really below half a cent", () => {
        expect(formatCurrency(910.3849)).toMatch(/^910,38/);
    });
});

describe("amounts without unit", () => {
    it("gives the number of a narrow cell, with or without cents", () => {
        expect(formatPlainAmount(1000.0499, 2).replace(/\s/g, " ")).toBe("1 000,05");
        expect(formatPlainAmount(64012.4, 0).replace(/\s/g, " ")).toBe("64 012");
    });
});

describe("formatDuration", () => {
    it.each([
        [222, "18 ans et 6 mois"],
        [120, "10 ans"],
        [13, "1 an et 1 mois"],
        [12, "1 an"],
        [6, "6 mois"],
        [1, "1 mois"],
    ])("says %i months in years and months: %s", (months, duration) => {
        expect(formatDuration(months)).toBe(duration);
    });
});
