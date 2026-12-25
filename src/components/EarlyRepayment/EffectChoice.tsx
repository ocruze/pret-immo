import type { OneOffPaymentEffect } from "../../lib/earlyRepayment";
import ChoiceTiles from "../ChoiceTiles/ChoiceTiles";

const EFFECTS: { value: OneOffPaymentEffect; label: string; help: string }[] = [
    { value: "shorten", label: "Finir plus tôt", help: "Même mensualité, prêt plus court." },
    { value: "reduceInstallment", label: "Payer moins chaque mois", help: "Mensualité plus basse, même date de fin." },
];

type EffectChoiceProps = {
    value: OneOffPaymentEffect;
    onChange: (effect: OneOffPaymentEffect) => void;
};

// What the payment changes.
export default function EffectChoice({ value, onChange }: EffectChoiceProps) {
    return <ChoiceTiles legend="Après ce versement" options={EFFECTS} value={value} onChange={onChange} />;
}
