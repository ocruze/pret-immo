import { doFeesReachPrincipal } from "./loan";

// The sentence under the chart: where the fees are, or why the effective rates are missing. Null without fees.
// The principal name is the words of the screen for that amount: “la capacité d’emprunt” or “le capital à emprunter”.
export const describeFees = (
    params: { applicationFee: number; guaranteeFee: number; isGuaranteeFinanced: boolean; principal: number },
    principalName: string
): string | null => {
    const { applicationFee, guaranteeFee, isGuaranteeFinanced, principal } = params;
    const hasApplicationFee = applicationFee > 0;
    const hasGuaranteeFee = guaranteeFee > 0;
    if (!hasApplicationFee && !hasGuaranteeFee) return null;

    // The rates ignore how the guarantee is paid: the sum of the fees counts.
    if (doFeesReachPrincipal(principal, applicationFee + guaranteeFee)) {
        return `Les frais atteignent ou dépassent ${principalName} : le TAEG et le taux effectif hors assurance ne sont pas calculables.`;
    }

    const financedGuarantee = "Les frais de garantie, payés avec le prêt, sont dans le capital.";
    if (hasGuaranteeFee && isGuaranteeFinanced) return hasApplicationFee ? `Sans les frais de dossier et de courtage. ${financedGuarantee}` : financedGuarantee;
    if (hasGuaranteeFee) return hasApplicationFee ? "Sans les frais de dossier, de courtage ni de garantie." : "Sans les frais de garantie, payés comptant.";
    return "Sans les frais de dossier et de courtage.";
};
