import { Accordion, Anchor, Button, Text, VisuallyHidden } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { useRef } from "react";
import { flushSync } from "react-dom";

import type { OneOffPaymentErrors, OneOffPaymentInput, OneOffPaymentOutcome } from "../../lib/earlyRepayment";
import { describeEarlyRepaymentFee, describeInstallmentNumber, describeOneOffPayment, describeRefusableAmount } from "../../lib/earlyRepaymentSummary";
import { ONE_OFF_PAYMENT_LABELS, oneOffPaymentFieldName, oneOffPaymentSection, type ErrorFieldName } from "../../lib/errorFields";
import type { FirstInstallment } from "../../lib/installmentDate";
import FrenchNumberInput from "../LoanCapacity/FrenchNumberInput";
import EffectChoice from "./EffectChoice";
import EntryHeader from "./EntryHeader";
import type { EarlyRepaymentState, OneOffPaymentValues } from "./useEarlyRepayment";

import formClasses from "../LoanCapacity/LoanForm.module.css";
import classes from "./EarlyRepayment.module.css";

// A payment of the form, with what the calculation says about it.
export type ShownPayment = {
    values: OneOffPaymentValues;
    input: OneOffPaymentInput;
    errors: OneOffPaymentErrors;
    // Undefined while a field is in error: nothing is calculated.
    outcome: OneOffPaymentOutcome | undefined;
};

type PaymentProps = {
    payment: ShownPayment;
    rank: number;
    isOpen: boolean;
    principal: number;
    totalMonths: number;
    firstInstallment: FirstInstallment | undefined;
    hasErrors: boolean;
    onChange: (changes: Partial<OneOffPaymentValues>) => void;
    onRemove: () => void;
    onTransitionEnd: (section: string) => void;
};

function Payment({ payment, rank, isOpen, principal, totalMonths, firstInstallment, hasErrors, onChange, onRemove, onTransitionEnd }: PaymentProps) {
    const { values, input, errors, outcome } = payment;
    const section = oneOffPaymentSection(values.id);
    const feeId = oneOffPaymentFieldName(values.id, "earlyRepaymentFee");
    const { summary, problem } = describeOneOffPayment({ input, outcome, hasError: Object.keys(errors).length > 0, isOpen });
    const fee = describeEarlyRepaymentFee({ entered: values.earlyRepaymentFee, outcome, hasErrors });

    const restoreFee = () => {
        // The button leaves the page: the field takes the focus.
        document.getElementById(feeId)?.focus();
        onChange({ earlyRepaymentFee: null });
    };

    return (
        <Accordion.Item value={section}>
            <Accordion.Control>
                {/* The lines are blocks: the spaces only separate the words for the text of the page and the screen readers. */}
                <span className={classes.paymentName}>Versement {rank}</span>{" "}
                <span className={classes.paymentSummary} data-error={Object.keys(errors).length > 0 || undefined}>
                    {summary}
                </span>
                {problem !== undefined && (
                    <>
                        {" "}
                        <span className={classes.paymentProblem}>{problem}</span>
                    </>
                )}
            </Accordion.Control>
            {/* A closed payment takes the focus on a field only when its opening is over. */}
            <Accordion.Panel onTransitionEnd={() => onTransitionEnd(section)}>
                <div className={classes.paymentContent}>
                    <div className={formClasses.fields}>
                        <FrenchNumberInput
                            id={oneOffPaymentFieldName(values.id, "amount")}
                            label={ONE_OFF_PAYMENT_LABELS.amount}
                            unit="€"
                            description="Vérifiez si votre contrat fixe un montant minimum."
                            value={values.amount}
                            onChange={(amount) => onChange({ amount })}
                            error={errors.amount}
                        />
                        <FrenchNumberInput
                            id={oneOffPaymentFieldName(values.id, "installmentNumber")}
                            label={ONE_OFF_PAYMENT_LABELS.installmentNumber}
                            description={
                                errors.installmentNumber === undefined
                                    ? describeInstallmentNumber(input.installmentNumber, totalMonths, firstInstallment)
                                    : undefined
                            }
                            value={values.installmentNumber}
                            onChange={(installmentNumber) => onChange({ installmentNumber })}
                            error={errors.installmentNumber}
                        />
                    </div>

                    {outcome?.status === "counted" && outcome.isAtMostTenPercent && (
                        <Text size="sm" fw={600} c="attention" className={classes.warning}>
                            {describeRefusableAmount(principal)}
                        </Text>
                    )}

                    <EffectChoice value={values.effect} onChange={(effect) => onChange({ effect })} />

                    <div className={classes.fee}>
                        <FrenchNumberInput
                            id={feeId}
                            label={ONE_OFF_PAYMENT_LABELS.earlyRepaymentFee}
                            unit="€"
                            description={fee.help}
                            value={fee.value}
                            onChange={(earlyRepaymentFee) => onChange({ earlyRepaymentFee })}
                            error={errors.earlyRepaymentFee}
                        />
                        {fee.restore !== undefined && (
                            <Anchor component="button" type="button" fw={600} className={classes.restore} onClick={restoreFee}>
                                {fee.restore}
                            </Anchor>
                        )}
                    </div>

                    <Button variant="outline" color="red" classNames={{ root: classes.paymentButton, label: classes.paymentButtonLabel }} onClick={onRemove}>
                        Supprimer ce versement
                        {/* Several payments can be open: a list of the buttons must tell them apart. */}
                        <VisuallyHidden component="span"> (versement {rank})</VisuallyHidden>
                    </Button>
                </div>
            </Accordion.Panel>
        </Accordion.Item>
    );
}

