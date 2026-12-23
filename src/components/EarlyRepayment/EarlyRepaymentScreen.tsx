import { Anchor, Text, Title } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import { Fragment, type MouseEvent, type Ref } from "react";

import { getDefaultIncreaseStart, simulateEarlyRepayment, validateEarlyRepayment, type OneOffPaymentInput } from "../../lib/earlyRepayment";
import { buildEarlyRepaymentSummary, buildLoanReminder } from "../../lib/earlyRepaymentSummary";
import { listInstallmentIncreaseErrorFields, listOneOffPaymentErrorFields } from "../../lib/errorFields";
import { readFirstInstallment } from "../../lib/installmentDate";
import { numberFromInput } from "../../lib/number";
import { isPlainClick } from "../isPlainClick";
import CapacityCard from "../LoanCapacity/CapacityCard";
import ResultPanel, { ERROR_TITLE } from "../LoanCapacity/ResultPanel";
import { useFieldFocus } from "../LoanCapacity/useFieldFocus";
import EarlyRepaymentResult from "./EarlyRepaymentResult";
import FirstInstallmentFields from "./FirstInstallmentFields";
import InstallmentIncreaseFields from "./InstallmentIncreaseFields";
import OneOffPayments, { type ShownPayment } from "./OneOffPayments";
import type { EarlyRepaymentState, OneOffPaymentValues } from "./useEarlyRepayment";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import formClasses from "../LoanCapacity/LoanForm.module.css";
import classes from "./EarlyRepayment.module.css";

const toInput = ({ amount, installmentNumber, effect, earlyRepaymentFee }: OneOffPaymentValues): OneOffPaymentInput => ({
    amount: numberFromInput(amount),
    installmentNumber: numberFromInput(installmentNumber),
    effect,
    // An emptied field counts as 0 €: only an unchanged one follows the legal maximum.
    earlyRepaymentFee: earlyRepaymentFee === null ? undefined : (numberFromInput(earlyRepaymentFee) ?? 0),
});

type EarlyRepaymentScreenProps = {
    titleRef: Ref<HTMLHeadingElement>;
    earlyRepayment: EarlyRepaymentState;
    // The loan of the screen of origin.
    loan: Parameters<typeof buildLoanReminder>[0];
    // The address of the screen of the loan.
    loanHref: string;
    onBackToLoan: () => void;
};

// The two zones of the screen, over the chart and the table: the loan and what the user enters, then what it changes.
export default function EarlyRepaymentScreen({ titleRef, earlyRepayment, loan, loanHref, onBackToLoan }: EarlyRepaymentScreenProps) {
    const { principal, interestRate, durationYears, insurance } = loan;
    const totalMonths = durationYears * 12;
    const { focusField, revealWhileClosing, handleSectionTransitionEnd } = useFieldFocus(earlyRepayment.openSections, earlyRepayment.setOpenSections);

    const inputs = earlyRepayment.oneOffPayments.map(toInput);
    const increaseStart = earlyRepayment.increaseStart ?? getDefaultIncreaseStart(totalMonths);
    const installmentIncrease = { amount: numberFromInput(earlyRepayment.increaseAmount), installmentNumber: numberFromInput(increaseStart) };
    const firstYear = numberFromInput(earlyRepayment.firstYear);
    const errors = validateEarlyRepayment({ oneOffPayments: inputs, installmentIncrease, firstYear, totalMonths });
    // The year of the first installment only serves the dates: its error keeps the result, and it is not in this list.
    const errorFields = [
        ...listInstallmentIncreaseErrorFields(errors.installmentIncrease),
        ...listOneOffPaymentErrorFields(earlyRepayment.oneOffPayments.map(({ id }, index) => ({ id, errors: errors.oneOffPayments[index] }))),
    ];
    const hasErrors = errorFields.length > 0;
    const firstInstallment = readFirstInstallment(numberFromInput(earlyRepayment.firstMonth), firstYear);
    const simulation = hasErrors
        ? null
        : simulateEarlyRepayment({ principal, interestRate, totalMonths, insurance, installmentIncrease, oneOffPayments: inputs });
    const result = simulation === null ? null : buildEarlyRepaymentSummary({ simulation, insurance, firstInstallment });
    const payments: ShownPayment[] = earlyRepayment.oneOffPayments.map((values, index) => ({
        values,
        input: inputs[index],
        errors: errors.oneOffPayments[index],
        outcome: simulation?.oneOffPayments[index],
    }));

    const status = hasErrors ? `${ERROR_TITLE}. Champs à corriger : ${errorFields.map((field) => field.label).join(", ")}.` : (result?.status ?? "");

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
                            Tous les champs sont facultatifs. Vous pouvez cumuler une hausse de mensualité et des versements.
                        </Text>
                        <FirstInstallmentFields state={earlyRepayment} yearError={errors.firstYear} />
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
                errorIntro={`${errorFields.length === 1 ? "Corrigez ce champ" : "Corrigez ces champs"} pour voir ce que vous gagnez :`}
                blockerMessage={null}
                card={result === null ? null : <CapacityCard {...result.card} isAmountWrapping />}
                emptyContent={
                    <>
                        <Text size="lg">Saisissez un versement pour voir la nouvelle date de fin et l’argent économisé.</Text>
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
