import { Text } from "@mantine/core";

import classes from "./CapacityCard.module.css";

type CapacityCardProps = {
    label: string;
    amount: string;
};

// The result card: the amount, then a dimension line of the same width.
export default function CapacityCard({ label, amount }: CapacityCardProps) {
    return (
        <div className={classes.card} data-surface="result">
            <Text className={classes.label}>{label}</Text>
            <Text className={classes.amount} style={{ "--amount-length": amount.length }}>
                {amount}
            </Text>
            <svg className={classes.dimension} viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                <path d="M1 0v12M299 0v12M1 6h298M8 2L1 6l7 4M292 2l7 4-7 4" fill="none" strokeWidth="2" />
            </svg>
        </div>
    );
}
