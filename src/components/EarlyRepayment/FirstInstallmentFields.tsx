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

// The start of the loan: the month and the year of its first installment, which give its dates.
export default function FirstInstallmentFields({ state, yearError }: FirstInstallmentFieldsProps) {
    const helpId = useId();

    return (
        <fieldset className={classes.firstInstallment} aria-describedby={helpId}>
            <legend className={classes.startLegend}>Début du prêt</legend>
            <Text id={helpId} size="sm" c="dimmed" mb="md">
                Mois de la première mensualité. Sert à afficher les dates, ne change pas les montants.
            </Text>
            <div className={classes.dateFields}>
                <NativeSelect
                    label="Mois"
                    data={MONTHS}
                    value={state.values.firstMonth}
                    onChange={(event) => state.change({ firstMonth: event.currentTarget.value })}
                    classNames={{ label: inputClasses.label, input: inputClasses.input }}
                />
                <FrenchNumberInput
                    label="Année"
                    description={FIRST_YEAR_HELP}
                    value={state.values.firstYear}
                    onChange={(firstYear) => state.change({ firstYear })}
                    error={yearError}
                />
            </div>
        </fieldset>
    );
}
