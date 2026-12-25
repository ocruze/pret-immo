import { Anchor, Text, Title } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import { Fragment, type MouseEvent, type Ref } from "react";

import type { simulateEarlyRepayment } from "../../lib/earlyRepayment";
import { buildLoanReminder } from "../../lib/earlyRepaymentSummary";
import type { Loan } from "../../lib/loanDetail";
import { isPlainClick } from "../isPlainClick";
import LoanCosts from "./LoanCosts";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import classes from "./LoanDetail.module.css";

type LoanDetailProps = {
    titleRef: Ref<HTMLHeadingElement>;
    loan: Loan;
    // The link to the screen that the loan comes from.
    back: { href: string; label: string; onBack: () => void };
    // Null without a result of the simulation.
    simulation: ReturnType<typeof simulateEarlyRepayment> | null;
};

// The top of the detail of one loan: what it is, over the full width, then its costs.
export default function LoanDetail({ titleRef, loan, back, simulation }: LoanDetailProps) {
    // A real link, which the page follows without a new load.
    const followBack = (event: MouseEvent<HTMLAnchorElement>) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        back.onBack();
    };

    return (
        <>
            <div className={classes.header}>
                <Anchor href={back.href} fw={600} className={classes.backLink} onClick={followBack}>
                    <IconChevronLeft size={18} aria-hidden="true" />
                    {back.label}
                </Anchor>
                <Title order={1} className={`${zones.pageTitle} ${classes.title}`} ref={titleRef} tabIndex={-1}>
                    Votre prêt en détail
                </Title>
                <Text size="lg">
                    {buildLoanReminder(loan).map(({ text, isStrong }) =>
                        isStrong ? <strong key={text}>{text}</strong> : <Fragment key={text}>{text}</Fragment>
                    )}
                </Text>
            </div>
            <LoanCosts loan={loan} simulation={simulation} />
        </>
    );
}