type OneOffPaymentsProps = {
    payments: ShownPayment[];
    state: EarlyRepaymentState;
    principal: number;
    totalMonths: number;
    firstInstallment: FirstInstallment | undefined;
    hasErrors: boolean;
    // Puts the focus on a field that is visible, and keeps it on the screen while the other payments close.
    onRevealNewField: (name: ErrorFieldName) => void;
    // Called when a payment has finished opening or closing.
    onSectionTransitionEnd: (section: string) => void;
};

export default function OneOffPayments({
    payments,
    state,
    principal,
    totalMonths,
    firstInstallment,
    hasErrors,
    onRevealNewField,
    onSectionTransitionEnd,
}: OneOffPaymentsProps) {
    const addButton = useRef<HTMLButtonElement>(null);

    // The new payment is in the page, open, before its amount takes the focus. The other ones close.
    const add = () => {
        const id = flushSync(state.addOneOffPayment);
        onRevealNewField(oneOffPaymentFieldName(id, "amount"));
    };

    const remove = (id: number) => {
        flushSync(() => state.removeOneOffPayment(id));
        addButton.current?.focus();
    };

    return (
        <div className={`${classes.block} ${classes.payments}`}>
            <EntryHeader
                frequency="Ponctuel"
                title="Versements en une fois"
                help={"Une somme en plus, au moment de votre choix. Exemple\u00A0: 20\u202F000\u00A0€ après 5 ans."}
            />
            {payments.length > 0 && (
                <Accordion
                    multiple
                    order={4}
                    value={state.openSections}
                    onChange={state.setOpenSections}
                    classNames={{ root: classes.paymentList, item: classes.payment, control: classes.paymentControl, content: classes.paymentPanel }}
                >
                    {payments.map((payment, index) => (
                        <Payment
                            key={payment.values.id}
                            payment={payment}
                            rank={index + 1}
                            isOpen={state.openSections.includes(oneOffPaymentSection(payment.values.id))}
                            principal={principal}
                            totalMonths={totalMonths}
                            firstInstallment={firstInstallment}
                            hasErrors={hasErrors}
                            onChange={(changes) => state.changeOneOffPayment(payment.values.id, changes)}
                            onRemove={() => remove(payment.values.id)}
                            onTransitionEnd={onSectionTransitionEnd}
                        />
                    ))}
                </Accordion>
            )}
            <Button
                ref={addButton}
                variant="outline"
                leftSection={<IconPlus size={18} aria-hidden="true" />}
                classNames={{ root: classes.paymentButton, label: classes.paymentButtonLabel }}
                onClick={add}
            >
                Ajouter un versement
            </Button>
        </div>
    );
}
