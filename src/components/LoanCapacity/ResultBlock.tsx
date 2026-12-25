import { Title } from "@mantine/core";
import type { ReactNode } from "react";

import classes from "./LoanCapacity.module.css";

// A block of a result panel: its title, then its content.
export default function ResultBlock({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className={classes.block}>
            <Title order={3} className={classes.blockTitle}>
                {title}
            </Title>
            {children}
        </div>
    );
}
