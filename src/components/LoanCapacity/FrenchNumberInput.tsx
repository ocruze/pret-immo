import { NumberInput, type NumberInputProps } from "@mantine/core";
import type { ClipboardEvent } from "react";

import { parseFrenchNumber } from "../../lib/number";

// Number field for French users. Typing keeps the Mantine behavior. Pasting goes through parseFrenchNumber.
export default function FrenchNumberInput({ onPaste, ...props }: NumberInputProps) {
    const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
        onPaste?.(event);
        // The library cannot tell "1.000,50" from "1.5", so the default paste is always replaced.
        event.preventDefault();
        if (props.disabled || props.readOnly) return;

        const value = parseFrenchNumber(event.clipboardData.getData("text"));
        if (value !== undefined) props.onChange?.(value);
    };

    return (
        <NumberInput
            decimalSeparator=","
            // Mantine stores strings like "3." or "3.50" with a dot while the user types.
            valueIsNumericString
            {...props}
            onPaste={handlePaste}
        />
    );
}
