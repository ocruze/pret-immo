import { Text, Title } from "@mantine/core";

import type { buildLoanCost } from "../../lib/loanDetail";
import SummaryList from "./SummaryList";

import classes from "./LoanCapacity.module.css";

// What the loan of the result costs, the same on both screens of the answer.
export default function LoanCostBlock({ cost }: { cost: ReturnType<typeof buildLoanCost> }) {
    return (
        <div className={classes.block}>
            <Title order={3} className={classes.blockTitle}>
                Ce que ce prêt coûte
            </Title>
            <SummaryList rows={cost.rows} />
            {cost.warning !== null && (
                <Text size="sm" c="dimmed">
                    {cost.warning}
                </Text>
            )}
        </div>
    );
}
