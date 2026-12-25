import type { EarlyRepaymentSummary } from "../../lib/earlyRepaymentSummary";
import ResultBlock from "../LoanCapacity/ResultBlock";
import SummaryList from "../LoanCapacity/SummaryList";

// The block of the panel of the early repayment, under the card.
export default function EarlyRepaymentResult({ result }: { result: EarlyRepaymentSummary }) {
    return (
        <ResultBlock title="Votre économie">
            <SummaryList rows={result.savingRows} />
        </ResultBlock>
    );
}
