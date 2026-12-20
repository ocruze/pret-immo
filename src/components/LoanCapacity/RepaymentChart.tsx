import { Text, Title } from "@mantine/core";

import type { RepaymentPart } from "../../lib/resultSummary";

import classes from "./Charts.module.css";

type RepaymentChartProps = {
    // “Vous rembourserez 273 000 €”: the total is in the title.
    title: string;
    parts: RepaymentPart[];
    // Where the fees are. It comes under the chart.
    feeNote: string | null;
};

// The repaid amount in one bar, then the same amounts in words. The bar is only a picture: the list says everything.
export default function RepaymentChart({ title, parts, feeNote }: RepaymentChartProps) {
    return (
        <div className={classes.chart}>
            <Title order={3} className={classes.title}>
                {title}
            </Title>
            <div className={classes.stack} aria-hidden="true">
                {/* A part of 0 € is not drawn: it would only add a separator. */}
                {parts
                    .filter((part) => part.share > 0)
                    .map((part) => (
                        <span key={part.key} className={`${classes.segment} ${classes[part.key]}`} style={{ flexGrow: part.share }} />
                    ))}
            </div>
            <dl className={classes.legend}>
                {parts.map((part) => (
                    <div key={part.key} className={`${classes.legendRow} ${classes[part.key]}`}>
                        <dt className={classes.legendTerm}>{part.label}</dt>
                        <dd className={classes.legendValue}>{part.value}</dd>
                    </div>
                ))}
            </dl>
            {feeNote !== null && <Text className={classes.note}>{feeNote}</Text>}
        </div>
    );
}
