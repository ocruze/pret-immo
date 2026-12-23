import { Text, Title } from "@mantine/core";

import { buildLoanDetail, type Loan } from "../../lib/loanDetail";
import RepaymentChart from "../LoanCapacity/RepaymentChart";
import SummaryList from "../LoanCapacity/SummaryList";

import zones from "../LoanCapacity/LoanCapacity.module.css";

// The two zones of the view of the costs: what is repaid and the fees, then the costs and the rates.
export default function LoanCosts({ loan }: { loan: Loan }) {
    const { repayment, feeNote, feeRows, costRows, costWarning } = buildLoanDetail(loan);

    return (
        <>
            <div className={zones.formZone}>
                <RepaymentChart title={repayment.title} parts={repayment.parts} feeNote={feeNote} />
                {feeRows.length > 0 && (
                    <div className={zones.block}>
                        <Title order={2} className={zones.panelTitle}>
                            Frais
                        </Title>
                        <SummaryList rows={feeRows} />
                    </div>
                )}
            </div>
            <section className={zones.panel} aria-label="Résultat">
                <Title order={2} className={zones.panelTitle}>
                    Coûts et taux
                </Title>
                <SummaryList rows={costRows} />
                {costWarning !== null && (
                    <Text size="sm" c="dimmed">
                        {costWarning}
                    </Text>
                )}
            </section>
        </>
    );
}
