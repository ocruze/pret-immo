import { Title } from "@mantine/core";

import type { EarlyRepaymentSummary } from "../../lib/earlyRepaymentSummary";
import SummaryList from "../LoanCapacity/SummaryList";

import zones from "../LoanCapacity/LoanCapacity.module.css";

// The block of the panel of the early repayment, under the card.
export default function EarlyRepaymentResult({ result }: { result: EarlyRepaymentSummary }) {
    return (
        <div className={zones.block}>
            <Title order={3} className={zones.blockTitle}>
                Votre économie
            </Title>
            <SummaryList rows={result.savingRows} />
        </div>
    );
}
