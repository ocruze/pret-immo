import { useState } from "react";

import { oneOffPaymentSection } from "../../lib/errorFields";
import type { EarlyRepaymentValues, OneOffPaymentValues } from "../../lib/savedInputs";

// What the user enters in the simulation of early repayments, and its open sections.
export function useEarlyRepayment(initial: EarlyRepaymentValues) {
    const [values, setValues] = useState(initial);
    const [openSections, setOpenSections] = useState<string[]>([]);

    const change = (changes: Partial<EarlyRepaymentValues>) => setValues((current) => ({ ...current, ...changes }));

    // The new payment takes the choice of the last one, and it is the only open one. Returns its identifier.
    const addOneOffPayment = () => {
        const { oneOffPayments } = values;
        // Never the identifier of another payment, whatever the payments that the page starts with.
        const id = Math.max(0, ...oneOffPayments.map((payment) => payment.id)) + 1;
        const effect = oneOffPayments.at(-1)?.effect ?? "shorten";
        change({ oneOffPayments: [...oneOffPayments, { id, amount: "", installmentNumber: "", effect, earlyRepaymentFee: null }] });
        setOpenSections([oneOffPaymentSection(id)]);
        return id;
    };

    const updatePayments = (update: (payments: OneOffPaymentValues[]) => OneOffPaymentValues[]) =>
        setValues((current) => ({ ...current, oneOffPayments: update(current.oneOffPayments) }));

    const changeOneOffPayment = (id: number, changes: Partial<OneOffPaymentValues>) =>
        updatePayments((payments) => payments.map((payment) => (payment.id === id ? { ...payment, ...changes } : payment)));

    const removeOneOffPayment = (id: number) => {
        updatePayments((payments) => payments.filter((payment) => payment.id !== id));
        setOpenSections((sections) => sections.filter((section) => section !== oneOffPaymentSection(id)));
    };

    return {
        values,
        change,
        // All the values at once. The open sections stay.
        replaceValues: setValues,
        openSections,
        setOpenSections,
        addOneOffPayment,
        changeOneOffPayment,
        removeOneOffPayment,
    };
}

export type EarlyRepaymentState = ReturnType<typeof useEarlyRepayment>;
