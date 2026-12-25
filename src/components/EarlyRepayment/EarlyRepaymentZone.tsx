import { Text, Title, VisuallyHidden } from "@mantine/core";
import { useId, useRef, type RefObject } from "react";

import { buildEarlyRepaymentSummary, describeEarlyRepaymentStatus, type EarlyRepaymentSummary } from "../../lib/earlyRepaymentSummary";
import { describeErrorStatus, describeFieldsToCorrect, type ErrorField, type ErrorFieldName } from "../../lib/errorFields";
import { describeSimulationOff, type Loan } from "../../lib/loanDetail";
import CapacityCard from "../LoanCapacity/CapacityCard";
import ResultPanel, { ERROR_TITLE } from "../LoanCapacity/ResultPanel";
import { useFieldFocus } from "../LoanCapacity/useFieldFocus";
import EarlyRepaymentResult from "./EarlyRepaymentResult";
import FirstInstallmentFields from "./FirstInstallmentFields";
import InstallmentIncreaseFields from "./InstallmentIncreaseFields";
import OneOffPayments, { type ShownPayment } from "./OneOffPayments";
import type { EarlyRepaymentReading } from "./readEarlyRepayment";
import type { EarlyRepaymentState } from "./useEarlyRepayment";
import { useStillZone } from "./useStillZone";

import zones from "../LoanCapacity/LoanCapacity.module.css";
import classes from "./EarlyRepayment.module.css";

type EarlyRepaymentZoneProps = {
    earlyRepayment: EarlyRepaymentState;
    // Null: the switch is off, and nothing of the simulation is read.
    reading: EarlyRepaymentReading | null;
    loan: Loan;
    switchRef: RefObject<HTMLInputElement | null>;
    onToggle: (isOn: boolean) => void;
};

const summarizeReading = ({ simulation, firstInstallment }: EarlyRepaymentReading, { insurance }: Loan): EarlyRepaymentSummary | null =>
    simulation === null ? null : buildEarlyRepaymentSummary({ simulation, insurance, firstInstallment });

// The message for screen readers with the simulation on. The year does not stop the calculation: it is not in the list of the errors.
const describeReading = ({ errorFields, yearError, firstInstallment, simulation }: EarlyRepaymentReading, result: EarlyRepaymentSummary | null): string =>
    simulation === null
        ? [describeErrorStatus(ERROR_TITLE, errorFields), ...(yearError === undefined ? [] : [`${yearError}.`])].join(" ")
        : describeEarlyRepaymentStatus({ result, simulation, yearError, firstInstallment });

// The zone of the simulation, under the costs: its switch, then what the user enters, then what it changes.
// The switch keeps its place in the page: it is the same element with the simulation on or off.
export default function EarlyRepaymentZone({ earlyRepayment, reading, loan, switchRef, onToggle }: EarlyRepaymentZoneProps) {
    const switchId = useId();
    const helpId = useId();
    const { focusField, revealWhileClosing, handleSectionTransitionEnd } = useFieldFocus(earlyRepayment.openSections, earlyRepayment.setOpenSections);
    const isOn = reading !== null;
    const zone = useRef<HTMLDivElement>(null);
    const holdPlace = useStillZone(zone);
    const result = reading === null ? null : summarizeReading(reading, loan);

    return (
        <div
            ref={zone}
            id="simulation"
            className={isOn ? `${zones.zones} ${classes.zone}` : classes.zone}
            onInputCapture={holdPlace}
            onClickCapture={holdPlace}
        >
            <div className={`${zones.formZone} ${isOn ? classes.entries : classes.closed}`}>
                <div className={classes.switchHeader}>
                    <div className={classes.switchRow}>
                        <Title order={2} className={`${zones.panelTitle} ${classes.switchTitle}`}>
                            <label htmlFor={switchId}>Simuler des remboursements anticipés</label>
                        </Title>
                        {/* A native field: the Switch of Mantine puts a block inside a label, which HTML does not allow. */}
                        <span className={classes.switch}>
                            <input
                                ref={switchRef}
                                id={switchId}
                                type="checkbox"
                                // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- a native checkbox gives its state: HTML forbids `aria-checked` on it
                                role="switch"
                                className={classes.switchInput}
                                checked={isOn}
                                onChange={(event) => onToggle(event.currentTarget.checked)}
                                aria-describedby={helpId}
                            />
                            <span className={classes.track} aria-hidden="true">
                                <span className={classes.thumb} />
                            </span>
                        </span>
                    </div>
                    <Text id={helpId}>Facultatif. Testez une hausse de la mensualité, des versements en une fois, ou les deux.</Text>
                    {/* Always in the page, with the simulation on or off: screen readers read each change of the message. */}
                    {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the status role */}
                    <VisuallyHidden role="status">{reading === null ? describeSimulationOff(loan) : describeReading(reading, result)}</VisuallyHidden>
                </div>
                {reading !== null && (
                    <SimulationForm
                        earlyRepayment={earlyRepayment}
                        reading={reading}
                        loan={loan}
                        onRevealNewField={revealWhileClosing}
                        onSectionTransitionEnd={handleSectionTransitionEnd}
                    />
                )}
            </div>
            {reading !== null && <SimulationGain result={result} errorFields={reading.errorFields} onFocusField={focusField} />}
        </div>
    );
}

