import { useState } from "react";

import { oneOffPaymentSection } from "../../lib/errorFields";
import type { EarlyRepaymentValues, OneOffPaymentValues } from "../../lib/savedInputs";

// What the user enters in the simulation of early repayments, and its open sections.
export function useEarlyRepayment(initial: EarlyRepaymentValues) {
    const [oneOffPayments, setOneOffPayments] = useState(initial.oneOffPayments);
    const [openSections, setOpenSections] = useState<string[]>([]);
    const [firstMonth, setFirstMonth] = useState(initial.firstMonth);
    const [firstYear, setFirstYear] = useState(initial.firstYear);
    const [increaseAmount, setIncreaseAmount] = useState(initial.increaseAmount);
    const [increaseStart, setIncreaseStart] = useState(initial.increaseStart);

    // The new payment takes the choice of the last one, and it is the only open one. Returns its identifier.
    const addOneOffPayment = () => {
        // Never the identifier of another payment, whatever the payments that the page starts with.
        const id = Math.max(0, ...oneOffPayments.map((payment) => payment.id)) + 1;
        const effect = oneOffPayments.at(-1)?.effect ?? "shorten";
        setOneOffPayments([...oneOffPayments, { id, amount: "", installmentNumber: "", effect, earlyRepaymentFee: null }]);
        setOpenSections([oneOffPaymentSection(id)]);
        return id;
    };

    const changeOneOffPayment = (id: number, changes: Partial<OneOffPaymentValues>) =>
        setOneOffPayments((payments) => payments.map((payment) => (payment.id === id ? { ...payment, ...changes } : payment)));

    const removeOneOffPayment = (id: number) => {
        setOneOffPayments((payments) => payments.filter((payment) => payment.id !== id));
        setOpenSections((sections) => sections.filter((section) => section !== oneOffPaymentSection(id)));
    };

    // All the values at once. The open sections stay.
    const replaceValues = (values: EarlyRepaymentValues) => {
        setOneOffPayments(values.oneOffPayments);
        setFirstMonth(values.firstMonth);
        setFirstYear(values.firstYear);
        setIncreaseAmount(values.increaseAmount);
        setIncreaseStart(values.increaseStart);
    };

    return {
        replaceValues,
        firstMonth,
        setFirstMonth,
        firstYear,
        setFirstYear,
        increaseAmount,
        setIncreaseAmount,
        increaseStart,
        setIncreaseStart,
        oneOffPayments,
        openSections,
        setOpenSections,
        addOneOffPayment,
        changeOneOffPayment,
        removeOneOffPayment,
    };
}

export type EarlyRepaymentState = ReturnType<typeof useEarlyRepayment>;
