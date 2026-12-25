import type { SummaryRow } from "../../lib/resultSummary";
import { partColor } from "./partColor";

import classes from "./SummaryList.module.css";

// A list of labels and amounts, with a short text under a label when there is one.
// A swatch repeats the color of a part of the gauge or of a bar. A total has a heavier line above it.
export default function SummaryList({ rows }: { rows: SummaryRow[] }) {
    return (
        <dl className={classes.list}>
            {rows.map(({ label, value, note, swatch, emphasized }) => (
                <div key={label} className={classes.row} data-emphasized={emphasized || undefined}>
                    <dt className={classes.term} data-swatch={swatch} style={swatch === undefined ? undefined : partColor(swatch)}>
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
