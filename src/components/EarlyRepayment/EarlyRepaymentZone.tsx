import { Text } from "@mantine/core";

import { buildEarlyRepaymentSummary, describeEarlyRepaymentStatus } from "../../lib/earlyRepaymentSummary";
import { describeErrorStatus, describeFieldsToCorrect } from "../../lib/errorFields";
import type { Loan } from "../../lib/loanDetail";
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

type EarlyRepaymentZoneProps = {
    earlyRepayment: EarlyRepaymentState;
    reading: EarlyRepaymentReading;
    loan: Loan;
};

// The zone of the simulation, under the costs: what the user enters, then what it changes.
export default function EarlyRepaymentZone({ earlyRepayment, reading, loan }: EarlyRepaymentZoneProps) {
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
    const status = simulation === null ? errorStatus : describeEarlyRepaymentStatus({ result, simulation, yearError, firstInstallment });

    return (
        <div id="simulation" className={`${zones.zones} ${classes.zone}`}>
            <div className={zones.formZone}>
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
                emptyContent={<Text size="lg">Saisissez une hausse ou un versement pour voir la nouvelle date de fin et l’argent économisé.</Text>}
                onFocusField={focusField}
            >
                {result !== null && <EarlyRepaymentResult result={result} />}
            </ResultPanel>
        </div>
    );
}
