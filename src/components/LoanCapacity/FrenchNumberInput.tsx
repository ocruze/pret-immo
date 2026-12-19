import { NumberInput, type NumberInputProps } from "@mantine/core";
import type { ClipboardEvent, DragEvent, InputEvent, KeyboardEvent } from "react";

import { parseFrenchNumber } from "../../lib/number";

const inputFormat = new Intl.NumberFormat("fr-FR", { useGrouping: false, maximumFractionDigits: 20 });

// A native edit keeps the selection, the caret and the undo history, unlike a change of the React state.
const insertNumber = (text: string) => {
    const value = parseFrenchNumber(text);
    // oxlint-disable-next-line typescript/no-deprecated -- no replacement keeps the undo history
    if (value !== undefined) document.execCommand("insertText", false, inputFormat.format(value));
};

// Number field for French users. NumberInput handles the typed keys, but it removes the dot of an inserted "3.8".
export default function FrenchNumberInput(props: NumberInputProps) {
    // NumberInput inserts the pasted text too. Stop the event before it, or the number is inserted twice.
    const handlePasteCapture = (event: ClipboardEvent<HTMLInputElement>) => {
        event.preventDefault();
        event.stopPropagation();
        insertNumber(event.clipboardData.getData("text"));
    };

    // A dropped number replaces the whole value.
    const handleDrop = (event: DragEvent<HTMLInputElement>) => {
        event.preventDefault();
        // A disabled field cannot take the focus: the edit would go to another field.
        if (props.disabled) return;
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

    return (
        <NumberInput
            decimalSeparator=","
            // Mantine stores strings like "3." or "3.50" with a dot while the user types.
            valueIsNumericString
            {...props}
            onPasteCapture={handlePasteCapture}
            onKeyDownCapture={handleKeyDownCapture}
            onDrop={handleDrop}
            onBeforeInput={handleBeforeInput}
        />
    );
}
