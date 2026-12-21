import { Accordion } from "@mantine/core";

import type { ResultSummary } from "../../lib/resultSummary";
import AccordionTitle from "../Accordion/AccordionTitle";
import SummaryList from "./SummaryList";

import classes from "./LoanCapacity.module.css";

const COSTS_VALUE = "costs";

type CostsAccordionProps = {
    summary: string;
    rows: ResultSummary["costRows"];
    opened: boolean;
    onOpenedChange: (opened: boolean) => void;
};

// “Frais et coûts”, closed at first, with the total cost on its title.
export default function CostsAccordion({ summary, rows, opened, onOpenedChange }: CostsAccordionProps) {
    return (
        <Accordion order={3} value={opened ? COSTS_VALUE : null} onChange={(value) => onOpenedChange(value === COSTS_VALUE)}>
            <Accordion.Item value={COSTS_VALUE}>
                <Accordion.Control>
                    <AccordionTitle title="Frais et coûts" value={summary} />
                </Accordion.Control>
                <Accordion.Panel>
                    <div className={classes.costsContent}>
                        <SummaryList rows={rows} />
                    </div>
                </Accordion.Panel>
            </Accordion.Item>
        </Accordion>
    );
}
