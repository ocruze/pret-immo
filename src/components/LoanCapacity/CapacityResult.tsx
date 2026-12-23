import { Title } from "@mantine/core";

import type { ResultSummary } from "../../lib/resultSummary";
import SummaryList from "./SummaryList";

import classes from "./LoanCapacity.module.css";

// The block of the panel of the capacity that is its own, under the card.
export default function CapacityResult({ result }: { result: ResultSummary }) {
    return (
        <div className={classes.block}>
            <Title order={3} className={classes.blockTitle}>
                D’où vient ce montant
            </Title>
            <SummaryList rows={result.originRows} />
        </div>
    );
}
