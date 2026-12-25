import { Alert, Text, Title } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";

import type { LoanView } from "../../lib/objective";
import type { PurchaseSummary as Summary } from "../../lib/purchaseSummary";
import CapacityCard from "./CapacityCard";
import LoanActions from "./LoanActions";
import SummaryList from "./SummaryList";
import YourLoanBlock from "./YourLoanBlock";

import cardClasses from "./CapacityCard.module.css";
import classes from "./LoanCapacity.module.css";
import panelClasses from "./PurchasePanel.module.css";

type PurchaseSummaryProps = {
    summary: Summary;
    onOpenView: (view: LoanView) => void;
};

// The selected setting, under the card: the installment and its verdict, the savings, the loan, then the way to its detail.
export default function PurchaseSummary({ summary, onOpenView }: PurchaseSummaryProps) {
    if (summary.kind === "unavailable") return <Text fw={600}>{summary.message}</Text>;

    const { context, loan, savings, yourLoan, shortfall } = summary;

    return (
        <section className={panelClasses.summary} aria-label="Réglage choisi">
            {loan === null ? (
                <div className={cardClasses.card} data-surface="result">
                    <Text className={cardClasses.label}>{context}</Text>
                    <Text className={cardClasses.statement}>Aucun emprunt nécessaire</Text>
                    <Text className={cardClasses.note}>Votre apport couvre le prix du bien et les frais d’achat.</Text>
                </div>
            ) : (
                <CapacityCard
                    context={context}
                    label="Mensualité de crédit"
                    amount={loan.installment}
                    note="par mois, sans assurance"
                    isNoteFirst
                    verdict={{ text: loan.verdict, isOverLimit: loan.isOverLimit }}
                />
            )}

            <div className={classes.block}>
                <Title order={3} className={classes.blockTitle}>
                    Votre épargne
                </Title>
                <SummaryList rows={[savings]} />
            </div>

            {shortfall !== null && (
                <Alert
                    color="attention"
                    title={shortfall.title}
                    icon={<IconAlertCircle aria-hidden="true" />}
                    classNames={{ root: classes.alert, title: classes.alertTitle, message: classes.alertMessage }}
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the group role
                    role="group"
                >
                    {shortfall.message}
                </Alert>
            )}

            {yourLoan !== null && <YourLoanBlock yourLoan={yourLoan} />}

            {loan !== null && <LoanActions onOpenView={onOpenView} onCompare={null} />}
        </section>
    );
}
