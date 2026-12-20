import { doFeesReachPrincipal } from "./loan";

// The sentence under the chart: where the fees are, or why the effective rates are missing. Null without fees.
export const describeFees = (params: { applicationFee: number; guaranteeFee: number; isGuaranteeFinanced: boolean; principal: number }): string | null => {
    const { applicationFee, guaranteeFee, isGuaranteeFinanced, principal } = params;
    const hasApplicationFee = applicationFee > 0;
    const hasGuaranteeFee = guaranteeFee > 0;
    if (!hasApplicationFee && !hasGuaranteeFee) return null;

    // The rates ignore how the guarantee is paid: the sum of the fees counts.
    if (doFeesReachPrincipal(principal, applicationFee + guaranteeFee)) {
        return "Les frais atteignent ou dépassent la capacité d’emprunt : le TAEG et le taux effectif hors assurance ne sont pas calculables.";
    }

    const financedGuarantee = "Les frais de garantie, payés avec le prêt, sont dans le capital.";
    if (hasGuaranteeFee && isGuaranteeFinanced) return hasApplicationFee ? `Sans les frais de dossier. ${financedGuarantee}` : financedGuarantee;
    if (hasGuaranteeFee) return hasApplicationFee ? "Sans les frais de dossier ni de garantie." : "Sans les frais de garantie, payés comptant.";
    return "Sans les frais de dossier.";
};
