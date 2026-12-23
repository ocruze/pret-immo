import { NativeSelect, Text } from "@mantine/core";
import { useId } from "react";

import { FIRST_YEAR_HELP, MONTH_NAMES } from "../../lib/installmentDate";
import FrenchNumberInput from "../LoanCapacity/FrenchNumberInput";
import type { EarlyRepaymentState } from "./useEarlyRepayment";

import inputClasses from "../LoanCapacity/FrenchNumberInput.module.css";
import classes from "./EarlyRepayment.module.css";

// Without the month, the screen shows no date.
const MONTHS = [{ value: "", label: "Non précisé" }, ...MONTH_NAMES.map((label, index) => ({ value: String(index + 1), label }))];

type FirstInstallmentFieldsProps = {
    state: EarlyRepaymentState;
    yearError: string | undefined;
};

// The month and the year of the first installment, which give the dates of the loan.
export default function FirstInstallmentFields({ state, yearError }: FirstInstallmentFieldsProps) {
    const helpId = useId();

    return (
        <fieldset className={classes.firstInstallment} aria-describedby={helpId}>
            <legend className={classes.legend}>Première mensualité</legend>
            <div className={classes.dateFields}>
                <NativeSelect
                    label="Mois"
                    data={MONTHS}
                    value={state.firstMonth}
                    onChange={(event) => state.setFirstMonth(event.currentTarget.value)}
                    classNames={{ label: inputClasses.label, input: inputClasses.input }}
                />
                <FrenchNumberInput label="Année" description={FIRST_YEAR_HELP} value={state.firstYear} onChange={state.setFirstYear} error={yearError} />
            </div>
            <Text id={helpId} size="sm" c="dimmed">
                Pour afficher les dates, comme la fin du prêt.
            </Text>
        </fieldset>
    );
}
