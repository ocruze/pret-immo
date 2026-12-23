import { Title } from "@mantine/core";

import type { ResultSummary } from "../../lib/resultSummary";
import CostsAccordion from "./CostsAccordion";
import RepaymentChart from "./RepaymentChart";
import SummaryList from "./SummaryList";

import classes from "./LoanCapacity.module.css";

type CapacityResultProps = {
    result: ResultSummary;
    // The parent keeps the state, so that the costs stay open when the result comes back after an error.
    costsOpened: boolean;
    onCostsOpenedChange: (opened: boolean) => void;
};

// The blocks of the panel of the capacity, under the card.
export default function CapacityResult({ result, costsOpened, onCostsOpenedChange }: CapacityResultProps) {
    return (
        <>
            <div className={classes.block}>
                <Title order={3} className={classes.blockTitle}>
                    D’où vient ce montant
                </Title>
                <SummaryList rows={result.originRows} />
            </div>

            <RepaymentChart title={result.repayment.title} parts={result.repayment.parts} feeNote={result.feeNote} />

            <CostsAccordion summary={result.costSummary} rows={result.costRows} opened={costsOpened} onOpenedChange={onCostsOpenedChange} />
        </>
    );
}
