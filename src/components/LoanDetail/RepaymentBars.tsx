import type { LoanBar } from "../../lib/loanDetail";
import { partColor } from "../LoanCapacity/partColor";

import charts from "../LoanCapacity/Charts.module.css";
import classes from "./LoanDetail.module.css";

// The repaid amount in one bar, or two at the same scale. A bar is only a picture: the sentence, the legend and the tables say the amounts.
export default function RepaymentBars({ bars }: { bars: LoanBar[] }) {
    return (
        <div className={classes.bars}>
            {bars.map(({ label, total, width, parts }) => (
                <div key={label ?? total} className={classes.bar}>
                    {label !== undefined && (
                        <div className={classes.barLegend}>
                            <span>{label}</span>
                            <strong>{total}</strong>
                        </div>
                    )}
                    <div className={classes.stack} style={{ width: `${width * 100}%` }} aria-hidden="true">
                        {parts.map((part) => (
                            <span key={part.key} className={charts.segment} style={{ ...partColor(part.key), flexGrow: part.share }} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
