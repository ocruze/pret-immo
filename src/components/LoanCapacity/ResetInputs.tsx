import { Button, Text } from "@mantine/core";
import { useRef } from "react";

import { RESET_MESSAGE } from "./useResetInputs";

import classes from "./ResetInputs.module.css";

type ResetInputsProps = {
    // The inputs are those that the reset gave.
    isReset: boolean;
    isSentenceShown: boolean;
    onReset: () => void;
    onUndo: () => void;
};

// At the end of the form: brings all the inputs back to their values of a first visit.
export default function ResetInputs({ isReset, isSentenceShown, onReset, onUndo }: ResetInputsProps) {
    const button = useRef<HTMLButtonElement>(null);

    const undo = () => {
        // This button leaves the page: the other one takes the focus.
        button.current?.focus();
        onUndo();
    };

    return (
        <div className={classes.reset}>
            <div className={classes.buttons}>
                <Button ref={button} variant="outline" color="red" type="button" onClick={onReset}>
                    Réinitialiser
                </Button>
                {isReset && (
                    <Button variant="outline" type="button" onClick={undo}>
                        Revenir en arrière
                    </Button>
                )}
            </div>
            {isSentenceShown && <Text span>{RESET_MESSAGE}</Text>}
        </div>
    );
}
