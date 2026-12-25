import { Switch, Text, Title } from "@mantine/core";
import { useId, type RefObject } from "react";
import { flushSync } from "react-dom";

import { buildEarlyRepaymentSummary, describeEarlyRepaymentStatus } from "../../lib/earlyRepaymentSummary";
import { describeErrorStatus, describeFieldsToCorrect, type ErrorFieldName } from "../../lib/errorFields";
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
import classes from "./EarlyRepayment.module.css";

type EarlyRepaymentZoneProps = {
    earlyRepayment: EarlyRepaymentState;
    // Null: the switch is off, and nothing of the simulation is read.
    reading: EarlyRepaymentReading | null;
    loan: Loan;
    switchRef: RefObject<HTMLInputElement | null>;
    onToggle: (isOn: boolean) => void;
};

// The zone of the simulation, under the costs: its switch, then what the user enters, then what it changes.
// The switch keeps its place in the page: it is the same element with the simulation on or off.
export default function EarlyRepaymentZone({ earlyRepayment, reading, loan, switchRef, onToggle }: EarlyRepaymentZoneProps) {
    const switchId = useId();
    const helpId = useId();
    const { focusField, revealWhileClosing, handleSectionTransitionEnd } = useFieldFocus(earlyRepayment.openSections, earlyRepayment.setOpenSections);
    const isOn = reading !== null;

    // The simulation changes the costs, over the switch: the page scrolls by the same height, so that the switch keeps its place on the screen.
    const toggle = (input: HTMLInputElement) => {
        const { top } = input.getBoundingClientRect();
        flushSync(() => onToggle(input.checked));
        window.scrollBy(0, input.getBoundingClientRect().top - top);
    };

    return (
        <div id="simulation" className={isOn ? `${zones.zones} ${classes.zone}` : classes.zone}>
            <div className={`${zones.formZone} ${isOn ? classes.entries : classes.closed}`}>
                <div className={classes.switchHeader}>
                    <div className={classes.switchRow}>
                        <Title order={2} className={`${zones.panelTitle} ${classes.switchTitle}`}>
                            <label htmlFor={switchId}>Simuler des remboursements anticipés</label>
                        </Title>
                        <Switch
                            ref={switchRef}
                            id={switchId}
                            checked={isOn}
                            onChange={(event) => toggle(event.currentTarget)}
                            aria-describedby={helpId}
                            // Right angles, without the dot of Mantine in the thumb.
                            radius={0}
                            withThumbIndicator={false}
                            classNames={{
                                root: classes.switch,
                                body: classes.switchBody,
                                input: classes.switchInput,
                                track: classes.track,
                                thumb: classes.thumb,
                                trackLabel: classes.trackLabel,
                            }}
                        />
                    </div>
                    <Text id={helpId}>Facultatif. Testez une hausse de la mensualité, des versements en une fois, ou les deux.</Text>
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
            {reading !== null && <SimulationGain reading={reading} insurance={loan.insurance} onFocusField={focusField} />}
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
    const payments: ShownPayment[] = earlyRepayment.oneOffPayments.map((values, index) => ({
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
    reading: EarlyRepaymentReading;
    insurance: Loan["insurance"];
    onFocusField: (name: ErrorFieldName) => void;
};

// What the simulation changes.
function SimulationGain({ reading, insurance, onFocusField }: SimulationGainProps) {
    const { errorFields, yearError, firstInstallment, simulation } = reading;
    const result = simulation === null ? null : buildEarlyRepaymentSummary({ simulation, insurance, firstInstallment });
    // The year does not stop the calculation: it is not in the list of the errors.
    const errorStatus = [describeErrorStatus(ERROR_TITLE, errorFields), ...(yearError === undefined ? [] : [`${yearError}.`])].join(" ");
    const status = simulation === null ? errorStatus : describeEarlyRepaymentStatus({ result, simulation, yearError, firstInstallment });

    return (
        <ResultPanel
            title="Ce que vous gagnez"
            status={status}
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
