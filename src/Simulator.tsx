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
const EARLY_REPAYMENT_TAB_TITLE = "Simuler des remboursements anticipés – Prêt immo";

// The objective and its screen are here, above the shell: the header shows the objective and the simulator follows both.
export default function Simulator() {
    const { objective, screen, isFromHistory, select, leaveScreen } = useObjective();

    useEffect(() => {
        document.title = screen === "earlyRepayment" ? EARLY_REPAYMENT_TAB_TITLE : TAB_TITLES[objective];
    }, [objective, screen]);

    return (
        <Shell objective={objective} screen={screen} onObjectiveSelect={select}>
            <LoanCapacity objective={objective} screen={screen} isFromHistory={isFromHistory} onObjectiveSelect={select} onScreenUnavailable={leaveScreen} />
        </Shell>
    );
}
