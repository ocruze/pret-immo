import { IconAlertCircle } from "@tabler/icons-react";
import type { ReactNode } from "react";

import classes from "./Warning.module.css";

// The message of a value to check: the calculation goes on. Only spans: it also goes in the button of an accordion.
export default function Warning({ children }: { children: ReactNode }) {
    return (
        <span className={classes.warning}>
            <IconAlertCircle size={20} aria-hidden="true" />
            <span>{children}</span>
        </span>
    );
}
