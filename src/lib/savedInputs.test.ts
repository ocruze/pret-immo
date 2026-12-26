import { describe, expect, it } from "vitest";

import { getInitialInputs, haveSameValues, parseInputs, serializeInputs, type Inputs } from "./savedInputs";

// 25 December 2026, in the time zone of the browser.
const TODAY = new Date(2026, 11, 25);

describe("getInitialInputs", () => {
    it("gives the values of a first visit, with the start of the loan in the month of the day", () => {
        expect(getInitialInputs(TODAY)).toEqual({
            form: {
                principal: 200000,
                inputMode: "income",
                monthlyIncome: 2600,
                currentLoanInstallments: 0,
                // 35 % of 2 600 €.
                monthlyBudget: expect.closeTo(910, 8) as number,
                applicationFee: 0,
                insuranceMode: "flat",
                insuranceMonthly: 0,
                insuranceRateAnnual: 0.3,
                insuranceBasis: "initial",
                guaranteeType: "none",
                guaranteeFee: 0,
                guaranteePayment: "upfront",
                interestRate: 3.8,
                durationYears: 25,
                price: 200000,
                purchaseFees: 16000,
                availableContribution: 60000,
                rate15: 3.44,
                rate20: 3.69,
                rate25: 3.72,
                otherContribution: "",
                otherDuration: "",
                otherRate: "",
            },
            purchaseSelection: { row: "first", column: 20 },
            earlyRepayment: { firstMonth: "12", firstYear: 2026, increaseAmount: "", increaseStart: null, oneOffPayments: [] },
        });
    });
});

// Every kind of value: numbers, typed texts, empty texts, null, and two payments.
const buildInputs = (): Inputs => {
    const { form } = getInitialInputs(TODAY);
    return {
        form: {
            ...form,
            principal: "",
            inputMode: "installment",
            monthlyIncome: "3000",
            monthlyBudget: 1200,
            insuranceMode: "rate",
            insuranceBasis: "remaining",
            guaranteeType: "mortgage",
            guaranteeFee: "-",
            guaranteePayment: "financed",
            interestRate: "3.",
            durationYears: 20,
            otherContribution: 42500,
            otherDuration: "22",
            otherRate: 3.3,
        },
        purchaseSelection: { row: 40000, column: "other" },
        earlyRepayment: {
            firstMonth: "",
            firstYear: "",
            increaseAmount: 100,
            increaseStart: null,
            oneOffPayments: [
                { id: 1, amount: 20000, installmentNumber: "60", effect: "shorten", earlyRepaymentFee: null },
                { id: 3, amount: "", installmentNumber: "", effect: "reduceInstallment", earlyRepaymentFee: "" },
            ],
        },
    };
};

