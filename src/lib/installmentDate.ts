import { isValidFirstYear } from "./earlyRepayment";

// The month and the year of the first installment. The month goes from 1 to 12.
export type FirstInstallment = { month: number; year: number };

// UTC, so that the time zone of the browser never moves a date to the month before.
const monthFormat = new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

export const MONTH_NAMES: string[] = Array.from({ length: 12 }, (_, month) => monthFormat.format(Date.UTC(2000, month, 1)));

// Without the month or the year, or with a year in error, the screen shows no date.
export const readFirstInstallment = (month: number | undefined, year: number | undefined): FirstInstallment | undefined =>
    month === undefined || year === undefined || !isValidFirstYear(year) ? undefined : { month, year };

// The month of an installment, as “janvier 2032”. The first installment has the number 1.
export const formatInstallmentDate = ({ month, year }: FirstInstallment, installmentNumber: number): string =>
    dateFormat.format(Date.UTC(year, month - 1 + installmentNumber - 1, 1));
