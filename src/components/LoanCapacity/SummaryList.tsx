import type { SummaryRow } from "../../lib/resultSummary";

import classes from "./SummaryList.module.css";

// A list of labels and amounts, with a short text under a label when there is one.
export default function SummaryList({ rows }: { rows: SummaryRow[] }) {
    return (
        <dl className={classes.list}>
            {rows.map(({ label, value, note }) => (
                <div key={label} className={classes.row}>
                    <dt className={classes.term}>
                        {label}
                        {/* The note is a block: the space only separates the words for the text of the page and the screen readers. */}
                        {note !== undefined && (
                            <>
                                {" "}
                                <span className={classes.note}>{note}</span>
                            </>
                        )}
                    </dt>
                    <dd className={classes.value}>{value}</dd>
                </div>
            ))}
        </dl>
    );
}
