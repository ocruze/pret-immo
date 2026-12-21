import { Text, Title } from "@mantine/core";

import type { DebtSummary } from "../../lib/debtSummary";
import CostsAccordion from "./CostsAccordion";
import DebtDurationChart from "./DebtDurationChart";
import DebtGauge from "./DebtGauge";
import RepaymentChart from "./RepaymentChart";
import SummaryList from "./SummaryList";

import classes from "./LoanCapacity.module.css";

type DebtResultProps = {
    result: DebtSummary;
    costsOpened: boolean;
    onCostsOpenedChange: (opened: boolean) => void;
};

// The blocks of the panel of the debt ratio, under the card: the gauge, the way back, the origin, the charts and the costs.
export default function DebtResult({ result, costsOpened, onCostsOpenedChange }: DebtResultProps) {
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

            <div className={classes.charts}>
                <RepaymentChart title={result.repayment.title} parts={result.repayment.parts} feeNote={result.feeNote} />
                <DebtDurationChart durations={result.durations} />
            </div>

            <CostsAccordion summary={result.costSummary} rows={result.costRows} opened={costsOpened} onOpenedChange={onCostsOpenedChange} />
        </>
    );
}
