import { DEBT_TO_INCOME_LIMIT } from "./loan";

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

// The value of a number field. Undefined means an empty field, or a text that is not a number yet, as a minus sign alone.
export const numberFromInput = (value: unknown): number | undefined => {
    if (value === "" || value === null || value === undefined) return undefined;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : undefined;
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

const plainFormat = (fractionDigits: number) =>
    new Intl.NumberFormat("fr-FR", { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits });

const plainWithCents = plainFormat(2);
const plainWhole = plainFormat(0);

// Floating-point arithmetic can leave 910.3849999999999 for an exact 910.385, which would show one cent less.
// Six decimals are far below a cent, so only that residue disappears.
export const removeResidue = (value: number): number => Number(value.toFixed(6));

// Amounts that carry cents: monthly installments and the amortization table.
export const formatCurrency = (value: number): string => euroWithCents.format(removeResidue(value));

// An amount without its unit, for a narrow cell: the unit is in the caption.
export const formatPlainAmount = (value: number, fractionDigits: 0 | 2): string =>
    (fractionDigits === 0 ? plainWhole : plainWithCents).format(removeResidue(value));

// Totals: no cents, rounded to the nearest euro.
export const formatWholeCurrency = (value: number): string => euroWhole.format(removeResidue(value));

// The lower euro, without the floating-point residue that would give one euro less.
export const floorToEuro = (value: number): number => Math.floor(removeResidue(value));

// Borrowing capacity: the lower euro, so that the displayed amount never exceeds the 35 % limit.
export const formatFlooredCurrency = (value: number): string => euroWhole.format(floorToEuro(value));

// Required income: the upper euro, so that the displayed amount always keeps the total under the 35 % limit.
export const formatCeiledCurrency = (value: number): string => euroWhole.format(Math.ceil(removeResidue(value)));

// An amount the user typed: cents appear only when there are some. A whole 500 € never becomes 500,00 €, and 500,50 € never becomes 500 €.
export const formatExactCurrency = (value: number): string => {
    const clean = removeResidue(value);
    return (Number.isInteger(clean) ? euroWhole : euroWithCents).format(clean);
};

const rateFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 3 });

// The rate is already a percentage (3.8 for 3.8 %). A no-break space keeps the number and the sign together.
export const formatRate = (value: number): string => `${rateFormat.format(value)}\u00A0%`;

const cardRateFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 3 });

// A rate of the purchase card, as a rate of a bank offer: “3,30 %”.
export const formatCardRate = (value: number): string => `${cardRateFormat.format(value)}\u00A0%`;

export const formatYears = (years: number): string => `${years} ${years === 1 ? "an" : "ans"}`;

const effectiveRateFormat = new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

// An effective rate comes as a fraction (0.0462 for 4.62 %), with two decimals.
export const formatEffectiveRate = (value: number): string => effectiveRateFormat.format(value);

const debtRatioFormat = new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

// The debt ratio comes as a fraction (0.397582 for 39.8 %), with one decimal, rounded to the nearest.
// The rounding never contradicts the verdict: above the limit it shows at least 35,1 %, under the limit at most 35,0 %.
export const formatDebtRatio = (debtRatio: number, isOverLimit: boolean): string => {
    const limitTenths = Math.round(DEBT_TO_INCOME_LIMIT * 1000);
    const tenths = Math.round(removeResidue(debtRatio * 1000));
    const shown = isOverLimit ? Math.max(tenths, limitTenths + 1) : Math.min(tenths, limitTenths);
    return debtRatioFormat.format(shown / 1000);
};

// A duration in months, said in years and months: “18 ans et 6 mois”.
export const formatDuration = (months: number): string => {
    const years = Math.floor(months / 12);
    const rest = months % 12;
    return [years > 0 ? formatYears(years) : null, rest > 0 ? `${rest} mois` : null].filter((part) => part !== null).join(" et ");
};
