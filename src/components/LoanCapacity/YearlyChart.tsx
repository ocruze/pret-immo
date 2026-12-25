import { Fragment, useRef, useState, type PointerEvent } from "react";
import { Text, Title } from "@mantine/core";
import { useClickOutside } from "@mantine/hooks";

import { axisLabelFor, type YearlyChart as YearlyChartData, type YearlyTexts } from "../../lib/yearlyChart";
import { partColor } from "./partColor";

import charts from "./Charts.module.css";
import classes from "./YearlyChart.module.css";

type YearlyChartProps = {
    chart: YearlyChartData;
};

type TextLayerProps = YearlyTexts & {
    isShown: boolean;
};

// A sentence and its legend. The layers share one cell, which is as high as the highest one: the chart does not move when the text changes.
function TextLayer({ sentence, legend, isShown }: TextLayerProps) {
    return (
        <div className={isShown ? classes.layer : `${classes.layer} ${classes.hidden}`}>
            <p className={classes.sentence}>{sentence}</p>
            {legend.length > 0 && (
                <dl className={classes.legend}>
                    {legend.map((row) => (
                        // The capital left is not in the column: its swatch has no color.
                        <div key={row.key} className={classes.legendRow} style={row.key === "capitalAfter" ? undefined : partColor(row.key)}>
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
            )}
        </div>
    );
}

// The first block of the bottom zone. The columns and the axis are a picture: the sentence and the legend say the same, and the table has every amount.
export default function YearlyChart({ chart }: YearlyChartProps) {
    const [selectedYear, setSelectedYear] = useState<number | null>(null);
    // A shorter loan can lose the chosen year.
    const selected = chart.columns.find((column) => column.year === selectedYear);
    const columnsRef = useRef<HTMLDivElement>(null);

    // A finger lifted anywhere else removes the year. No `click`: iOS sends none on an element without interaction. A scroll sends no `pointerup`.
    const plotRef = useClickOutside<HTMLDivElement>(() => setSelectedYear(null), ["pointerup"]);

    // The year under this horizontal position, whatever the height. The gap before a column belongs to it.
    const yearAt = (clientX: number): number | null => {
        const index = Array.from(columnsRef.current?.children ?? []).findIndex((column) => clientX <= column.getBoundingClientRect().right);
        return chart.columns[index]?.year ?? null;
    };

    const handlePointerMove = (event: PointerEvent) => {
        if (event.pointerType === "mouse") setSelectedYear(yearAt(event.clientX));
    };
    // A finger leaves as soon as it is lifted: its year stays chosen.
    const handlePointerLeave = (event: PointerEvent) => {
        if (event.pointerType === "mouse") setSelectedYear(null);
    };

    // A finger or a pen chooses when it is lifted: a scroll cancels the pointer before that.
    const handlePointerUp = (event: PointerEvent) => {
        if (event.pointerType === "mouse") return;
        const year = yearAt(event.clientX);
        setSelectedYear((current) => (current === year ? null : year));
    };

    return (
        <section className={classes.block}>
            <Title order={2} className={classes.title}>
                Votre prêt, année par année
            </Title>
            <div className={classes.texts}>
                <TextLayer sentence={chart.sentence} legend={chart.legend} isShown={selected === undefined} />
                {chart.columns.map((column) => (
                    <TextLayer key={column.year} {...column.detail} isShown={column === selected} />
                ))}
            </div>
            <div ref={plotRef} onPointerMove={handlePointerMove} onPointerLeave={handlePointerLeave} onPointerUp={handlePointerUp}>
                <div ref={columnsRef} className={classes.columns} aria-hidden="true">
                    {chart.columns.map((column) => (
                        <div
                            key={column.year}
                            className={[classes.column, column.isGained && classes.gained, selected !== undefined && column !== selected && classes.faded]
                                .filter(Boolean)
                                .join(" ")}
                            style={{ height: `${column.height * 100}%` }}
                        >
                            {/* A part of 0 € is not in the list: it would only add a separator. */}
                            {column.parts.map((part) => (
                                <span key={part.key} className={charts.segment} style={{ ...partColor(part.key), flexGrow: part.share }} />
                            ))}
                        </div>
                    ))}
                </div>
                <div className={classes.axis} aria-hidden="true">
                    {chart.columns.map((column) => (
                        <span key={column.year} className={column === selected ? `${classes.axisLabel} ${classes.chosenLabel}` : classes.axisLabel}>
                            {axisLabelFor(column, selected?.year ?? null)}
                        </span>
                    ))}
                </div>
            </div>
            <Text className={classes.note}>
                Année du prêt. {chart.columns.some((column) => column.isGained) && "En pointillés : les années que vous ne payez plus. "}
                Une année = 12 mensualités, à partir du début du prêt. Survolez ou touchez une colonne pour voir ses montants. Les montants de chaque année sont
                dans le tableau d’amortissement.
            </Text>
        </section>
    );
}
