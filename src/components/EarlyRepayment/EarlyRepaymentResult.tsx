import { Title } from "@mantine/core";

import type { EarlyRepaymentSummary } from "../../lib/earlyRepaymentSummary";
import SummaryList from "../LoanCapacity/SummaryList";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import classes from "./EarlyRepayment.module.css";

// The blocks of the panel of the early repayment, under the card.
export default function EarlyRepaymentResult({ result }: { result: EarlyRepaymentSummary }) {
    return (
        <>
            <div className={zones.block}>
                <Title order={3} className={zones.blockTitle}>
                    Votre économie
                </Title>
                <SummaryList rows={result.savingRows} />
            </div>

            <div className={`${zones.block} ${classes.comparisonBlock}`}>
                <Title order={3} className={zones.blockTitle}>
                    Avec et sans remboursement anticipé
                </Title>
                <table className={classes.comparison}>
                    <thead>
                        <tr>
                            {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the corner of the table has no header and no control */}
                            <td />
                            <th scope="col">Sans</th>
                            <th scope="col">Avec</th>
                        </tr>
                    </thead>
                    <tbody>
                        {result.comparisonRows.map((row) => (
                            <tr key={row.label}>
                                <th scope="row">{row.label}</th>
                                <td>{row.without}</td>
                                <td>{row.with}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
}
