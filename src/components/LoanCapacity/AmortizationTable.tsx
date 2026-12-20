import { Accordion, Table } from "@mantine/core";

import type { AmortizationRow } from "../../lib/loan";
import { formatCurrency } from "../../lib/number";
import AccordionTitle from "../Accordion/AccordionTitle";

type AmortizationTableProps = {
    rows: AmortizationRow[];
    insurancePerMonth: number[];
    // The parent keeps the state, so that the table stays open when the result comes back after an error.
    opened: boolean;
    onOpenedChange: (opened: boolean) => void;
};

const OPEN_VALUE = "amortization";
const TITLE = "Tableau d’amortissement";

export default function AmortizationTable({ rows, insurancePerMonth, opened, onOpenedChange }: AmortizationTableProps) {
    return (
        <Accordion order={2} value={opened ? OPEN_VALUE : null} onChange={(value) => onOpenedChange(value === OPEN_VALUE)}>
            <Accordion.Item value={OPEN_VALUE}>
                <Accordion.Control>
                    <AccordionTitle title={TITLE} />
                </Accordion.Control>
                <Accordion.Panel>
                    <Table.ScrollContainer minWidth={500}>
                        <Table aria-label={TITLE} striped highlightOnHover withTableBorder withColumnBorders w={"100%"}>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th scope="col">Mois</Table.Th>
                                    <Table.Th scope="col">Capital initial</Table.Th>
                                    <Table.Th scope="col">Intérêts</Table.Th>
                                    <Table.Th scope="col">Amortissement</Table.Th>
                                    <Table.Th scope="col">Mensualité (crédit)</Table.Th>
                                    <Table.Th scope="col">Assurance</Table.Th>
                                    <Table.Th scope="col">Total</Table.Th>
                                    <Table.Th scope="col">Capital restant dû</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {rows.map((row) => (
                                    <Table.Tr key={row.month}>
                                        <Table.Th scope="row" ta="right" fw={400}>
                                            {row.month}
                                        </Table.Th>
                                        <Table.Td ta="right">{formatCurrency(row.capitalBefore)}</Table.Td>
                                        <Table.Td ta="right">{formatCurrency(row.interest)}</Table.Td>
                                        <Table.Td ta="right">{formatCurrency(row.amortization)}</Table.Td>
                                        <Table.Td ta="right">{formatCurrency(row.installment)}</Table.Td>
                                        <Table.Td ta="right">{formatCurrency(insurancePerMonth[row.month - 1] || 0)}</Table.Td>
                                        <Table.Td ta="right">{formatCurrency(row.installment + (insurancePerMonth[row.month - 1] || 0))}</Table.Td>
                                        <Table.Td ta="right">{formatCurrency(row.capitalAfter)}</Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                </Accordion.Panel>
            </Accordion.Item>
        </Accordion>
    );
}
