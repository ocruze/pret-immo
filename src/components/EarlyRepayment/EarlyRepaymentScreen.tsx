import { Anchor, Text, Title } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import { Fragment, type MouseEvent, type Ref } from "react";

import { buildLoanReminder } from "../../lib/earlyRepaymentSummary";
import { isPlainClick } from "../isPlainClick";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import classes from "./EarlyRepayment.module.css";

type EarlyRepaymentScreenProps = {
    titleRef: Ref<HTMLHeadingElement>;
    // The loan of the screen of origin.
    loan: Parameters<typeof buildLoanReminder>[0];
    // The address of the screen of the loan.
    loanHref: string;
    onBackToLoan: () => void;
};

// The two zones of the screen, over the chart and the table: the loan and what the user enters, then what it changes.
export default function EarlyRepaymentScreen({ titleRef, loan, loanHref, onBackToLoan }: EarlyRepaymentScreenProps) {
    const handleBack = (event: MouseEvent<HTMLAnchorElement>) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        onBackToLoan();
    };

    return (
        <>
            <div className={zones.formZone}>
                <div className={classes.heading}>
                    <Anchor href={loanHref} fw={600} className={classes.backLink} onClick={handleBack}>
                        <IconChevronLeft size={18} aria-hidden="true" />
                        Modifier ce prêt
                    </Anchor>
                    <Title order={1} className={`${zones.pageTitle} ${classes.title}`} ref={titleRef} tabIndex={-1}>
                        Simuler des remboursements anticipés
                    </Title>
                    <Text size="lg">
                        {buildLoanReminder(loan).map(({ text, isStrong }) =>
                            isStrong ? <strong key={text}>{text}</strong> : <Fragment key={text}>{text}</Fragment>
                        )}
                    </Text>
                </div>
            </div>
            <section className={zones.panel} aria-label="Résultat">
                <Title order={2} className={zones.panelTitle}>
                    Ce que vous gagnez
                </Title>
                <Text size="lg">Saisissez un versement pour voir la nouvelle date de fin et l’argent économisé.</Text>
                <Text size="sm" c="dimmed">
                    Le graphique et le tableau montrent votre prêt sans remboursement anticipé.
                </Text>
            </section>
        </>
    );
}
