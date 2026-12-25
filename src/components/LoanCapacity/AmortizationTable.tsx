import { Accordion, SegmentedControl, Table } from "@mantine/core";
import { useId } from "react";

import type { PeriodRow } from "../../lib/loan";
import { formatCurrency } from "../../lib/number";
import AccordionTitle from "../Accordion/AccordionTitle";

import classes from "./AmortizationTable.module.css";

export type TableView = "years" | "months";

type AmortizationTableProps = {
    years: PeriodRow[];
    months: PeriodRow[];
    hasInsurance: boolean;
    // The parent keeps the state, so that the table stays open, with its view, when the result comes back after an error.
    opened: boolean;
    onOpenedChange: (opened: boolean) => void;
    view: TableView;
    onViewChange: (view: TableView) => void;
};

const OPEN_VALUE = "amortization";
const TITLE = "Tableau d’amortissement";
const VIEW_OPTIONS: { value: TableView; label: string }[] = [
    { value: "years", label: "par année" },
    { value: "months", label: "mois par mois" },
];
const PERIOD_HEADERS: Record<TableView, string> = { years: "Année", months: "Mois" };

// The two views have the same columns: only the rows change.
export default function AmortizationTable({ years, months, hasInsurance, opened, onOpenedChange, view, onViewChange }: AmortizationTableProps) {
    const rows = view === "years" ? years : months;
    const choiceNameId = useId();
    // Only the early repayment has one-off payments.
    const hasOneOffPayment = years.some((year) => year.oneOffPayment > 0);

    return (
        <Accordion order={2} value={opened ? OPEN_VALUE : null} onChange={(value) => onOpenedChange(value === OPEN_VALUE)}>
            <Accordion.Item value={OPEN_VALUE}>
                <Accordion.Control>
                    <AccordionTitle title={TITLE} />
                </Accordion.Control>
                <Accordion.Panel>
                    <div className={classes.content}>
                        <div className={classes.choice}>
                            <div id={choiceNameId} className={classes.choiceName}>
                                Afficher
                            </div>
                            <SegmentedControl aria-labelledby={choiceNameId} data={VIEW_OPTIONS} value={view} onChange={onViewChange} />
                        </div>
                        <section
                            className={classes.scroller}
                            // Seven columns need more room than six.
                            data-wide={(hasOneOffPayment && hasInsurance) || undefined}
                            aria-label="Zone de défilement du tableau d’amortissement"
                            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a zone that scrolls must take the focus, so that the keyboard can scroll it
                            tabIndex={0}
                            // The style reads this attribute. It is set on the element, without a state: a scroll does not render the 300 rows again.
                            onScroll={(event) => event.currentTarget.toggleAttribute("data-scrolled", event.currentTarget.scrollLeft > 0)}
                        >
                            <Table aria-label={TITLE} classNames={{ table: classes.table }} withRowBorders={false}>
                                <Table.Thead>
                                    <Table.Tr>
                                        <Table.Th scope="col">{PERIOD_HEADERS[view]}</Table.Th>
                                        <Table.Th scope="col">Capital remboursé</Table.Th>
                                        {hasOneOffPayment && <Table.Th scope="col">Versements en une fois</Table.Th>}
                                        <Table.Th scope="col">Intérêts</Table.Th>
                                        {hasInsurance && <Table.Th scope="col">Assurance</Table.Th>}
                                        <Table.Th scope="col">Total remboursé</Table.Th>
                                        <Table.Th scope="col">Capital restant dû</Table.Th>
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {rows.map((row) => (
                                        <Table.Tr key={row.period}>
                                            <Table.Th scope="row">{row.period}</Table.Th>
                                            <Table.Td>{formatCurrency(row.capital)}</Table.Td>
                                            {hasOneOffPayment && <Table.Td>{formatCurrency(row.oneOffPayment)}</Table.Td>}
                                            <Table.Td>{formatCurrency(row.interest)}</Table.Td>
                                            {hasInsurance && <Table.Td>{formatCurrency(row.insurance)}</Table.Td>}
                                            <Table.Td>{formatCurrency(row.totalRepaid)}</Table.Td>
                                            <Table.Td>{formatCurrency(row.capitalAfter)}</Table.Td>
                                        </Table.Tr>
                                    ))}
                                </Table.Tbody>
                            </Table>
                        </section>
                    </div>
                </Accordion.Panel>
            </Accordion.Item>
        </Accordion>
    );
}
