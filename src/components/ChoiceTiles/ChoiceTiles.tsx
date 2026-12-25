import { IconCheck } from "@tabler/icons-react";
import { useId } from "react";

import classes from "./ChoiceTiles.module.css";

type ChoiceTilesProps<Value extends string> = {
    legend: string;
    // With a help, the tile is named after its label only, and the help describes it.
    options: { value: Value; label: string; help?: string }[];
    value: Value;
    onChange: (value: Value) => void;
};

// A choice of the form, which changes the entry or the calculation. Each option is a tile, over a native radio button.
export default function ChoiceTiles<Value extends string>({ legend, options, value, onChange }: ChoiceTilesProps<Value>) {
    const name = useId();

    return (
        <fieldset className={classes.group}>
            <legend className={classes.legend}>{legend}</legend>
            <div className={classes.tiles} data-with-help={options.some((option) => option.help !== undefined) || undefined}>
                {options.map((option) => {
                    const id = `${name}-${option.value}`;
                    const hasHelp = option.help !== undefined;
                    return (
                        <label key={option.value} htmlFor={id} className={classes.tile}>
                            <input
                                id={id}
                                type="radio"
                                name={name}
                                value={option.value}
                                checked={option.value === value}
                                onChange={() => onChange(option.value)}
                                aria-labelledby={hasHelp ? `${id}-label` : undefined}
                                aria-describedby={hasHelp ? `${id}-help` : undefined}
                            />
                            <span className={classes.circle}>
                                <IconCheck size={13} stroke={4} aria-hidden="true" />
                            </span>
                            <span className={classes.text}>
                                <span id={`${id}-label`}>{option.label}</span>
                                {hasHelp && (
                                    <span id={`${id}-help`} className={classes.help}>
                                        {option.help}
                                    </span>
                                )}
                            </span>
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}
