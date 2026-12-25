import { Text, Title } from "@mantine/core";
import { useId } from "react";

import type { simulateEarlyRepayment } from "../../lib/earlyRepayment";
import { buildLoanDetail, type Loan } from "../../lib/loanDetail";
import SummaryList from "../LoanCapacity/SummaryList";
import CostTable from "./CostTable";
import RepaymentBars from "./RepaymentBars";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import classes from "./LoanDetail.module.css";

type LoanCostsProps = {
    loan: Loan;
    // Null without a result of the simulation.
    simulation: ReturnType<typeof simulateEarlyRepayment> | null;
};

// The section of the costs, over the full width: what is repaid, in a bar and a table, then what the loan costs and its rates.
export default function LoanCosts({ loan, simulation }: LoanCostsProps) {
    const titleId = useId();
    const { sentence, bars, repaymentRows, costRows, rateRows, warning } = buildLoanDetail(loan, simulation);
    const isCompared = simulation !== null;

    return (
        <section className={classes.costs} aria-labelledby={titleId}>
            <Title order={2} className={zones.panelTitle} id={titleId}>
                Coûts du prêt
            </Title>
            <Text size="lg" fw={600}>
                {sentence}
            </Text>
            <RepaymentBars bars={bars} />
            <div className={classes.tables}>
                <CostTable title="Ce que vous remboursez" rows={repaymentRows} isCompared={isCompared} />
                <div className={classes.costColumn}>
                    <CostTable title="Ce que le prêt coûte" rows={costRows} isCompared={isCompared} />
                    <div>
                        <SummaryList rows={rateRows} />
                        {warning !== null && (
                            <Text size="sm" c="dimmed">
                                {warning}
                            </Text>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
