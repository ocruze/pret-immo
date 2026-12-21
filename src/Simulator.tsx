// `Shell` comes first: it loads the styles of Mantine, and the styles of the components must win.
import { Shell } from "./components/Shell/Shell";

import { useEffect } from "react";

import LoanCapacity from "./components/LoanCapacity/LoanCapacity";
import { useObjective } from "./useObjective";

// The title of the tab follows the objective. The capacity keeps the title of index.html, read before any change.
const CAPACITY_TAB_TITLE = document.title;
const AMOUNT_TAB_TITLE = "Pouvez-vous emprunter ce montant\u00A0? – Prêt immo";

// The objective is here, above the shell: the header shows it and the simulator follows it.
export default function Simulator() {
    const [objective, selectObjective] = useObjective();

    useEffect(() => {
        document.title = objective === "amount" ? AMOUNT_TAB_TITLE : CAPACITY_TAB_TITLE;
    }, [objective]);

    return (
        <Shell objective={objective} onObjectiveSelect={selectObjective}>
            <LoanCapacity objective={objective} />
        </Shell>
    );
}
