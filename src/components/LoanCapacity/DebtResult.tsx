import { Text } from "@mantine/core";

import type { DebtSummary } from "../../lib/debtSummary";
import DebtGauge from "./DebtGauge";
import ResultBlock from "./ResultBlock";
import SummaryList from "./SummaryList";

// The blocks of the panel of the debt ratio that are its own, under the card: the gauge, the way back and the origin.
export default function DebtResult({ result }: { result: DebtSummary }) {
    const { remedy } = result;

    return (
        <>
            <DebtGauge gauge={result.gauge} />

            {remedy !== null && (
                <ResultBlock title={"Pour rester à 35\u00A0%"}>
                    {remedy.blocker !== null && <Text>{remedy.blocker}</Text>}
                    <SummaryList rows={remedy.rows} />
                    <Text size="sm" c="dimmed">
                        Une banque peut accepter un dossier au-dessus de la limite, mais pour une part réduite de ses prêts.
                    </Text>
                </ResultBlock>
            )}

            <ResultBlock title="D’où vient ce taux">
                <SummaryList rows={result.originRows} />
            </ResultBlock>
        </>
    );
}
