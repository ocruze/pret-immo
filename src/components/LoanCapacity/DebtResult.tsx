import { Text, Title } from "@mantine/core";

import type { DebtSummary } from "../../lib/debtSummary";
import DebtGauge from "./DebtGauge";
import SummaryList from "./SummaryList";

import classes from "./LoanCapacity.module.css";

// The blocks of the panel of the debt ratio that are its own, under the card: the gauge, the way back and the origin.
export default function DebtResult({ result }: { result: DebtSummary }) {
    const { remedy } = result;

    return (
        <>
            <DebtGauge gauge={result.gauge} />

            {remedy !== null && (
                <div className={classes.block}>
                    <Title order={3} className={classes.blockTitle}>
                        Pour rester à 35&nbsp;%
                    </Title>
                    {remedy.blocker !== null && <Text>{remedy.blocker}</Text>}
                    <SummaryList rows={remedy.rows} />
                    <Text size="sm" c="dimmed">
                        Une banque peut accepter un dossier au-dessus de la limite, mais pour une part réduite de ses prêts.
                    </Text>
                </div>
            )}

            <div className={classes.block}>
                <Title order={3} className={classes.blockTitle}>
                    D’où vient ce taux
                </Title>
                <SummaryList rows={result.originRows} />
            </div>
        </>
    );
}
