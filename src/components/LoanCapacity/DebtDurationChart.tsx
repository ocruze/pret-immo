import { Text, Title } from "@mantine/core";
import type { CSSProperties } from "react";

import type { DebtDurationRow } from "../../lib/debtSummary";

import classes from "./Charts.module.css";

// The debt ratio for each duration, with a bar as long as the ratio. All the bars have the same scale, and the mark of the limit is at the same place.
export default function DebtDurationChart({ durations }: { durations: DebtDurationRow[] }) {
    return (
        <div className={classes.chart}>
            <Title order={3} className={classes.title}>
                Taux d’endettement selon la durée
            </Title>
            <ul className={classes.durations}>
                {durations.map(({ label, value, share, limitShare, limitNote, chosen }) => (
                    <li key={label} className={classes.duration} data-chosen={chosen || undefined}>
                        <span>
                            {label}
                            {chosen && " (votre choix)"}
                        </span>
                        <span>{value}</span>
                        <span className={classes.rateTrack} style={{ "--limit": limitShare } as CSSProperties} aria-hidden="true" data-track>
                            <span className={classes.rateBar} style={{ width: `${share * 100}%` }} data-bar />
                            <span className={classes.rateMark} data-limit-mark />
                        </span>
                        <span className={classes.limitNote}>{limitNote}</span>
                    </li>
                ))}
            </ul>
            <Text className={classes.note}>Même capital, même taux d’intérêt. Seule la durée change. Le trait marque la limite de 35&nbsp;%.</Text>
        </div>
    );
}
