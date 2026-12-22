import { Alert, Anchor, List, Text } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import type { MouseEvent } from "react";

import type { ErrorField, ErrorFieldName } from "../../lib/errorFields";
import { FIELD_IDS } from "./loanFormFields";

import classes from "./LoanCapacity.module.css";

type ErrorAlertProps = {
    title: string;
    // The sentence over the links to the fields in error.
    intro: string;
    errorFields: ErrorField[];
    onFocusField: (name: ErrorFieldName) => void;
};

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

// The message of the inputs in error, with a link to each field.
export default function ErrorAlert({ title, intro, errorFields, onFocusField }: ErrorAlertProps) {
    // A link to a field is a real link, but it does not change the address: the address keeps #hypotheses, and the Back button keeps its history.
    const handleFieldLink = (event: MouseEvent<HTMLAnchorElement>, name: ErrorFieldName) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onFocusField(name);
    };

    return (
        <Alert
            color="red"
            title={title}
            icon={<IconAlertCircle aria-hidden="true" />}
            classNames={{ root: classes.alert, title: classes.alertTitle, message: classes.alertMessage }}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the group role
            role="group"
        >
            <Text>{intro}</Text>
            <List className={classes.errorLinks}>
                {errorFields.map(({ name, label, reason }) => (
                    <List.Item key={name}>
                        <Anchor href={`#${FIELD_IDS[name]}`} c="red" className={classes.errorLink} onClick={(event) => handleFieldLink(event, name)}>
                            {label}
                        </Anchor>
                        {reason !== undefined && ` : ${lowerFirst(reason)}`}
                    </List.Item>
                ))}
            </List>
        </Alert>
    );
}
