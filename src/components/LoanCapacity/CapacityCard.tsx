import { Text } from "@mantine/core";
import { IconAlertCircle, IconCircleCheck } from "@tabler/icons-react";

import classes from "./CapacityCard.module.css";

type CapacityCardProps = {
    label: string;
    amount: string;
    // What the amount includes and its duration: “Assurance comprise, sur 22 ans”.
    note: string;
    // The verdict on the amount, between the dimension line and the note. Only the debt ratio has one.
    verdict?: { text: string; isOverLimit: boolean };
};

// The result card: the amount, then a dimension line of the same width, then the verdict if there is one, and the note.
export default function CapacityCard({ label, amount, note, verdict }: CapacityCardProps) {
    return (
        <div className={classes.card} data-surface="result">
            <Text className={classes.label}>{label}</Text>
            <Text className={classes.amount} style={{ "--amount-length": amount.length }}>
                {amount}
            </Text>
            <svg className={classes.dimension} viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                <path d="M1 0v12M299 0v12M1 6h298M8 2L1 6l7 4M292 2l7 4-7 4" fill="none" strokeWidth="2" />
            </svg>
            {verdict !== undefined && (
                // The verdict has an icon and a text: the color alone does not carry it.
                <Text className={classes.verdict} data-over-limit={verdict.isOverLimit || undefined}>
                    {verdict.isOverLimit ? <IconAlertCircle size={20} aria-hidden="true" /> : <IconCircleCheck size={20} aria-hidden="true" />}
                    {verdict.text}
                </Text>
            )}
            <Text className={classes.note}>{note}</Text>
        </div>
    );
}
