import { Alert, Anchor, List, Text, Title, VisuallyHidden } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import type { MouseEvent, ReactNode } from "react";
import { useEffect, useRef } from "react";

import type { ErrorField, ErrorFieldName } from "../../lib/errorFields";
import { FIELD_IDS } from "./loanFormFields";

import classes from "./LoanCapacity.module.css";

export const BLOCKED_TITLE = "Aucune capacité d’emprunt calculable";
export const ERROR_TITLE = "Résultat non calculé";

type ResultPanelProps = {
    // The level 2 title of the panel.
    title: string;
    // The message for screen readers. It stays in the page, so that every change is announced.
    status: string;
    errorFields: ErrorField[];
    // The sentence over the links to the fields in error.
    errorIntro: string;
    // The reason why there is no capacity although the fields are valid.
    blockerMessage: string | null;
    // The card that sticks to the top of the screen. Null when there is no result to show: then the children are not shown either.
    card: ReactNode | null;
    onFocusField: (name: ErrorFieldName) => void;
    // The blocks of the result, under the card.
    children?: ReactNode;
};

// The panel is always in the page. Its content is the result, or the reason why there is none.
export default function ResultPanel({ title, status, errorFields, errorIntro, blockerMessage, card, onFocusField, children }: ResultPanelProps) {
    const hasInputErrors = errorFields.length > 0;
    const hasResult = card !== null;
    const panel = useRef<HTMLElement>(null);
    const cardBox = useRef<HTMLDivElement>(null);

    // The card hides the top of the screen when it sticks. The elements of the panel keep this height free when they take the focus.
    useEffect(() => {
        const cardElement = cardBox.current;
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
                {title}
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
                            <Text>{errorIntro}</Text>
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

            {hasResult && (
                <>
                    <div ref={cardBox} className={classes.stickyCard}>
                        {card}
                    </div>
                    {children}
                </>
            )}
        </section>
    );
}
