import { Fragment } from "react";
import { Text, Title } from "@mantine/core";

import type { YearlyChart as YearlyChartData } from "../../lib/yearlyChart";

import charts from "./Charts.module.css";
import classes from "./YearlyChart.module.css";

type YearlyChartProps = {
    chart: YearlyChartData;
};

// The first block of the bottom zone. The columns and the axis are a picture: the sentence and the legend say the same, and the table has every amount.
export default function YearlyChart({ chart }: YearlyChartProps) {
    return (
        <section className={classes.block}>
            <Title order={2} className={classes.title}>
                Votre prêt, année par année
            </Title>
            <p className={classes.sentence}>{chart.sentence}</p>
            <dl className={classes.legend}>
                {chart.legend.map((row) => (
                    <div key={row.key} className={`${classes.legendRow} ${charts[row.key]}`}>
                        <dt className={classes.legendTerm}>{row.label}</dt>
                        <dd className={classes.legendValue}>
                            {row.values.map((value, index) => (
                                <Fragment key={value}>
                                    {index > 0 && " "}
                                    <span className={classes.piece}>{value}</span>
                                </Fragment>
                            ))}
                        </dd>
                    </div>
                ))}
            </dl>
            <div>
                <div className={classes.columns} aria-hidden="true">
                    {chart.columns.map((column) => (
                        <div
                            key={column.year}
                            className={column.isGained ? `${classes.column} ${classes.gained}` : classes.column}
                            style={{ height: `${column.height * 100}%` }}
                        >
                            {/* A part of 0 € is not in the list: it would only add a separator. */}
                            {column.parts.map((part) => (
                                <span key={part.key} className={`${charts.segment} ${charts[part.key]}`} style={{ flexGrow: part.share }} />
                            ))}
                        </div>
                    ))}
                </div>
                <div className={classes.axis} aria-hidden="true">
                    {chart.columns.map((column) => (
                        <span key={column.year} className={classes.axisLabel}>
                            {column.axisLabel}
                        </span>
                    ))}
                </div>
                <p className={charts.note} aria-hidden="true">
                    Année du prêt
                </p>
            </div>
            <Text className={charts.note}>
                {chart.columns.some((column) => column.isGained) && "En pointillés : les années que vous ne payez plus. "}
                Une année = 12 mensualités, à partir du début du prêt. Les montants de chaque année sont dans le tableau d’amortissement.
            </Text>
        </section>
    );
}
