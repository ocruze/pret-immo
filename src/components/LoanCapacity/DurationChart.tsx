import { Text, Title } from "@mantine/core";

import type { DurationRow } from "../../lib/resultSummary";

import classes from "./Charts.module.css";

// The capacity for each duration, with a bar as long as the capacity. Only the chosen duration has a full bar.
export default function DurationChart({ durations }: { durations: DurationRow[] }) {
    return (
        <div className={classes.chart}>
            <Title order={3} className={classes.title}>
                Capacité selon la durée
            </Title>
            <ul className={classes.durations}>
                {durations.map(({ label, value, share, chosen }) => (
                    <li key={label} className={classes.duration} data-chosen={chosen || undefined}>
                        <span>
                            {label}
                            {chosen && " (votre choix)"}
                        </span>
                        <span>{value}</span>
                        <span className={classes.durationBar} style={{ width: `${share * 100}%` }} aria-hidden="true" />
                    </li>
                ))}
            </ul>
            <Text className={classes.note}>Même budget, même taux. Seule la durée change.</Text>
        </div>
    );
}
