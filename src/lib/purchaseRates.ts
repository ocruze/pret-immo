// Average rates of fixed-rate loans, without insurance, per duration in years. Source and date of the check: docs/reglementation.md.
export const PURCHASE_RATES = {
    month: "2026-11",
    source: "Observatoire Crédit Logement/CSA",
    sourceUrl: "https://lobservatoire.creditlogement.fr/wp-content/uploads/sites/2/2026/12/TDB_L_Observatoire_Credit_Logement_CSA_novembre2026.pdf",
    rates: { 15: 3.44, 20: 3.69, 25: 3.72 },
};

export type PurchaseDuration = keyof typeof PURCHASE_RATES.rates;

// The columns of the card, in screen order.
export const PURCHASE_DURATIONS: PurchaseDuration[] = [15, 20, 25];

const MAX_RATES_AGE_IN_MONTHS = 6;

// Counts in calendar months, whatever the day. The month of the rates is “2026-11”.
export const areRatesStale = (ratesMonth: string, today: Date): boolean => {
    const [year, month] = ratesMonth.split("-").map(Number);
    return (today.getFullYear() - year) * 12 + today.getMonth() + 1 - month > MAX_RATES_AGE_IN_MONTHS;
};

const monthFormat = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

// The month after “taux moyens”: “d’août 2026”, “de mars 2027”.
export const describeRatesMonth = (ratesMonth: string): string => {
    const name = monthFormat.format(new Date(`${ratesMonth}-01T00:00:00Z`));
    return /^[ao]/.test(name) ? `d’${name}` : `de ${name}`;
};
