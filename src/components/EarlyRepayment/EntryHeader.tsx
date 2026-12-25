import { Text, Title } from "@mantine/core";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import classes from "./EarlyRepayment.module.css";

type EntryHeaderProps = {
    // When the money is paid.
    frequency: string;
    title: string;
    help: string;
};

// The top of a block of the entries: when the money is paid, what it is called, and what it is.
export default function EntryHeader({ frequency, title, help }: EntryHeaderProps) {
    return (
        <div className={classes.entryHeader}>
            <span className={classes.frequency}>{frequency}</span>
            <Title order={3} className={zones.blockTitle}>
                {title}
            </Title>
            <Text>{help}</Text>
        </div>
    );
}
