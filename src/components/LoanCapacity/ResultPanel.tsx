import { Alert, Title, VisuallyHidden } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import type { ReactNode } from "react";

import type { ErrorField, ErrorFieldName } from "../../lib/errorFields";
import ErrorAlert from "./ErrorAlert";

import classes from "./LoanCapacity.module.css";

export const BLOCKED_TITLE = "Aucune capacité d’emprunt calculable";
export const ERROR_TITLE = "Résultat non calculé";

type ResultPanelProps = {
    // The level 2 title of the panel.
    title: string;
    // The message for screen readers. It stays in the page, so that every change is announced.
    // Absent when the panel itself can leave the page: its parent then has the message.
    status?: string;
    errorFields: ErrorField[];
    // The sentence over the links to the fields in error.
    errorIntro: string;
    // The reason why there is no capacity although the fields are valid.
    blockerMessage: string | null;
    // The card at the top of the result. Null when there is no result to show: then the children are not shown either.
    card: ReactNode | null;
    // Shown in place of the result when nothing is wrong and there is nothing to calculate yet.
    emptyContent?: ReactNode;
    onFocusField: (name: ErrorFieldName) => void;
    // The blocks of the result, under the card.
    children?: ReactNode;
};

// The panel is always in the page. Its content is the result, or the reason why there is none.
export default function ResultPanel({ title, status, errorFields, errorIntro, blockerMessage, card, emptyContent, onFocusField, children }: ResultPanelProps) {
    const hasInputErrors = errorFields.length > 0;
    const hasResult = card !== null;

    return (
        <section className={classes.panel} aria-label="Résultat">
            <Title order={2} className={classes.panelTitle}>
                {title}
            </Title>

            {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the status role */}
            {status !== undefined && <VisuallyHidden role="status">{status}</VisuallyHidden>}

            {hasInputErrors && <ErrorAlert title={ERROR_TITLE} intro={errorIntro} errorFields={errorFields} onFocusField={onFocusField} />}

            {!hasInputErrors && blockerMessage !== null && (
                <Alert
                    color="attention"
                    title={BLOCKED_TITLE}
                    icon={<IconAlertCircle aria-hidden="true" />}
                    classNames={{ root: classes.alert, title: classes.alertTitle, message: classes.alertMessage }}
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the group role
                    role="group"
                >
                    {blockerMessage}
                </Alert>
            )}

            {!hasInputErrors && blockerMessage === null && !hasResult && emptyContent}

            {hasResult && (
                <>
                    {card}
                    {children}
                </>
            )}
        </section>
    );
}
