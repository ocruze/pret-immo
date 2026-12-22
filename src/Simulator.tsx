// `Shell` comes first: it loads the styles of Mantine, and the styles of the components must win.
import { Shell } from "./components/Shell/Shell";

import { useEffect } from "react";

import LoanCapacity from "./components/LoanCapacity/LoanCapacity";
import type { Objective } from "./lib/objective";
import { useObjective } from "./useObjective";

// The title of the tab follows the objective. The capacity keeps the title of index.html, read before any change.
const CAPACITY_TAB_TITLE = document.title;
const TAB_TITLES: Record<Objective, string> = {
    capacity: CAPACITY_TAB_TITLE,
    amount: "Pouvez-vous emprunter ce montant\u00A0? – Prêt immo",
    purchase: "Comment financer votre achat\u00A0? – Prêt immo",
};

// The objective is here, above the shell: the header shows it and the simulator follows it.
export default function Simulator() {
    const [objective, selectObjective] = useObjective();

    useEffect(() => {
        document.title = TAB_TITLES[objective];
    }, [objective]);

    return (
        <Shell objective={objective} onObjectiveSelect={selectObjective}>
            <LoanCapacity objective={objective} onObjectiveSelect={selectObjective} />
        </Shell>
    );
}
