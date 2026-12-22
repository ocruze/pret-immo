import { VisuallyHidden } from "@mantine/core";
import { useId } from "react";

import classes from "./SegmentedRadio.module.css";

type SegmentedRadioProps<Value extends string> = {
    legend: string;
    // The legend is then for screen readers only: the options say what the choice is.
    isLegendHidden?: boolean;
    options: { value: Value; label: string }[];
    value: Value;
    onChange: (value: Value) => void;
};

// A choice between a few options, in one segmented bar. The options are native radio buttons in a group with a legend.
export default function SegmentedRadio<Value extends string>({ legend, isLegendHidden = false, options, value, onChange }: SegmentedRadioProps<Value>) {
    const name = useId();

    return (
        <fieldset className={classes.group}>
            {isLegendHidden ? <VisuallyHidden component="legend">{legend}</VisuallyHidden> : <legend className={classes.legend}>{legend}</legend>}
            <div className={classes.bar}>
                {options.map((option) => (
                    <label key={option.value} htmlFor={`${name}-${option.value}`} className={classes.option} data-checked={option.value === value || undefined}>
                        <input
                            id={`${name}-${option.value}`}
                            type="radio"
                            name={name}
                            value={option.value}
                            checked={option.value === value}
                            onChange={() => onChange(option.value)}
                        />
                        {option.label}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
