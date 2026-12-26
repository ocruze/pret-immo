import { useEffect, useState, type InputEvent } from "react";

import { getInitialInputs, haveSameValues, type Inputs } from "../../lib/savedInputs";

export const RESET_MESSAGE = "Toutes les saisies sont réinitialisées.";

// Long enough to read the sentence twice.
const SENTENCE_DURATION_MS = 6000;

// The inputs of before the click of the reset, and those that it gave.
type Reset = { before: Inputs; after: Inputs };

// The reset of all the inputs, and the way back. It is not kept for a reload of the page.
export function useResetInputs(inputs: Inputs, replaceInputs: (inputs: Inputs) => void) {
    const [reset, setReset] = useState<Reset | null>(null);
    // Whatever changes an input ends the reset, during the render: it does not come back with the same values.
    if (reset !== null && !haveSameValues(inputs, reset.after)) setReset(null);

    // The sentence only confirms the click: it leaves before the way back, which has no time limit.
    const [isSentenceShown, setIsSentenceShown] = useState(false);
    useEffect(() => {
        if (reset === null) return;
        const timer = setTimeout(() => setIsSentenceShown(false), SENTENCE_DURATION_MS);
        return () => clearTimeout(timer);
    }, [reset]);

    const resetInputs = () => {
        const after = getInitialInputs(new Date());
        // Nothing to reset: a second click shows nothing and keeps the way back.
        if (haveSameValues(inputs, after)) return;
        setReset({ before: inputs, after });
        setIsSentenceShown(true);
        replaceInputs(after);
    };

    const undoReset = () => {
        if (reset === null) return;
        setReset(null);
        replaceInputs(reset.before);
    };

    // The same value typed over itself changes nothing in the inputs, but it is an entry. Every text field of the page is an input.
    const endResetOnTyping = ({ target }: InputEvent<HTMLElement>) => {
        if (target instanceof HTMLInputElement && target.type === "text") setReset(null);
    };

    return { isReset: reset !== null, isSentenceShown: reset !== null && isSentenceShown, resetInputs, undoReset, endResetOnTyping };
}
