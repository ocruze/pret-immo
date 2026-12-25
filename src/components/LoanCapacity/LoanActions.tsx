import { Button } from "@mantine/core";
import { IconArrowRight } from "@tabler/icons-react";

import classes from "./LoanActions.module.css";

type LoanActionsProps = {
    onOpenDetail: (screen: "detail" | "simulation") => void;
    // Null when the card of the purchase cannot show the loan, and under this card.
    onCompare: (() => void) | null;
};

// Where to go from a loan, of a result or of a setting of the purchase: its detail, without or with the simulation, then the card of the purchase.
export default function LoanActions({ onOpenDetail, onCompare }: LoanActionsProps) {
    return (
        <div className={classes.actions}>
            <div className={classes.detailButtons}>
                <Button rightSection={<IconArrowRight size={18} aria-hidden="true" />} onClick={() => onOpenDetail("detail")}>
                    Voir ce prêt en détail
                </Button>
                <Button variant="outline" className={classes.outline} onClick={() => onOpenDetail("simulation")}>
                    Simuler des remboursements anticipés
                </Button>
            </div>
            {onCompare !== null && (
                <Button variant="outline" className={classes.outline} onClick={onCompare}>
                    Comparer avec un autre apport ou une autre durée
                </Button>
            )}
        </div>
    );
}
