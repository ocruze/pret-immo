import { Alert, Button, Text } from "@mantine/core";
import { IconAlertCircle, IconArrowRight } from "@tabler/icons-react";

import type { PurchaseSummary as Summary, SettingLoan } from "../../lib/purchaseSummary";
import CapacityCard from "./CapacityCard";
import SummaryList from "./SummaryList";

import cardClasses from "./CapacityCard.module.css";
import classes from "./LoanCapacity.module.css";
import panelClasses from "./PurchasePanel.module.css";

const HELP_ID = "purchase-detail-help";

type PurchaseSummaryProps = {
    summary: Summary;
    onOpenInAmount: (loan: SettingLoan) => void;
};

// The selected setting, under the card: the installment and its verdict, the amounts that explain them, then the way to the whole loan.
export default function PurchaseSummary({ summary, onOpenInAmount }: PurchaseSummaryProps) {
    if (summary.kind === "unavailable") return <Text fw={600}>{summary.message}</Text>;

    const { context, loan, rows, shortfall, link } = summary;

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

            <SummaryList rows={rows} />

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

            {link !== null && (
                <div className={panelClasses.detail}>
                    <Button
                        rightSection={<IconArrowRight size={18} aria-hidden="true" />}
                        classNames={{ root: panelClasses.detailButton, label: panelClasses.detailLabel }}
                        aria-describedby={HELP_ID}
                        onClick={() => onOpenInAmount(link.values)}
                    >
                        Voir ce prêt en détail
                    </Button>
                    <Text id={HELP_ID} size="sm" c="dimmed">
                        {link.help}
                    </Text>
                </div>
            )}
        </section>
    );
}
