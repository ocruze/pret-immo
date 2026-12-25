import { doFeesReachPrincipal } from "./loan";

// Why the effective rates are missing: the fees reach the principal. Null otherwise.
// The rates ignore how the guarantee is paid: the sum of the fees counts.
export const describeMissingRates = (params: { principal: number; principalName: string; applicationFee: number; guaranteeFee: number }): string | null => {
    const { principal, principalName, applicationFee, guaranteeFee } = params;
    if (!doFeesReachPrincipal(principal, applicationFee + guaranteeFee)) return null;
    return `Les frais atteignent ou dépassent ${principalName} : le TAEG et le taux effectif hors assurance ne sont pas calculables.`;
};
