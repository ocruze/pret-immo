import type { CSSProperties } from "react";

import type { DebtSummary } from "../../lib/debtSummary";
import { partColor } from "./partColor";

import classes from "./DebtGauge.module.css";

const PART_GAP = 2;

// The debt ratio as a bar of the income, split into its parts, with a mark at the limit. The bar is only a picture: its text says the same.
export default function DebtGauge({ gauge }: { gauge: DebtSummary["gauge"] }) {
    const { parts, limitShare, limitLabel, scaleLabel, text } = gauge;
    // The label goes on the side of the mark where there is more room.
    const labelSide = limitShare > 0.5 ? "before" : "after";

    return (
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a picture drawn with elements: the text is its name
        <div role="img" aria-label={text} className={classes.gauge} style={{ "--limit": limitShare } as CSSProperties}>
            <div className={classes.plot}>
                <span className={classes.limitLabel} data-side={labelSide}>
                    {limitLabel}
                </span>
                <div className={classes.track} data-track>
                    {parts.map(({ key, share }, index) => (
                        <span
                            key={key}
                            data-part={key}
                            className={classes.part}
                            // The gap between two parts is taken from the first one, so that the end of the last part is at its place.
                            style={{ width: index < parts.length - 1 ? `calc(${share * 100}% - ${PART_GAP}px)` : `${share * 100}%`, ...partColor(key) }}
                        />
                    ))}
                </div>
                <span className={classes.limitMark} data-limit-mark />
            </div>
            <div className={classes.scale} aria-hidden="true">
                <span>0 %</span>
                <span>{scaleLabel}</span>
            </div>
        </div>
    );
}
