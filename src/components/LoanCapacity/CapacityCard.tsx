import { Text } from "@mantine/core";
import { IconAlertCircle, IconCircleCheck } from "@tabler/icons-react";

import classes from "./CapacityCard.module.css";

type CapacityCardProps = {
    // What the amount is about, over its label. Only the setting of a purchase has one.
    context?: string;
    label: string;
    amount: string;
    // What the amount includes and its duration: “Assurance comprise, sur 22 ans”.
    note: string;
    // A second line of the note.
    detail?: string;
    // The amount is a sentence, as “6 ans et 6 mois plus tôt”: it goes on several lines.
    isAmountWrapping?: boolean;
    // The verdict on the amount, between the dimension line and the note. Only the debt ratio has one.
    verdict?: { text: string; isOverLimit: boolean };
    // The note says the unit of the amount: it comes before the verdict.
    isNoteFirst?: boolean;
};

// The result card: the amount, then a dimension line of the same width, then the verdict if there is one, and the note.
export default function CapacityCard({ context, label, amount, note, detail, isAmountWrapping = false, verdict, isNoteFirst = false }: CapacityCardProps) {
    const noteText = <Text className={classes.note}>{note}</Text>;

    return (
        <div className={classes.card} data-surface="result" data-wrapping={isAmountWrapping || undefined}>
            {context !== undefined && <Text className={classes.label}>{context}</Text>}
            <Text className={classes.label}>{label}</Text>
            <Text className={classes.amount} style={{ "--amount-length": amount.length }}>
                {amount}
            </Text>
            <svg className={classes.dimension} viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                <path d="M1 0v12M299 0v12M1 6h298M8 2L1 6l7 4M292 2l7 4-7 4" fill="none" strokeWidth="2" />
            </svg>
            {isNoteFirst && noteText}
            {verdict !== undefined && (
                // The verdict has an icon and a text: the color alone does not carry it.
                <Text className={classes.verdict} data-over-limit={verdict.isOverLimit || undefined}>
                    {verdict.isOverLimit ? <IconAlertCircle size={20} aria-hidden="true" /> : <IconCircleCheck size={20} aria-hidden="true" />}
                    {verdict.text}
                </Text>
            )}
            {!isNoteFirst && noteText}
            {detail !== undefined && <Text className={classes.note}>{detail}</Text>}
        </div>
    );
}
