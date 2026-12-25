import { Text, Title } from "@mantine/core";

import type { buildYourLoan } from "../../lib/loanDetail";
import SummaryList from "./SummaryList";

import classes from "./LoanCapacity.module.css";

// “Votre prêt”, the last block of the result of the three forms.
export default function YourLoanBlock({ yourLoan }: { yourLoan: ReturnType<typeof buildYourLoan> }) {
    return (
        <div className={classes.block}>
            <Title order={3} className={classes.blockTitle}>
                Votre prêt
            </Title>
            <SummaryList rows={yourLoan.rows} />
            {yourLoan.warning !== null && (
                <Text size="sm" c="dimmed">
                    {yourLoan.warning}
                </Text>
            )}
        </div>
    );
}
