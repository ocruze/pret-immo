import { Alert, Anchor, List, Text } from "@mantine/core";
import type { MouseEvent } from "react";

import type { ErrorField, ErrorFieldName } from "../../lib/errorFields";
import { isPlainClick } from "../isPlainClick";
import { errorLineId, fieldId } from "./loanFormFields";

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
        if (!isPlainClick(event)) return;
        event.preventDefault();
        onFocusField(name);
    };

    return (
        <Alert color="red" title={title}>
            <Text>{intro}</Text>
            <List className={classes.errorLinks}>
                {errorFields.map(({ name, label, reason }) => (
                    <List.Item key={name} id={errorLineId(name)}>
                        <Anchor href={`#${fieldId(name)}`} c="red" className={classes.errorLink} onClick={(event) => handleFieldLink(event, name)}>
                            {label}
                        </Anchor>
                        {reason !== undefined && ` : ${lowerFirst(reason)}`}
                    </List.Item>
                ))}
            </List>
        </Alert>
    );
}
