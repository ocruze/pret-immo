import { Anchor, Button, Text } from "@mantine/core";
import { useRef } from "react";

import { RESET_MESSAGE } from "./useResetInputs";

import classes from "./ResetInputs.module.css";

type ResetInputsProps = {
    // The inputs are those that the reset gave.
    isReset: boolean;
    onReset: () => void;
    onUndo: () => void;
};

// At the end of the form: brings all the inputs back to their values of a first visit.
export default function ResetInputs({ isReset, onReset, onUndo }: ResetInputsProps) {
    const button = useRef<HTMLButtonElement>(null);

    const undo = () => {
        // The link leaves the page: the button takes the focus.
        button.current?.focus();
        onUndo();
    };

    return (
        <div className={classes.reset}>
            <Button ref={button} variant="outline" color="red" type="button" onClick={onReset}>
                Réinitialiser
            </Button>
            {isReset && (
                <div className={classes.done}>
                    <Text span>{RESET_MESSAGE}</Text>
                    <Anchor component="button" type="button" fw={600} className={classes.undo} onClick={undo}>
                        Annuler
                    </Anchor>
                </div>
            )}
        </div>
    );
}
