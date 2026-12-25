import type { ResultSummary } from "../../lib/resultSummary";
import ResultBlock from "./ResultBlock";
import SummaryList from "./SummaryList";

// The block of the panel of the capacity that is its own, under the card.
export default function CapacityResult({ result }: { result: ResultSummary }) {
    return (
        <ResultBlock title="D’où vient ce montant">
            <SummaryList rows={result.originRows} />
        </ResultBlock>
    );
}
