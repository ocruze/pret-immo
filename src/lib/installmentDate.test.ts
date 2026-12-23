import { describe, expect, it } from "vitest";

import { FIRST_YEAR_HELP, formatInstallmentDate, MONTH_NAMES, readFirstInstallment, validateFirstYear } from "./installmentDate";

const february2027 = { month: 2, year: 2027 };

describe("formatInstallmentDate", () => {
    it.each([
        [1, "février 2027"],
        [11, "décembre 2027"],
        [12, "janvier 2028"],
        [13, "février 2028"],
        [60, "janvier 2032"],
        [257, "juin 2048"],
        [300, "janvier 2052"],
    ])("gives the month of the installment %s from a first installment in February 2027", (installmentNumber, date) => {
        expect(formatInstallmentDate(february2027, installmentNumber)).toBe(date);
    });
});

describe("readFirstInstallment", () => {
    it("needs a month and a year", () => {
        expect(readFirstInstallment(2, 2027)).toEqual(february2027);
        expect(readFirstInstallment(undefined, 2027)).toBeUndefined();
        expect(readFirstInstallment(2, undefined)).toBeUndefined();
    });

    it("gives no date with a year in error", () => {
        expect(readFirstInstallment(2, 1999)).toBeUndefined();
    });
});

describe("validateFirstYear", () => {
    it("accepts the range that the help gives", () => {
        expect(FIRST_YEAR_HELP).toBe("De 2000 à 2100.");
    });

    it.each([undefined, 2000, 2027, 2100])("accepts %s", (year) => {
        expect(validateFirstYear(year)).toBeUndefined();
    });

    it.each([1999, 2101, -2027, 0, 2027.5])("refuses %s", (year) => {
        expect(validateFirstYear(year)).toBe("L’année doit être comprise entre 2000 et 2100");
    });
});

describe("MONTH_NAMES", () => {
    it("has the twelve months in French, in order", () => {
        expect(MONTH_NAMES).toHaveLength(12);
        expect([MONTH_NAMES[0], MONTH_NAMES[1], MONTH_NAMES[11]]).toEqual(["janvier", "février", "décembre"]);
    });
});
