// Reads the first number in a pasted text. Returns undefined when there is none.
// A sign is kept, so that the validation can show a "negative" error.
export const parseFrenchNumber = (text: string): number | undefined => {
    // A space belongs to the number only before a group of three digits. Spreadsheet cells are separated by a tab or a line break.
    const match = /([-\u2212])?\s*([.,]?\d(?:[\d.,]|(?<=\d)[ \u00A0\u2009\u202F](?=\d{3}(?!\d)))*)/.exec(text);
    if (!match) return undefined;

    // A separator at the end is the punctuation of the sentence.
    const digits = match[2].replace(/[^\d.,]/g, "").replace(/[.,]+$/, "");
    // The last separator is the decimal one, unless it is repeated (thousands).
    const last = Math.max(digits.lastIndexOf("."), digits.lastIndexOf(","));
    const hasDecimals = last >= 0 && digits.indexOf(digits[last]) === last;
    const whole = (hasDecimals ? digits.slice(0, last) : digits).replace(/[.,]/g, "");
    const decimals = hasDecimals ? digits.slice(last + 1) : "";

    return (match[1] ? -1 : 1) * Number(`${whole}.${decimals}`);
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
