import { Title } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";

import { listErrorFields, type FieldErrors } from "../../lib/errorFields";
import { summarizeGuarantee, summarizeInsurance } from "../../lib/formSummary";
import {
    calculateMaxLoanPrincipal,
    calculateMonthlyBudget,
    DEBT_TO_INCOME_RATIO,
    findBudgetBlocker,
    getInterestRateWarning,
    groupByYear,
    hasInsurance,
    listMonths,
    simulateLoan,
    validateApplicationFee,
    validateBudgetInputs,
    validateGuaranteeFee,
    validateInsurance,
    validateInterestRate,
    type InputMode,
    type Insurance,
} from "../../lib/loan";
import { formatCurrency, formatExactCurrency } from "../../lib/number";
import { buildResultSummary } from "../../lib/resultSummary";
import { buildYearlyChart } from "../../lib/yearlyChart";
import { Assumptions } from "../Assumptions/Assumptions";
import AmortizationTable, { type TableView } from "./AmortizationTable";
import LoanForm from "./LoanForm";
import type { LoanFormValues } from "./loanFormFields";
import ResultPanel, { BLOCKED_TITLE, ERROR_TITLE } from "./ResultPanel";
import { useFieldFocus } from "./useFieldFocus";
import YearlyChart from "./YearlyChart";

import classes from "./LoanCapacity.module.css";

const DEFAULT_RATE = 3.8;
const DEFAULT_INSURANCE_RATE = 0.3;

const numberFromInput = (value: unknown): number | undefined => {
    if (value === "" || value === null || value === undefined) return undefined;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : undefined;
};

