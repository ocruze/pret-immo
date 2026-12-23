import { Anchor, Text, Title } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import { Fragment, type MouseEvent, type Ref } from "react";

import { buildEarlyRepaymentSummary, buildLoanReminder, describeEarlyRepaymentStatus } from "../../lib/earlyRepaymentSummary";
import { describeErrorStatus, describeFieldsToCorrect } from "../../lib/errorFields";
import { isPlainClick } from "../isPlainClick";
import CapacityCard from "../LoanCapacity/CapacityCard";
import ResultPanel, { ERROR_TITLE } from "../LoanCapacity/ResultPanel";
import { useFieldFocus } from "../LoanCapacity/useFieldFocus";
import EarlyRepaymentResult from "./EarlyRepaymentResult";
import FirstInstallmentFields from "./FirstInstallmentFields";
import InstallmentIncreaseFields from "./InstallmentIncreaseFields";
import OneOffPayments, { type ShownPayment } from "./OneOffPayments";
import type { EarlyRepaymentReading } from "./readEarlyRepayment";
import type { EarlyRepaymentState } from "./useEarlyRepayment";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import formClasses from "../LoanCapacity/LoanForm.module.css";
import classes from "./EarlyRepayment.module.css";

type EarlyRepaymentScreenProps = {
    titleRef: Ref<HTMLHeadingElement>;
    earlyRepayment: EarlyRepaymentState;
    reading: EarlyRepaymentReading;
    // The loan of the screen of origin.
    loan: Parameters<typeof buildLoanReminder>[0];
    // The address of the screen of the loan.
    loanHref: string;
    onBackToLoan: () => void;
};

// The two zones of the screen, over the chart and the table: the loan and what the user enters, then what it changes.
export default function EarlyRepaymentScreen({ titleRef, earlyRepayment, reading, loan, loanHref, onBackToLoan }: EarlyRepaymentScreenProps) {
    const { principal, insurance } = loan;
    const { totalMonths, inputs, increaseStart, errors, errorFields, yearError, firstInstallment, simulation } = reading;
    const { focusField, revealWhileClosing, handleSectionTransitionEnd } = useFieldFocus(earlyRepayment.openSections, earlyRepayment.setOpenSections);
    const hasErrors = errorFields.length > 0;
    const result = simulation === null ? null : buildEarlyRepaymentSummary({ simulation, insurance, firstInstallment });
    const payments: ShownPayment[] = earlyRepayment.oneOffPayments.map((values, index) => ({
        values,
        input: inputs[index],
        errors: errors.oneOffPayments[index],
        outcome: simulation?.oneOffPayments[index],
    }));

    // The year does not stop the calculation: it is not in the list of the errors.
    const errorStatus = [describeErrorStatus(ERROR_TITLE, errorFields), ...(yearError === undefined ? [] : [`${yearError}.`])].join(" ");
    const status = simulation === null ? errorStatus : describeEarlyRepaymentStatus({ result, simulation, yearError });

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
                <form className={formClasses.form} onSubmit={(event) => event.preventDefault()}>
                    <div className={classes.intro}>
                        <Text size="sm" c="dimmed">
                            Saisissez une hausse de mensualité, des versements, ou les deux.
                        </Text>
                        <FirstInstallmentFields state={earlyRepayment} yearError={yearError} />
                    </div>
                    <InstallmentIncreaseFields
                        amount={earlyRepayment.increaseAmount}
                        onAmountChange={earlyRepayment.setIncreaseAmount}
                        start={increaseStart}
                        onStartChange={earlyRepayment.setIncreaseStart}
                        errors={errors.installmentIncrease}
                        status={simulation?.installmentIncrease}
                        totalMonths={totalMonths}
                        firstInstallment={firstInstallment}
                    />
                    <OneOffPayments
                        payments={payments}
                        state={earlyRepayment}
                        principal={principal}
                        totalMonths={totalMonths}
                        firstInstallment={firstInstallment}
                        hasErrors={hasErrors}
                        onRevealNewField={revealWhileClosing}
                        onSectionTransitionEnd={handleSectionTransitionEnd}
                    />
                </form>
            </div>
            <ResultPanel
                title="Ce que vous gagnez"
                status={status}
                errorFields={errorFields}
                errorIntro={`${describeFieldsToCorrect(errorFields.length)} pour voir ce que vous gagnez :`}
                blockerMessage={null}
                card={result === null ? null : <CapacityCard {...result.card} isAmountWrapping />}
                emptyContent={
                    <>
                        <Text size="lg">Saisissez une hausse ou un versement pour voir la nouvelle date de fin et l’argent économisé.</Text>
                        <Text size="sm" c="dimmed">
                            Le graphique et le tableau montrent votre prêt sans remboursement anticipé.
                        </Text>
                    </>
                }
                onFocusField={focusField}
            >
                {result !== null && <EarlyRepaymentResult result={result} />}
            </ResultPanel>
        </>
    );
}
