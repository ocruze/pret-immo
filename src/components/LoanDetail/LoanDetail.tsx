import { Anchor, Text, Title } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import { Fragment, type MouseEvent, type Ref } from "react";

import { buildLoanReminder } from "../../lib/earlyRepaymentSummary";
import type { Loan } from "../../lib/loanDetail";
import type { LoanView } from "../../lib/objective";
import EarlyRepaymentScreen from "../EarlyRepayment/EarlyRepaymentScreen";
import type { EarlyRepaymentReading } from "../EarlyRepayment/readEarlyRepayment";
import type { EarlyRepaymentState } from "../EarlyRepayment/useEarlyRepayment";
import { isPlainClick } from "../isPlainClick";
import LoanCosts from "./LoanCosts";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import classes from "./LoanDetail.module.css";

const VIEWS: { value: LoanView; name: string }[] = [
    { value: "costs", name: "Coûts du prêt" },
    { value: "earlyRepayment", name: "Remboursements anticipés" },
];

type LoanDetailProps = {
    titleRef: Ref<HTMLHeadingElement>;
    loan: Loan;
    // The link to the screen that the loan comes from.
    back: { href: string; label: string; onBack: () => void };
    view: LoanView;
    viewHref: (view: LoanView) => string;
    onViewSelect: (view: LoanView) => void;
    earlyRepayment: EarlyRepaymentState;
    // Null on the view of the costs.
    reading: EarlyRepaymentReading | null;
};

// One loan in detail: what it is and the views, over the full width, then the two zones of the view.
// The header stays in the page when the view changes: the link that was chosen keeps the focus.
export default function LoanDetail({ titleRef, loan, back, view, viewHref, onViewSelect, earlyRepayment, reading }: LoanDetailProps) {
    const { principal, interestRate, durationYears, insurance, simulation } = loan;
    const reminder = buildLoanReminder({
        principal,
        interestRate,
        durationYears,
        installment: simulation.installment,
        firstPremium: simulation.insurancePerMonth[0] ?? 0,
        insurance,
    });

    // A real link, which the page follows without a new load.
    const follow = (event: MouseEvent<HTMLAnchorElement>, move: () => void) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        move();
    };

    return (
        <>
            <div className={classes.header}>
                <div className={classes.heading}>
                    <Anchor href={back.href} fw={600} className={classes.backLink} onClick={(event) => follow(event, back.onBack)}>
                        <IconChevronLeft size={18} aria-hidden="true" />
                        {back.label}
                    </Anchor>
                    <Title order={1} className={`${zones.pageTitle} ${classes.title}`} ref={titleRef} tabIndex={-1}>
                        Votre prêt en détail
                    </Title>
                    <Text size="lg">
                        {reminder.map(({ text, isStrong }) => (isStrong ? <strong key={text}>{text}</strong> : <Fragment key={text}>{text}</Fragment>))}
                    </Text>
                </div>
                <nav aria-label="Vues du prêt" className={classes.views}>
                    {VIEWS.map(({ value, name }) => (
                        <a
                            key={value}
                            href={viewHref(value)}
                            className={classes.view}
                            aria-current={value === view ? "page" : undefined}
                            onClick={(event) => follow(event, () => onViewSelect(value))}
                        >
                            {name}
                        </a>
                    ))}
                </nav>
            </div>
            <div className={zones.zones}>
                {reading === null ? <LoanCosts loan={loan} /> : <EarlyRepaymentScreen earlyRepayment={earlyRepayment} reading={reading} loan={loan} />}
            </div>
        </>
    );
}
