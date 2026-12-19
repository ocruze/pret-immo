// Reads the first number in a text typed or pasted by a French user. Returns undefined when there is none.
// A sign is kept, so that the validation can show a "negative" error.
export const parseFrenchNumber = (text: string): number | undefined => {
    // Intl uses no-break spaces (U+00A0, U+202F) as thousands separators. \s matches them.
    const match = /([-\u2212])?\s*([.,]?\d[\d\s.,]*)/.exec(text);
    if (!match) return undefined;

    const sign = match[1] ? -1 : 1;
    const digits = match[2].replace(/\s/g, "");
    const dots = digits.split(".").length - 1;
    const commas = digits.split(",").length - 1;

    let normalized: string;
    if (dots > 0 && commas > 0) {
        // Both separators: the last one is the decimal separator.
        const decimal = digits.lastIndexOf(".") > digits.lastIndexOf(",") ? "." : ",";
        const thousands = decimal === "." ? "," : ".";
        normalized = digits.split(thousands).join("").replace(decimal, ".");
    } else if (dots + commas > 1) {
        // The same separator repeated: thousands separator.
        normalized = digits.replace(/[.,]/g, "");
    } else {
        // A single separator: decimal separator.
        normalized = digits.replace(",", ".");
    }

    const value = Number(normalized.replace(/[.]$/, ""));
    return Number.isNaN(value) ? undefined : sign * value;
};

const euroFormat = (fractionDigits: number) =>
    new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
    });

const euroWithCents = euroFormat(2);
const euroWhole = euroFormat(0);

// Amounts that carry cents: monthly installments and the amortization table.
export const formatCurrency = (value: number): string => euroWithCents.format(value);

// Totals: no cents, rounded to the nearest euro.
export const formatWholeCurrency = (value: number): string => euroWhole.format(value);

// Floating-point arithmetic can leave a value like 10919.999999999998 for an exact 10 920.
// This tolerance is far below a cent, so it only absorbs that residue.
const FLOOR_TOLERANCE = 1e-6;

// Borrowing capacity: the lower euro, so that the displayed amount never exceeds the 35 % limit.
export const formatFlooredCurrency = (value: number): string => euroWhole.format(Math.floor(value + FLOOR_TOLERANCE));

const rateFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 3 });

// The rate is already a percentage (3.8 for 3.8 %). A no-break space keeps the number and the sign together.
export const formatRate = (value: number): string => `${rateFormat.format(value)}\u00A0%`;

export const formatYears = (years: number): string => `${years} ${years === 1 ? "an" : "ans"}`;