type SimulationFormProps = {
    earlyRepayment: EarlyRepaymentState;
    reading: EarlyRepaymentReading;
    loan: Loan;
    onRevealNewField: (name: ErrorFieldName) => void;
    onSectionTransitionEnd: (section: string) => void;
};

// What the user enters.
function SimulationForm({ earlyRepayment, reading, loan, onRevealNewField, onSectionTransitionEnd }: SimulationFormProps) {
    const { totalMonths, inputs, increaseStart, errors, errorFields, yearError, firstInstallment, simulation } = reading;
    const payments: ShownPayment[] = earlyRepayment.values.oneOffPayments.map((values, index) => ({
        values,
        input: inputs[index],
        errors: errors.oneOffPayments[index],
        outcome: simulation?.oneOffPayments[index],
    }));

    return (
        <form className={classes.form} onSubmit={(event) => event.preventDefault()}>
            <div className={classes.block}>
                <FirstInstallmentFields state={earlyRepayment} yearError={yearError} />
            </div>
            <InstallmentIncreaseFields
                amount={earlyRepayment.values.increaseAmount}
                onAmountChange={(increaseAmount) => earlyRepayment.change({ increaseAmount })}
                start={increaseStart}
                onStartChange={(start) => earlyRepayment.change({ increaseStart: start })}
                errors={errors.installmentIncrease}
                status={simulation?.installmentIncrease}
                totalMonths={totalMonths}
                firstInstallment={firstInstallment}
            />
            <OneOffPayments
                payments={payments}
                state={earlyRepayment}
                principal={loan.principal}
                totalMonths={totalMonths}
                firstInstallment={firstInstallment}
                hasErrors={errorFields.length > 0}
                onRevealNewField={onRevealNewField}
                onSectionTransitionEnd={onSectionTransitionEnd}
            />
        </form>
    );
}

type SimulationGainProps = {
    result: EarlyRepaymentSummary | null;
    errorFields: ErrorField[];
    onFocusField: (name: ErrorFieldName) => void;
};

// What the simulation changes. Its message for screen readers is under the switch.
function SimulationGain({ result, errorFields, onFocusField }: SimulationGainProps) {
    return (
        <ResultPanel
            title="Ce que vous gagnez"
            errorFields={errorFields}
            errorIntro={`${describeFieldsToCorrect(errorFields.length)} pour voir ce que vous gagnez :`}
            blockerMessage={null}
            card={result === null ? null : <CapacityCard {...result.card} isAmountWrapping />}
            emptyContent={<Text size="lg">Saisissez une hausse ou ajoutez un versement pour voir la nouvelle date de fin et l’argent économisé.</Text>}
            onFocusField={onFocusField}
        >
            {result !== null && <EarlyRepaymentResult result={result} />}
        </ResultPanel>
    );
}
