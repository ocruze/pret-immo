import { hasInsurance, type GuaranteeType, type Insurance } from "./loan";
import { formatCurrency, formatExactCurrency, formatRate } from "./number";

// What a section of the form shows next to its title, when its fields are valid.

export const summarizeInsurance = (insurance: Insurance): string => {
    if (!hasInsurance(insurance)) return "non saisie";
    return insurance.mode === "flat" ? `${formatCurrency(insurance.monthlyPremium)} par mois` : `${formatRate(insurance.annualRate)} par an`;
};

const GUARANTEE_NAMES: Record<GuaranteeType, string> = { none: "aucune", caution: "caution", mortgage: "hypothèque" };

export const summarizeGuarantee = (guaranteeType: GuaranteeType, guaranteeFee: number): string => {
    const name = GUARANTEE_NAMES[guaranteeType];
    return guaranteeType !== "none" && guaranteeFee > 0 ? `${name}, ${formatExactCurrency(guaranteeFee)}` : name;
};
