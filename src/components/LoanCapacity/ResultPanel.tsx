import { Accordion, Alert, Anchor, List, Text, Title, VisuallyHidden } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import type { MouseEvent } from "react";
import { useEffect, useRef } from "react";

import type { ErrorField, ErrorFieldName } from "../../lib/errorFields";
import type { ResultSummary } from "../../lib/resultSummary";
import AccordionTitle from "../Accordion/AccordionTitle";
import CapacityCard from "./CapacityCard";
import DurationChart from "./DurationChart";
import { FIELD_IDS } from "./loanFormFields";
import RepaymentChart from "./RepaymentChart";
import SummaryList from "./SummaryList";

import classes from "./LoanCapacity.module.css";

export const BLOCKED_TITLE = "Aucune capacité d’emprunt calculable";
export const ERROR_TITLE = "Résultat non calculé";

const COSTS_VALUE = "costs";

type ResultPanelProps = {
    // The message for screen readers. It stays in the page, so that every change is announced.
    status: string;
    errorFields: ErrorField[];
    // The reason why there is no capacity although the fields are valid.
    blockerMessage: string | null;
    // Null when there is no capacity to show.
    result: ResultSummary | null;
    // The parent keeps the state, so that the costs stay open when the result comes back after an error.
    costsOpened: boolean;
    onCostsOpenedChange: (opened: boolean) => void;
    onFocusField: (name: ErrorFieldName) => void;
};

// The panel is always in the page. Its content is the result, or the reason why there is none.
export default function ResultPanel({ status, errorFields, blockerMessage, result, costsOpened, onCostsOpenedChange, onFocusField }: ResultPanelProps) {
    const hasInputErrors = errorFields.length > 0;
    const hasResult = result !== null;
    const panel = useRef<HTMLElement>(null);
    const card = useRef<HTMLDivElement>(null);

    // The card hides the top of the screen when it sticks. The elements of the panel keep this height free when they take the focus.
    useEffect(() => {
        const cardElement = card.current;
        if (cardElement === null) return;
        const observer = new ResizeObserver(() => panel.current?.style.setProperty("--card-height", `${cardElement.getBoundingClientRect().height}px`));
        observer.observe(cardElement);
        return () => observer.disconnect();
    }, [hasResult]);

    // A link to a field is a real link, but it does not change the address: the address keeps #hypotheses, and the Back button keeps its history.
    const handleFieldLink = (event: MouseEvent<HTMLAnchorElement>, name: ErrorFieldName) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onFocusField(name);
    };

    return (
        <section ref={panel} className={classes.panel} aria-label="Résultat">
            <Title order={2} className={classes.panelTitle}>
                Votre capacité d’emprunt
            </Title>

            {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the status role */}
            <VisuallyHidden role="status">{status}</VisuallyHidden>

            {(hasInputErrors || blockerMessage !== null) && (
                <Alert
                    color={hasInputErrors ? "red" : "attention"}
                    title={hasInputErrors ? ERROR_TITLE : BLOCKED_TITLE}
                    icon={<IconAlertCircle aria-hidden="true" />}
                    classNames={{ root: classes.alert, title: classes.alertTitle, message: classes.alertMessage }}
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the group role
                    role="group"
                >
                    {hasInputErrors ? (
                        <>
                            <Text>Corrigez ces champs pour voir votre capacité d’emprunt :</Text>
                            <List className={classes.errorLinks}>
                                {errorFields.map(({ name, label }) => (
                                    <List.Item key={name}>
                                        <Anchor
                                            href={`#${FIELD_IDS[name]}`}
                                            c="red"
                                            className={classes.errorLink}
                                            onClick={(event) => handleFieldLink(event, name)}
                                        >
                                            {label}
                                        </Anchor>
                                    </List.Item>
                                ))}
                            </List>
                        </>
                    ) : (
                        blockerMessage
                    )}
                </Alert>
            )}

            {result !== null && (
                <>
                    <div ref={card} className={classes.stickyCard}>
                        <CapacityCard label="Capacité d’emprunt maximale" amount={result.capacity} note={result.capacityNote} />
                    </div>

                    <div className={classes.block}>
                        <Title order={3} className={classes.blockTitle}>
                            D’où vient ce montant
                        </Title>
                        <SummaryList rows={result.originRows} />
                    </div>

                    <div className={classes.charts}>
                        <RepaymentChart title={result.repayment.title} parts={result.repayment.parts} feeNote={result.feeNote} />
                        <DurationChart durations={result.durations} />
                    </div>

                    <Accordion order={3} value={costsOpened ? COSTS_VALUE : null} onChange={(value) => onCostsOpenedChange(value === COSTS_VALUE)}>
                        <Accordion.Item value={COSTS_VALUE}>
                            <Accordion.Control>
                                <AccordionTitle title="Frais et coûts" value={result.costSummary} />
                            </Accordion.Control>
                            <Accordion.Panel>
                                <div className={classes.costsContent}>
                                    <SummaryList rows={result.costRows} />
                                </div>
                            </Accordion.Panel>
                        </Accordion.Item>
                    </Accordion>
                </>
            )}
        </section>
    );
}
