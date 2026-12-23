import { Button, Text } from "@mantine/core";
import { useId, type ReactNode } from "react";

import classes from "./ButtonWithHelp.module.css";

type ButtonWithHelpProps = {
    // “Avec votre prêt de 176 064 € sur 25 ans à 3,8 %.”
    help: string;
    icon?: ReactNode;
    onClick: () => void;
    children: string;
};

// The way from a result to another screen: a button, and under it what this screen starts from.
export default function ButtonWithHelp({ help, icon, onClick, children }: ButtonWithHelpProps) {
    const helpId = useId();

    return (
        <div className={classes.root}>
            <Button rightSection={icon} classNames={{ root: classes.button, label: classes.label }} aria-describedby={helpId} onClick={onClick}>
                {children}
            </Button>
            <Text id={helpId} size="sm" c="dimmed">
                {help}
            </Text>
        </div>
    );
}
