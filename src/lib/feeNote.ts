import { doFeesReachPrincipal } from "./loan";

// Why the effective rates are missing: the fees reach the principal. Null otherwise.
// The rates ignore how the guarantee is paid: the sum of the fees counts.
export const describeMissingRates = (params: { principal: number; principalName: string; applicationFee: number; guaranteeFee: number }): string | null => {
    const { principal, principalName, applicationFee, guaranteeFee } = params;
    if (!doFeesReachPrincipal(principal, applicationFee + guaranteeFee)) return null;
    return `Les frais atteignent ou dépassent ${principalName} : le TAEG et le taux effectif hors assurance ne sont pas calculables.`;
};

// The sentence under the chart: where the fees are. Null without fees.
export const describeFees = (params: { applicationFee: number; guaranteeFee: number; isGuaranteeFinanced: boolean }): string | null => {
    const { applicationFee, guaranteeFee, isGuaranteeFinanced } = params;
    const hasApplicationFee = applicationFee > 0;
    const hasGuaranteeFee = guaranteeFee > 0;
    if (!hasApplicationFee && !hasGuaranteeFee) return null;

    const financedGuarantee = "Les frais de garantie, payés avec le prêt, sont dans le capital.";
    if (hasGuaranteeFee && isGuaranteeFinanced) return hasApplicationFee ? `Sans les frais de dossier et de courtage. ${financedGuarantee}` : financedGuarantee;
    if (hasGuaranteeFee) return hasApplicationFee ? "Sans les frais de dossier, de courtage ni de garantie." : "Sans les frais de garantie, payés comptant.";
    return "Sans les frais de dossier et de courtage.";
};
