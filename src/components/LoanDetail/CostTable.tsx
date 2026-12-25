import { Title } from "@mantine/core";
import { useId } from "react";

import type { LoanRow } from "../../lib/loanDetail";
import RowLabel from "../LoanCapacity/RowLabel";
import SummaryList from "../LoanCapacity/SummaryList";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import classes from "./LoanDetail.module.css";

type CostTableProps = {
    title: string;
    rows: LoanRow[];
    // Two amounts a line, without and with the simulation: a table. One amount a line is a list.
    isCompared: boolean;
};

export default function CostTable({ title, rows, isCompared }: CostTableProps) {
    const titleId = useId();

    return (
        <div className={classes.costTable}>
            <Title order={3} className={zones.blockTitle} id={titleId}>
                {title}
            </Title>
            {isCompared ? (
                <table className={classes.table} aria-labelledby={titleId}>
                    <thead>
                        <tr>
                            {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the corner of the table has no header and no control */}
                            <td />
                            <th scope="col">Sans</th>
                            <th scope="col">Avec</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(({ label, note, value, simulatedValue, swatch, emphasized }) => (
                            <tr key={label} data-emphasized={emphasized || undefined}>
                                <th scope="row">
                                    <RowLabel label={label} note={note} swatch={swatch} />
                                </th>
                                <td>{value}</td>
                                <td>{simulatedValue}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            ) : (
                <SummaryList rows={rows} />
            )}
        </div>
    );
}
