import { Title } from "@mantine/core";
import { useId } from "react";

import type { LoanRow } from "../../lib/loanDetail";
import { partColor } from "../LoanCapacity/partColor";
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
                                <th scope="row" data-swatch={swatch} style={swatch === undefined ? undefined : partColor(swatch)}>
                                    {label}
                                    {/* The note is a block: the space only separates the words for the text of the page and the screen readers. */}
                                    {note !== undefined && (
                                        <>
                                            {" "}
                                            <span className={classes.note}>{note}</span>
                                        </>
                                    )}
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
