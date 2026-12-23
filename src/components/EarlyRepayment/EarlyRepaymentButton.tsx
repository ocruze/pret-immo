import { Button, Text } from "@mantine/core";

import classes from "./EarlyRepayment.module.css";

const HELP_ID = "early-repayment-help";

type EarlyRepaymentButtonProps = {
    // “Avec votre prêt de 176 064 € sur 25 ans à 3,8 %.”
    help: string;
    onOpen: () => void;
};

// The way to the screen of the early repayment, under the card of the result.
export default function EarlyRepaymentButton({ help, onOpen }: EarlyRepaymentButtonProps) {
    return (
        <div className={classes.open}>
            <Button classNames={{ root: classes.openButton, label: classes.openLabel }} aria-describedby={HELP_ID} onClick={onOpen}>
                Simuler des remboursements anticipés
            </Button>
            <Text id={HELP_ID} size="sm" c="dimmed">
                {help}
            </Text>
        </div>
    );
}
