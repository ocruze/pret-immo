import { useState } from "react";

import { getInitialInputs, haveSameValues, type Inputs } from "../../lib/savedInputs";

export const RESET_MESSAGE = "Toutes les saisies sont réinitialisées.";

// The inputs of before the click of the reset, and those that it gave.
type Reset = { before: Inputs; after: Inputs };

// The reset of all the inputs, and the way back. It is not kept for a reload of the page.
export function useResetInputs(inputs: Inputs, replaceInputs: (inputs: Inputs) => void) {
    const [reset, setReset] = useState<Reset | null>(null);
    // Whatever changes an input ends the reset, during the render: it does not come back with the same values.
    if (reset !== null && !haveSameValues(inputs, reset.after)) setReset(null);

    const resetInputs = () => {
        const after = getInitialInputs(new Date());
        // A second click keeps the inputs of before the first one: the way back leads to them.
        setReset({ before: reset?.before ?? inputs, after });
        replaceInputs(after);
    };

    const undoReset = () => {
        if (reset === null) return;
        setReset(null);
        replaceInputs(reset.before);
    };

    return { isReset: reset !== null, resetInputs, undoReset };
}
