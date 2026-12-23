import type { InstallmentIncreaseErrors, InstallmentIncreaseStatus } from "../../lib/earlyRepayment";
import { describeIncreaseProblem, describeIncreaseStart } from "../../lib/earlyRepaymentSummary";
import { INSTALLMENT_INCREASE_LABELS, installmentIncreaseFieldName } from "../../lib/errorFields";
import type { FirstInstallment } from "../../lib/installmentDate";
import { numberFromInput } from "../../lib/number";
import FrenchNumberInput from "../LoanCapacity/FrenchNumberInput";

import formClasses from "../LoanCapacity/LoanForm.module.css";
import classes from "./EarlyRepayment.module.css";

type InstallmentIncreaseFieldsProps = {
    amount: number | string;
    onAmountChange: (amount: number | string) => void;
    // The number from which the increase applies.
    start: number | string;
    onStartChange: (start: number | string) => void;
    errors: InstallmentIncreaseErrors;
    // Undefined while a field is in error: nothing is calculated.
    status: InstallmentIncreaseStatus | undefined;
    totalMonths: number;
    firstInstallment: FirstInstallment | undefined;
};

export default function InstallmentIncreaseFields(props: InstallmentIncreaseFieldsProps) {
    const { amount, onAmountChange, start, onStartChange, errors, status, totalMonths, firstInstallment } = props;
    const problem = describeIncreaseProblem(status);

    return (
        <div className={classes.increase}>
            <h2 className={formClasses.sectionTitle}>Hausse de la mensualité</h2>
            <div className={formClasses.fields}>
                <FrenchNumberInput
                    id={installmentIncreaseFieldName("amount")}
                    className={classes.increaseAmount}
                    label={INSTALLMENT_INCREASE_LABELS.amount}
                    unit="€ par mois"
                    description="Si votre contrat permet de moduler la mensualité."
                    value={amount}
                    onChange={onAmountChange}
                    error={errors.amount}
                />
                <FrenchNumberInput
                    id={installmentIncreaseFieldName("installmentNumber")}
                    label={INSTALLMENT_INCREASE_LABELS.installmentNumber}
                    description={
                        errors.installmentNumber === undefined ? (
                            <>
                                {describeIncreaseStart(numberFromInput(start), totalMonths, firstInstallment)}
                                {problem !== undefined && (
                                    <>
                                        {" "}
                                        <span className={classes.increaseProblem}>{problem}</span>
                                    </>
                                )}
                            </>
                        ) : undefined
                    }
                    value={start}
                    onChange={onStartChange}
                    error={errors.installmentNumber}
                />
            </div>
        </div>
    );
}
