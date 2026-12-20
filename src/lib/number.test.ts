import { describe, expect, it } from "vitest";

import {
    formatCurrency,
    formatExactCurrency,
    formatFlooredCurrency,
    formatEffectiveRate,
    formatRate,
    formatWholeCurrency,
    formatYears,
    parseFrenchNumber,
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
