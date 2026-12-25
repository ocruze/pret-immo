import { useRef, useState } from "react";

import type { OneOffPaymentEffect } from "../../lib/earlyRepayment";
import { oneOffPaymentSection } from "../../lib/errorFields";

// A one-off payment of the form.
export type OneOffPaymentValues = {
    // Identifies the payment: it does not change when another one is removed.
    id: number;
    amount: number | string;
    installmentNumber: number | string;
    effect: OneOffPaymentEffect;
    // Null: the user did not change the field, which then follows the legal maximum.
    earlyRepaymentFee: number | string | null;
};

// What the user enters in the simulation of early repayments, and its open sections.
export function useEarlyRepayment() {
    const [oneOffPayments, setOneOffPayments] = useState<OneOffPaymentValues[]>([]);
    const [openSections, setOpenSections] = useState<string[]>([]);
    const nextId = useRef(1);
    // The month and the year of the browser at the first display. An empty month is "".
    const [firstMonth, setFirstMonth] = useState(() => String(new Date().getMonth() + 1));
    const [firstYear, setFirstYear] = useState<number | string>(() => new Date().getFullYear());
    const [increaseAmount, setIncreaseAmount] = useState<number | string>("");
    // Null: the user did not change the field, which then follows the duration of the loan.
    const [increaseStart, setIncreaseStart] = useState<number | string | null>(null);

    // The new payment takes the choice of the last one, and it is the only open one. Returns its identifier.
    const addOneOffPayment = () => {
        const id = nextId.current;
        nextId.current += 1;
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

    return {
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
