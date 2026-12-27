import { NumberInput, VisuallyHidden, type NumberInputProps } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import type { ClipboardEvent, DragEvent, InputEvent, KeyboardEvent } from "react";

import { parseFrenchNumber } from "../../lib/number";
import Warning from "../Warning/Warning";

import classes from "./FrenchNumberInput.module.css";

const inputFormat = new Intl.NumberFormat("fr-FR", { useGrouping: false, maximumFractionDigits: 20 });

// A native edit keeps the selection, the caret and the undo history, unlike a change of the React state.
const insertNumber = (text: string) => {
    const value = parseFrenchNumber(text);
    // oxlint-disable-next-line typescript/no-deprecated -- no replacement keeps the undo history
    if (value !== undefined) document.execCommand("insertText", false, inputFormat.format(value));
};

type FrenchNumberInputProps = NumberInputProps & {
    // Shown at the right, inside the frame: "€", "€ par mois", "% par an". A number without unit, as a rank, has none.
    unit?: string;
    // A value to check, which does not stop the calculation: between the field and its help.
    warning?: string;
};

// Number field for French users. NumberInput handles the typed keys, but it removes the dot of an inserted "3.8".
// The unit and the warning are read through the description, which is the only list of ids that Mantine lets through to `aria-describedby`.
// The visible unit is hidden from screen readers: they would read it twice.
export default function FrenchNumberInput({ unit, warning, description, error, ...props }: FrenchNumberInputProps) {
    // NumberInput inserts the pasted text too. Stop the event before it, or the number is inserted twice.
    const handlePasteCapture = (event: ClipboardEvent<HTMLInputElement>) => {
        event.stopPropagation();
        // Without text, there is nothing to insert: leave the event to the browser.
        const text = event.nativeEvent.clipboardData?.getData("text");
        if (!text) return;
        event.preventDefault();
        insertNumber(text);
    };

    // A dropped number replaces the whole value.
    const handleDrop = (event: DragEvent<HTMLInputElement>) => {
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.select();
        insertNumber(event.dataTransfer.getData("text"));
    };

    // Mobile keyboards insert a clipboard suggestion as one block, without a paste event.
    const handleBeforeInput = (event: InputEvent<HTMLInputElement>) => {
        if (event.data.length < 2 || !event.data.includes(".")) return;
        event.preventDefault();
        insertNumber(event.data);
    };

    // NumberInput changes the value with Page Up and Page Down. Keep these keys to scroll the page.
    const handleKeyDownCapture = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "PageUp" || event.key === "PageDown") event.stopPropagation();
    };

    const help =
        warning === undefined ? (
            description
        ) : (
            <>
                <Warning>{warning}</Warning>
                {description}
            </>
        );

    return (
        <NumberInput
            decimalSeparator=","
            // Mantine stores strings like "3." or "3.50" with a dot while the user types.
            valueIsNumericString
            hideControls
            // The error comes right under the field, then the help.
            inputWrapperOrder={["label", "input", "error", "description"]}
            rightSection={unit === undefined ? undefined : <span aria-hidden="true">{unit}</span>}
            rightSectionPointerEvents="none"
            rightSectionWidth={unit === undefined ? undefined : `${unit.length * 0.55 + 1.25}rem`}
            classNames={{ label: classes.label, input: classes.input, section: classes.unit, error: classes.error }}
            description={
                unit === undefined ? (
                    help
                ) : (
                    <>
                        <VisuallyHidden component="span">{unit}. </VisuallyHidden>
                        {help}
                    </>
                )
            }
            // “true” marks the field in error without a message under it: the message is elsewhere.
            error={
                typeof error === "boolean" ? (
                    error
                ) : error ? (
                    <>
                        <IconAlertCircle size={20} aria-hidden="true" />
                        <span>{error}</span>
                    </>
                ) : undefined
            }
            {...props}
            onPasteCapture={handlePasteCapture}
            onKeyDownCapture={handleKeyDownCapture}
            onDrop={handleDrop}
            onBeforeInput={handleBeforeInput}
        />
    );
}