describe("parseInputs", () => {
    it("reads back the inputs as they are: numbers, texts, empty texts and unchanged fields", () => {
        const inputs = buildInputs();

        expect(parseInputs(serializeInputs(inputs))).toStrictEqual(inputs);
    });

    it.each(["", "abc", '{"version":1,', "null", "42", '"text"', "[]", "{}"])("ignores the text %j, which it cannot read", (text) => {
        expect(parseInputs(text)).toBeNull();
    });

    // The saved text as data, to break one thing in it.
    type Node = Record<string, unknown>;
    const readData = () => JSON.parse(serializeInputs(buildInputs())) as { version: number; inputs: Node };

    it("ignores the inputs of another version of the format", () => {
        const data = readData();

        expect(parseInputs(JSON.stringify({ ...data, version: data.version + 1 }))).toBeNull();
        expect(parseInputs(JSON.stringify({ ...data, version: undefined }))).toBeNull();
    });

    // Removes or replaces the value at a path of the saved inputs, as “earlyRepayment.oneOffPayments.0.id”.
    const breakValue = (path: string, value: unknown) => {
        const data = readData();
        const keys = path.split(".");
        const last = keys.pop()!;
        const target = keys.reduce((node, key) => node[key] as Node, data.inputs);
        if (value === undefined) delete target[last];
        else target[last] = value;
        return JSON.stringify(data);
    };

    it.each([
        "form",
        "form.principal",
        "form.durationYears",
        "form.otherRate",
        "purchaseSelection",
        "purchaseSelection.row",
        "earlyRepayment",
        "earlyRepayment.increaseStart",
        "earlyRepayment.oneOffPayments",
        "earlyRepayment.oneOffPayments.0.effect",
        "earlyRepayment.oneOffPayments.1.earlyRepaymentFee",
    ])("ignores all the inputs when “%s” is missing", (path) => {
        expect(parseInputs(breakValue(path, undefined))).toBeNull();
    });

    it.each<[string, unknown]>([
        // A numeric field takes a number or a text.
        ["form.monthlyIncome", null],
        ["form.monthlyIncome", true],
        ["form.rate20", {}],
        ["form.otherDuration", []],
        ["earlyRepayment.firstYear", null],
        ["earlyRepayment.increaseAmount", null],
        ["earlyRepayment.increaseStart", false],
        ["earlyRepayment.oneOffPayments.0.amount", null],
        ["earlyRepayment.oneOffPayments.0.installmentNumber", null],
        ["earlyRepayment.oneOffPayments.0.earlyRepaymentFee", true],
        // A choice takes one of its values.
        ["form.inputMode", "salary"],
        ["form.insuranceMode", "none"],
        ["form.insuranceBasis", ""],
        ["form.guaranteeType", "bank"],
        ["form.guaranteePayment", "later"],
        ["purchaseSelection.row", "last"],
        ["purchaseSelection.row", null],
        ["purchaseSelection.column", 10],
        ["purchaseSelection.column", "20"],
        ["earlyRepayment.firstMonth", "0"],
        ["earlyRepayment.firstMonth", "13"],
        ["earlyRepayment.firstMonth", 1],
        ["earlyRepayment.oneOffPayments.0.effect", "stop"],
        // The duration is a whole number of years, from 1 to 25.
        ["form.durationYears", 0],
        ["form.durationYears", 26],
        ["form.durationYears", 20.5],
        ["form.durationYears", "20"],
        // Each payment has its own identifier, a positive whole number.
        ["earlyRepayment.oneOffPayments.0.id", 0],
        ["earlyRepayment.oneOffPayments.0.id", 1.5],
        ["earlyRepayment.oneOffPayments.0.id", "1"],
        ["earlyRepayment.oneOffPayments.1.id", 1],
        ["earlyRepayment.oneOffPayments", {}],
        ["earlyRepayment.oneOffPayments.0", null],
    ])("ignores all the inputs when “%s” is %j", (path, value) => {
        expect(parseInputs(breakValue(path, value))).toBeNull();
    });

    it("ignores a number too large to be finite", () => {
        const text = serializeInputs(buildInputs()).replace('"price":200000', '"price":1e999');

        expect(parseInputs(text)).toBeNull();
    });

    it("keeps the durations of 1 and 25 years", () => {
        expect(parseInputs(breakValue("form.durationYears", 1))?.form.durationYears).toBe(1);
        expect(parseInputs(breakValue("form.durationYears", 25))?.form.durationYears).toBe(25);
    });
});

describe("haveSameValues", () => {
    it("finds the same inputs in two copies of them", () => {
        expect(haveSameValues(buildInputs(), buildInputs())).toBe(true);
    });

    it("does not tell a number from its text: a field can give one back for the other without an entry", () => {
        const first = getInitialInputs(TODAY);
        const second = getInitialInputs(TODAY);
        second.form.monthlyIncome = "2600";
        second.form.interestRate = "3.8";
        second.earlyRepayment.firstYear = "2026";

        expect(haveSameValues(first, second)).toBe(true);
        expect(haveSameValues(second, first)).toBe(true);
    });

    it.each<[string, (inputs: Inputs) => void]>([
        ["another number", (inputs) => (inputs.form.monthlyIncome = 2601)],
        ["another text of a number", (inputs) => (inputs.form.interestRate = "3.80")],
        ["an emptied field whose value was 0", (inputs) => (inputs.form.applicationFee = "")],
        ["another choice", (inputs) => (inputs.form.inputMode = "installment")],
        ["another duration", (inputs) => (inputs.form.durationYears = 24)],
        ["another cell of the card", (inputs) => (inputs.purchaseSelection = { row: "first", column: 25 })],
        ["a change of a field that followed a calculation", (inputs) => (inputs.earlyRepayment.increaseStart = "")],
        ["one more payment", (inputs) => inputs.earlyRepayment.oneOffPayments.push(buildInputs().earlyRepayment.oneOffPayments[0])],
    ])("finds %s", (_, change) => {
        const changed = getInitialInputs(TODAY);
        change(changed);

        expect(haveSameValues(getInitialInputs(TODAY), changed)).toBe(false);
        expect(haveSameValues(changed, getInitialInputs(TODAY))).toBe(false);
    });
});
