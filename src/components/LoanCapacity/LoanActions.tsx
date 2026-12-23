import { Button } from "@mantine/core";
import { IconArrowRight } from "@tabler/icons-react";

import type { LoanView } from "../../lib/objective";

import classes from "./LoanActions.module.css";

type LoanActionsProps = {
    onOpenView: (view: LoanView) => void;
    // Null when the card of the purchase cannot show the loan, and under this card.
    onCompare: (() => void) | null;
};

// Where to go from a loan, of a result or of a setting of the purchase: its two views in detail, then the card of the purchase.
export default function LoanActions({ onOpenView, onCompare }: LoanActionsProps) {
    const outline = { root: `${classes.button} ${classes.outline}`, label: classes.label };

    return (
        <div className={classes.actions}>
            <div className={classes.views}>
                <Button
                    size="md"
                    classNames={{ root: classes.button, label: classes.label }}
                    rightSection={<IconArrowRight size={18} aria-hidden="true" />}
                    onClick={() => onOpenView("costs")}
                >
                    Voir ce prêt en détail
                </Button>
                <Button size="md" variant="outline" classNames={outline} onClick={() => onOpenView("earlyRepayment")}>
                    Simuler des remboursements anticipés
                </Button>
            </div>
            {onCompare !== null && (
                <Button size="md" variant="outline" classNames={outline} onClick={onCompare}>
                    Comparer avec un autre apport ou une autre durée
                </Button>
            )}
        </div>
    );
}
