import type { SummaryRow } from "../../lib/resultSummary";
import { partColor } from "./partColor";

import classes from "./RowLabel.module.css";

// The label of a line of a list or of a table, with a short text under it when there is one.
// A swatch repeats the color of a part of the gauge or of a bar.
export default function RowLabel({ label, note, swatch }: Pick<SummaryRow, "label" | "note" | "swatch">) {
    return (
        <span className={classes.label} data-swatch={swatch} style={swatch === undefined ? undefined : partColor(swatch)}>
            {label}
            {/* The note is a block: the space only separates the words for the text of the page and the screen readers. */}
            {note !== undefined && (
                <>
                    {" "}
                    <span className={classes.note}>{note}</span>
                </>
            )}
        </span>
    );
}
