import { useId } from "react";

import type { OneOffPaymentEffect } from "../../lib/earlyRepayment";

import classes from "./EarlyRepayment.module.css";

const EFFECTS: { value: OneOffPaymentEffect; title: string; help: string }[] = [
    { value: "shorten", title: "Finir plus tôt", help: "Même mensualité, prêt plus court." },
    { value: "reduceInstallment", title: "Payer moins chaque mois", help: "Mensualité plus basse, même date de fin." },
];

type EffectChoiceProps = {
    value: OneOffPaymentEffect;
    onChange: (effect: OneOffPaymentEffect) => void;
};

// What the payment changes, as two native radio buttons, each with its explanation.
export default function EffectChoice({ value, onChange }: EffectChoiceProps) {
    const name = useId();

    return (
        <fieldset className={classes.effects}>
            <legend className={classes.legend}>Après ce versement</legend>
            <div className={classes.effectOptions}>
                {EFFECTS.map((effect) => {
                    const id = `${name}-${effect.value}`;
                    return (
                        <label key={effect.value} htmlFor={id} className={classes.effect} data-checked={effect.value === value || undefined}>
                            <input
                                id={id}
                                type="radio"
                                name={name}
                                value={effect.value}
                                checked={effect.value === value}
                                onChange={() => onChange(effect.value)}
                                aria-labelledby={`${id}-title`}
                                aria-describedby={`${id}-help`}
                            />
                            <span className={classes.effectText}>
                                <span id={`${id}-title`} className={classes.effectTitle}>
                                    {effect.title}
                                </span>
                                <span id={`${id}-help`} className={classes.effectHelp}>
                                    {effect.help}
                                </span>
                            </span>
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}