export default function LoanCapacity() {
    // The open sections are kept here: the content of the panel goes away during an error, and the table with it.
    const [costsOpened, setCostsOpened] = useState(false);
    const [amortizationOpened, setAmortizationOpened] = useState(false);
    const [tableView, setTableView] = useState<TableView>("years");
    // The sections of the form are kept here too: the links to the fields in error open them.
    const [openFormSections, setOpenFormSections] = useState<string[]>([]);
    const { focusField, handleSectionOpened } = useFieldFocus(openFormSections, setOpenFormSections);

    const form = useForm<LoanFormValues>({
        mode: "controlled",
        initialValues: {
            inputMode: "income",
            monthlyIncome: 2600,
            currentLoanInstallments: 0,
            monthlyBudget: calculateMonthlyBudget(2600, 0),
            applicationFee: 0,
            insuranceMode: "flat",
            insuranceMonthly: 0,
            insuranceRateAnnual: DEFAULT_INSURANCE_RATE,
            insuranceBasis: "initial",
            guaranteeType: "none",
            guaranteeFee: 0,
            guaranteePayment: "upfront",
            interestRate: DEFAULT_RATE,
            durationYears: 25,
        },
    });

    const { values, setFieldValue } = form;

    // Parse numeric values explicitly since NumberInput can still store strings in form state.
    const inputMode = values.inputMode;
    const applicationFee = Number(values.applicationFee) || 0;
    const insuranceMode = values.insuranceMode;
    const insuranceMonthly = Number(values.insuranceMonthly) || 0;
    const insuranceRateAnnual = Number(values.insuranceRateAnnual) || 0;
    const insuranceBasis = values.insuranceBasis;
    const guaranteeType = values.guaranteeType;
    const guaranteeFee = guaranteeType === "none" ? 0 : Number(values.guaranteeFee) || 0;
    const guaranteePayment = values.guaranteePayment;
    const interestRate = Number(values.interestRate) || 0;
    const durationYears = values.durationYears;

    // The budget is derived from the live inputs. An invalid input shows an error and no result.
    const budgetErrors = validateBudgetInputs({
        inputMode,
        monthlyIncome: numberFromInput(values.monthlyIncome),
        currentLoanInstallments: numberFromInput(values.currentLoanInstallments),
        monthlyBudget: numberFromInput(values.monthlyBudget),
    });
    const hasBudgetErrors = Object.keys(budgetErrors).length > 0;
    const currentLoanInstallments = inputMode === "income" ? Number(values.currentLoanInstallments) || 0 : 0;
    const monthlyIncome = Number(values.monthlyIncome) || 0;
    const requestedBudget = inputMode === "income" ? calculateMonthlyBudget(monthlyIncome, currentLoanInstallments) : Number(values.monthlyBudget) || 0;
    const monthlyBudget = hasBudgetErrors ? 0 : requestedBudget;
    const applicationFeeError = validateApplicationFee(numberFromInput(values.applicationFee));
    const insuranceError = validateInsurance({
        insuranceMode,
        insuranceMonthly: numberFromInput(values.insuranceMonthly),
        insuranceRateAnnual: numberFromInput(values.insuranceRateAnnual),
    });
    const guaranteeFeeError = validateGuaranteeFee(guaranteeType, numberFromInput(values.guaranteeFee));
    const interestRateError = validateInterestRate(numberFromInput(values.interestRate));
    const interestRateWarning = getInterestRateWarning(numberFromInput(values.interestRate));
    const fieldErrors: FieldErrors = {
        ...budgetErrors,
        interestRate: interestRateError,
        insurance: insuranceError,
        guaranteeFee: guaranteeFeeError,
        applicationFee: applicationFeeError,
    };
    const errorFields = listErrorFields(fieldErrors, insuranceMode);
    const hasInputErrors = errorFields.length > 0;
    const budgetBlocker = hasInputErrors
        ? null
        : findBudgetBlocker({ monthlyBudget, currentLoanInstallments, monthlyInsurance: insuranceMode === "flat" ? insuranceMonthly : 0 });

    const handleInputModeChange = (value: InputMode) => {
        // Start the manual budget from the computed one. Without a valid computed budget, leave the field empty.
        if (value === "installment" && inputMode === "income") {
            setFieldValue("monthlyBudget", monthlyBudget > 0 ? monthlyBudget : "");
        }
        setFieldValue("inputMode", value);
    };

    // Derived state
    const totalMonths = durationYears * 12;

    const insurance: Insurance =
        insuranceMode === "flat"
            ? { mode: "flat", monthlyPremium: insuranceMonthly }
            : { mode: "rate", annualRate: insuranceRateAnnual, basis: insuranceBasis };
    const maxLoanPrincipal = calculateMaxLoanPrincipal({ monthlyBudget, interestRate, totalMonths, insurance });
    const simulation = simulateLoan({
        principal: maxLoanPrincipal,
        interestRate,
        totalMonths,
        insurance,
        applicationFee,
        guaranteeFee,
        isGuaranteeFinanced: guaranteePayment === "financed",
    });
    const blockerMessages = {
        currentLoans: `Vos crédits en cours (${formatCurrency(currentLoanInstallments)} par mois) atteignent ou dépassent 35 % de votre revenu (${formatCurrency(monthlyIncome * DEBT_TO_INCOME_RATIO)}). Le budget mensuel vaut 0 €.`,
        insurance: `La prime d’assurance (${formatCurrency(insuranceMonthly)} par mois) atteint ou dépasse le budget mensuel (${formatCurrency(monthlyBudget)}). Il ne reste rien pour rembourser le crédit.`,
    };
    const blockerMessage = budgetBlocker === null ? null : blockerMessages[budgetBlocker];

    const hasResult = !hasInputErrors && budgetBlocker === null && maxLoanPrincipal > 0;
    const summary = hasResult
        ? buildResultSummary({
              inputMode,
              monthlyIncome,
              currentLoanInstallments,
              monthlyBudget,
              durationYears,
              interestRate,
              insurance,
              applicationFee,
              guaranteeFee,
              isGuaranteeFinanced: guaranteePayment === "financed",
              principal: maxLoanPrincipal,
              simulation,
          })
        : null;

    // The chart and the table share the years.
    const years = hasResult ? groupByYear(simulation.amortizationTable, simulation.insurancePerMonth) : [];
    const months = hasResult ? listMonths(simulation.amortizationTable, simulation.insurancePerMonth) : [];
    const yearlyChart = hasResult ? buildYearlyChart(years, hasInsurance(insurance)) : null;

    // One short message for screen readers, always mounted so that every change is announced.
    // The panel shows the same texts: the message does not repeat the list of amounts.
    const getResultStatus = (): string => {
        if (hasInputErrors) return `${ERROR_TITLE}. Champs à corriger : ${errorFields.map((field) => field.label).join(", ")}.`;
        const warning = interestRateWarning === undefined ? "" : ` ${interestRateWarning}`;
        if (blockerMessage !== null) return `${BLOCKED_TITLE}. ${blockerMessage}${warning}`;
        if (summary === null) return "";
        // The fees can remove the rates without changing the capacity.
        const missingRates = simulation.annualEffectiveRate === null && summary.feeNote !== null ? ` ${summary.feeNote}` : "";
        return `Capacité d’emprunt : ${summary.capacity}. ${summary.capacityNote}.${missingRates}${warning}`;
    };
    const resultStatus = getResultStatus();

    const summaries = {
        insurance: summarizeInsurance(insurance),
        guarantee: summarizeGuarantee(guaranteeType, guaranteeFee),
        applicationFee: formatExactCurrency(applicationFee),
    };

    return (
        <div id="loan-capacity">
            <div className={classes.zones}>
                <div className={classes.formZone}>
                    <Title order={1} className={classes.pageTitle}>
                        Combien pouvez-vous emprunter ?
                    </Title>
                    <LoanForm
                        form={form}
                        errors={fieldErrors}
                        interestRateWarning={interestRateWarning}
                        summaries={summaries}
                        openSections={openFormSections}
                        onOpenSectionsChange={setOpenFormSections}
                        onInputModeChange={handleInputModeChange}
                        onSectionOpened={handleSectionOpened}
                    />
                </div>

                <ResultPanel
                    status={resultStatus}
                    errorFields={errorFields}
                    blockerMessage={blockerMessage}
                    result={summary}
                    costsOpened={costsOpened}
                    onCostsOpenedChange={setCostsOpened}
                    onFocusField={focusField}
                />
            </div>

            <div className={classes.bottomZone}>
                {yearlyChart !== null && <YearlyChart chart={yearlyChart} />}
                {hasResult && (
                    <AmortizationTable
                        years={years}
                        months={months}
                        hasInsurance={hasInsurance(insurance)}
                        opened={amortizationOpened}
                        onOpenedChange={setAmortizationOpened}
                        view={tableView}
                        onViewChange={setTableView}
                    />
                )}
                <Assumptions />
            </div>
        </div>
    );
}
