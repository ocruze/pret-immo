import type { SummaryRow } from "../../lib/resultSummary";
import RowLabel from "./RowLabel";

import classes from "./SummaryList.module.css";

// A list of labels and amounts. A total has a heavier line above it.
export default function SummaryList({ rows }: { rows: SummaryRow[] }) {
    return (
        <dl className={classes.list}>
            {rows.map(({ label, value, note, swatch, emphasized }) => (
                <div key={label} className={classes.row} data-emphasized={emphasized || undefined}>
                    <dt className={classes.term}>
                        <RowLabel label={label} note={note} swatch={swatch} />
                    </dt>
                    <dd className={classes.value}>{value}</dd>
                </div>
            ))}
        </dl>
    );
}
