import { Title } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { buildDebtSummary, debtRatioErrorIntro } from "../../lib/debtSummary";
import { hasEarlyRepayment } from "../../lib/earlyRepaymentSummary";
import { describeErrorStatus, listErrorFields, type FieldErrors } from "../../lib/errorFields";
import { summarizeGuarantee, summarizeInsurance } from "../../lib/formSummary";
import {
    calculateMaxLoanPrincipal,
    calculateMonthlyBudget,
    DEBT_TO_INCOME_LIMIT,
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
    validatePrincipal,
    type InputMode,
    type Insurance,
} from "../../lib/loan";
import { buildYourLoan, type Loan } from "../../lib/loanDetail";
import { formatCurrency, formatExactCurrency, numberFromInput } from "../../lib/number";
import { objectiveSearch, type Objective, type Screen } from "../../lib/objective";
import { validatePurchaseInputs, type PurchaseInputs } from "../../lib/purchase";
import { buildPurchaseCard, buildPurchaseComparison, buildPurchaseLoan, describeHighRates, keepSelection } from "../../lib/purchaseCard";
import { buildPurchaseSummary } from "../../lib/purchaseSummary";
import { buildResultSummary } from "../../lib/resultSummary";
import { getInitialInputs, serializeInputs, type Inputs, type LoanFormValues } from "../../lib/savedInputs";
import { buildYearlyChart } from "../../lib/yearlyChart";
import { Assumptions } from "../Assumptions/Assumptions";
import EarlyRepaymentZone from "../EarlyRepayment/EarlyRepaymentZone";
import { readEarlyRepayment } from "../EarlyRepayment/readEarlyRepayment";
import { useEarlyRepayment } from "../EarlyRepayment/useEarlyRepayment";
import LoanDetail from "../LoanDetail/LoanDetail";
import AmortizationTable, { type TableView } from "./AmortizationTable";
import CapacityCard from "./CapacityCard";
import CapacityResult from "./CapacityResult";
import DebtResult from "./DebtResult";
import { readStoredInputs, storeInputs } from "./inputStorage";
import LoanActions from "./LoanActions";
import LoanForm from "./LoanForm";
import { SELECTED_CELL_ID } from "./loanFormFields";
import type { PurchaseView } from "./PurchaseCard";
import PurchasePanel from "./PurchasePanel";
import ResetInputs from "./ResetInputs";
import ResultPanel, { BLOCKED_TITLE, ERROR_TITLE } from "./ResultPanel";
import { isOnScreen, useFieldFocus } from "./useFieldFocus";
import { RESET_MESSAGE, useResetInputs } from "./useResetInputs";
import YearlyChart from "./YearlyChart";
import YourLoanBlock from "./YourLoanBlock";

import classes from "./LoanCapacity.module.css";

const PAGE_TITLES: Record<Objective, string> = {
    capacity: "Combien pouvez-vous emprunter ?",
    amount: "Pouvez-vous emprunter ce montant\u00A0?",
    purchase: "Comment financer votre achat\u00A0?",
};

type LoanCapacityProps = {
    objective: Objective;
    screen: Screen;
    // The Back or the Forward button of the browser brought this objective and this screen.
    isFromHistory: boolean;
    onObjectiveSelect: (objective: Objective, screen?: Screen) => void;
    // Changes the screen without a new entry in the history.
    onScreenReplace: (screen: Screen) => void;
    // The address asks for a screen that the inputs cannot show.
    onScreenUnavailable: () => void;
};

// The form and the result. The objective changes what the form asks and what the panel shows: the inputs are the same for all of them.
export default function LoanCapacity(props: LoanCapacityProps) {
    const { objective, screen, isFromHistory, onObjectiveSelect, onScreenReplace, onScreenUnavailable } = props;
    const isAmount = objective === "amount";
    const isPurchase = objective === "purchase";
    // Read once, so that the first render already has the inputs of before a reload: the screen of the loan in detail needs them.
    // oxlint-disable-next-line react/hook-use-state -- no setter: the value never changes
    const [initialInputs] = useState(() => readStoredInputs() ?? getInitialInputs(new Date()));
    // The selected cell and the shown value are kept here, with the form: the Back button finds them again.
    const [purchaseSelection, setPurchaseSelection] = useState(initialInputs.purchaseSelection);
    const [purchaseView, setPurchaseView] = useState<PurchaseView>("installment");
    // The open sections are kept here: the content of the panel goes away during an error, and the table with it.
    const [amortizationOpened, setAmortizationOpened] = useState(false);
    const [tableView, setTableView] = useState<TableView>("years");
    // The sections of the form are kept here too: the links to the fields in error open them.
    const [openFormSections, setOpenFormSections] = useState<string[]>([]);
    const { focusField, handleSectionTransitionEnd } = useFieldFocus(openFormSections, setOpenFormSections);
    const pageTitle = useRef<HTMLHeadingElement>(null);
    const simulationSwitch = useRef<HTMLInputElement>(null);
    // The inputs of the early repayment are kept here: they stay when the screen changes.
    const earlyRepayment = useEarlyRepayment(initialInputs.earlyRepayment);

    const form = useForm<LoanFormValues>({ mode: "controlled", initialValues: initialInputs.form });

    const { values, setFieldValue } = form;

    // Parse numeric values explicitly since NumberInput can still store strings in form state.
    // The amount and the purchase always start from the income, whatever the choice kept for the capacity.
    const inputMode: InputMode = objective === "capacity" ? values.inputMode : "income";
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
    const principalValue = numberFromInput(values.principal);
    const purchaseInputs: PurchaseInputs = {
        price: numberFromInput(values.price),
        purchaseFees: numberFromInput(values.purchaseFees),
        availableContribution: numberFromInput(values.availableContribution),
        monthlyIncome: numberFromInput(values.monthlyIncome),
        currentLoanInstallments: numberFromInput(values.currentLoanInstallments),
        rates: { 15: numberFromInput(values.rate15), 20: numberFromInput(values.rate20), 25: numberFromInput(values.rate25) },
        otherContribution: numberFromInput(values.otherContribution),
        otherDuration: numberFromInput(values.otherDuration),
        otherRate: numberFromInput(values.otherRate),
    };
    const purchaseErrors = validatePurchaseInputs(purchaseInputs);
    const sharedErrors: FieldErrors = { insurance: insuranceError, guaranteeFee: guaranteeFeeError, applicationFee: applicationFeeError };
    const fieldErrors: FieldErrors = isPurchase
        ? {
              ...sharedErrors,
              price: purchaseErrors.price,
              purchaseFees: purchaseErrors.purchaseFees,
              availableContribution: purchaseErrors.availableContribution,
              monthlyIncome: purchaseErrors.monthlyIncome,
              currentLoanInstallments: purchaseErrors.currentLoanInstallments,
          }
        : { ...sharedErrors, principal: isAmount ? validatePrincipal(principalValue) : undefined, ...budgetErrors, interestRate: interestRateError };
    const errorFields = listErrorFields(fieldErrors, insuranceMode);
    const hasInputErrors = errorFields.length > 0;
    // The amount shows its blocker inside the result, with the way back under the limit. The purchase hatches the cells over the limit.
    const budgetBlocker =
        hasInputErrors || objective !== "capacity"
            ? null
            : findBudgetBlocker({ monthlyBudget, currentLoanInstallments, monthlyInsurance: insuranceMode === "flat" ? insuranceMonthly : 0 });

    const handleInputModeChange = (value: InputMode) => {
        // Start the manual budget from the computed one. Without a valid computed budget, leave the field empty.
        if (value === "installment" && inputMode === "income") {
            setFieldValue("monthlyBudget", monthlyBudget > 0 ? monthlyBudget : "");
        }
        setFieldValue("inputMode", value);
    };

    // A new screen starts at the top of the page, with the focus on its title.
    const openScreen = (change: () => void) => {
        // The title of the new screen is in the page before it takes the focus.
        flushSync(change);
        window.scrollTo(0, 0);
        pageTitle.current?.focus({ preventScroll: true });
    };

    // From the detail of a purchase, the page arrives at the selected cell, which takes the focus.
    const returnToPurchase = () => {
        openScreen(() => onObjectiveSelect("purchase"));
        const cell = document.getElementById(SELECTED_CELL_ID);
        if (cell === null) return;
        cell.focus({ preventScroll: true });
        // A cell already on the screen leaves the page at its top: only the card scrolls, to its column.
        cell.scrollIntoView({ block: isOnScreen(cell) ? "nearest" : "center" });
    };

    // The field or the button that had the focus is gone. The browser restores the scroll: the focus does not change it.
    useEffect(() => {
        if (!isFromHistory) return;
        pageTitle.current?.focus({ preventScroll: true });
    }, [isFromHistory, objective, screen]);

    // The form is not reset: its own initial values are the inputs of before a reload.
    const replaceInputs = (inputs: Inputs) => {
        form.setValues(inputs.form);
        setPurchaseSelection(inputs.purchaseSelection);
        earlyRepayment.replaceValues(inputs.earlyRepayment);
    };

    // The inputs are kept for a reload of the page. What only changes the display is not.
    const inputs: Inputs = { form: values, purchaseSelection, earlyRepayment: earlyRepayment.values };
    const { isReset, isSentenceShown, resetInputs, undoReset, endResetOnTyping } = useResetInputs(inputs, replaceInputs);
    const savedInputs = serializeInputs(inputs);
    useEffect(() => storeInputs(savedInputs), [savedInputs]);

    // Derived state
    const totalMonths = durationYears * 12;

    const insurance: Insurance =
        insuranceMode === "flat"
            ? { mode: "flat", monthlyPremium: insuranceMonthly }
            : { mode: "rate", annualRate: insuranceRateAnnual, basis: insuranceBasis };
    const maxLoanPrincipal = calculateMaxLoanPrincipal({ monthlyBudget, interestRate, totalMonths, insurance });
    // The loan that the screens show: the largest one for the capacity, the entered capital for the amount.
    const loanPrincipal = isAmount ? (principalValue ?? 0) : maxLoanPrincipal;
    const simulation = simulateLoan({
        principal: loanPrincipal,
        interestRate,
        totalMonths,
        insurance,
        applicationFee,
        guaranteeFee,
        isGuaranteeFinanced: guaranteePayment === "financed",
    });
    const blockerMessages = {
        currentLoans: `Vos crédits en cours (${formatCurrency(currentLoanInstallments)} par mois) atteignent ou dépassent 35 % de votre revenu (${formatCurrency(monthlyIncome * DEBT_TO_INCOME_LIMIT)}). Le budget mensuel vaut 0 €.`,
        insurance: `La prime d’assurance (${formatCurrency(insuranceMonthly)} par mois) atteint ou dépasse le budget mensuel (${formatCurrency(monthlyBudget)}). Il ne reste rien pour rembourser le crédit.`,
    };
    const blockerMessage = budgetBlocker === null ? null : blockerMessages[budgetBlocker];

    // The purchase has its own panel, without the result of one loan.
    const hasResult = !isPurchase && !hasInputErrors && budgetBlocker === null && (isAmount || maxLoanPrincipal > 0);
    // The way to the card of the purchase from the loan of the result. Null when the card cannot show this loan.
    const comparison = hasResult
        ? buildPurchaseComparison({
              objective: isAmount ? "amount" : "capacity",
              inputMode,
              principal: loanPrincipal,
              interestRate,
              durationYears,
              guaranteeFee,
              isGuaranteeFinanced: guaranteePayment === "financed",
              inputs: purchaseInputs,
              errors: purchaseErrors,
          })
        : null;
    const openInPurchase = ({ values: fields, selection }: NonNullable<typeof comparison>) =>
        openScreen(() => {
            form.setValues(fields);
            setPurchaseSelection(selection);
            onObjectiveSelect("purchase");
        });

    const purchaseCardParams = {
        inputs: purchaseInputs,
        errors: purchaseErrors,
        isFormValid: !hasInputErrors,
        insurance,
        applicationFee,
        guaranteeFee,
        isGuaranteeFinanced: guaranteePayment === "financed",
    };
    const purchaseCard = buildPurchaseCard(purchaseCardParams);
    const keptSelection = keepSelection(purchaseSelection, purchaseCard);
    // The row of the selected cell left the card: the state follows during the render.
    if (isPurchase && keptSelection !== purchaseSelection) setPurchaseSelection(keptSelection);
    // The errors of the card, after the errors of the form.
    const purchaseErrorFields = listErrorFields({ ...fieldErrors, ...purchaseErrors }, insuranceMode);
    const purchaseSetting = { ...purchaseCardParams, card: purchaseCard, selection: keptSelection, guaranteeType };
    const purchaseSummary = isPurchase ? buildPurchaseSummary(purchaseSetting) : null;
    const summary =
        hasResult && !isAmount
            ? buildResultSummary({
                  inputMode,
                  monthlyIncome,
                  currentLoanInstallments,
                  monthlyBudget,
                  durationYears,
                  interestRate,
                  insurance,
                  principal: maxLoanPrincipal,
                  simulation,
              })
            : null;
    const debtSummary =
        hasResult && isAmount
            ? buildDebtSummary({
                  monthlyIncome,
                  currentLoanInstallments,
                  durationYears,
                  interestRate,
                  insurance,
                  principal: loanPrincipal,
              })
            : null;

    // The loan that the detail shows: the one of the result, or of the selected setting. The detail does not know the objective.
    const resultLoan: Loan | null = hasResult
        ? {
              principal: loanPrincipal,
              principalName: isAmount ? "le capital à emprunter" : "la capacité d’emprunt",
              interestRate,
              durationYears,
              insurance,
              applicationFee,
              guaranteeType,
              guaranteeFee,
              isGuaranteeFinanced: guaranteePayment === "financed",
              simulation,
          }
        : null;
    // From the budget, the income is not entered.
    const income = inputMode === "income" ? { monthlyIncome, currentLoanInstallments } : null;
    const yourLoan = resultLoan === null ? null : buildYourLoan(resultLoan, isAmount ? { objective: "amount" } : { objective: "capacity", income });
    const loan = isPurchase ? buildPurchaseLoan(purchaseSetting) : resultLoan;

    // The detail needs a loan: without one, the screen of the objective shows.
    const isScreenUnavailable = screen !== "loan" && loan === null;
    useEffect(() => {
        if (isScreenUnavailable) onScreenUnavailable();
    }, [isScreenUnavailable, onScreenUnavailable]);

    const detailLoan = screen === "loan" ? null : loan;
    const reading = screen === "simulation" && detailLoan !== null ? readEarlyRepayment(earlyRepayment.values, detailLoan) : null;
    // The simulation that changes the costs, the chart and the table: only one with a result. Without it, they show the loan.
    const simulated = reading !== null && reading.simulation !== null && hasEarlyRepayment(reading.simulation) ? reading.simulation : null;
    // The loan of the chart and the table, on the detail only.
    const shownLoan = detailLoan === null ? null : (simulated ?? detailLoan.simulation);
    // The chart and the table share the years.
    const years = shownLoan === null ? [] : groupByYear(shownLoan.amortizationTable, shownLoan.insurancePerMonth);
    const withInsurance = hasInsurance(insurance);

    // One short message for screen readers, always mounted so that every change is announced.
    // The panel shows the same texts: the message does not repeat the list of amounts.
    const getResultStatus = (): string => {
        if (hasInputErrors) return describeErrorStatus(ERROR_TITLE, errorFields);
        const warning = interestRateWarning === undefined ? "" : ` ${interestRateWarning}`;
        if (blockerMessage !== null) return `${BLOCKED_TITLE}. ${blockerMessage}${warning}`;
        // The fees can remove the rates without changing the capacity or the debt ratio.
        const missingRates = yourLoan === null || yourLoan.warning === null ? "" : ` ${yourLoan.warning}`;
        if (debtSummary !== null) return `${debtSummary.status}${missingRates}${warning}`;
        if (summary === null) return "";
        return `Capacité d’emprunt : ${summary.capacity}. ${summary.capacityNote}.${missingRates}${warning}`;
    };
    const resultStatus = getResultStatus();
    // The message of each panel starts with it until the next entry. It does not leave with the sentence: screen readers would say the result again.
    const resetMessage = isReset ? RESET_MESSAGE : undefined;

    const getResultCard = () => {
        if (debtSummary !== null) {
            return (
                <CapacityCard
                    label="Taux d’endettement"
                    amount={debtSummary.debtRatio}
                    note={debtSummary.note}
                    verdict={{ text: debtSummary.verdict, isOverLimit: debtSummary.isOverLimit }}
                />
            );
        }
        if (summary !== null) return <CapacityCard label="Capacité d’emprunt maximale" amount={summary.capacity} note={summary.capacityNote} />;
        return null;
    };
    const resultCard = getResultCard();
    // For the simulation, the page arrives at its switch instead of its top, and the switch takes the focus.
    const openDetail = (nextScreen: "detail" | "simulation") => {
        const change = () => onObjectiveSelect(objective, nextScreen);
        if (nextScreen === "detail") return openScreen(change);
        flushSync(change);
        const input = simulationSwitch.current;
        input?.closest("#simulation")?.scrollIntoView();
        input?.focus({ preventScroll: true });
    };

    const summaries = {
        insurance: summarizeInsurance(insurance),
        guarantee: summarizeGuarantee(guaranteeType, guaranteeFee),
        applicationFee: formatExactCurrency(applicationFee),
    };

    return (
        <div id="loan-capacity" onInput={endResetOnTyping}>
            {detailLoan === null ? (
                <div className={classes.zones}>
                    <div className={classes.formZone}>
                        <Title order={1} className={classes.pageTitle} ref={pageTitle} tabIndex={-1}>
                            {PAGE_TITLES[objective]}
                        </Title>
                        <LoanForm
                            objective={objective}
                            form={form}
                            errors={fieldErrors}
                            interestRateWarning={interestRateWarning}
                            summaries={summaries}
                            openSections={openFormSections}
                            onOpenSectionsChange={setOpenFormSections}
                            onInputModeChange={handleInputModeChange}
                            onSectionOpened={handleSectionTransitionEnd}
                        >
                            <ResetInputs isReset={isReset} isSentenceShown={isSentenceShown} onReset={resetInputs} onUndo={undoReset} />
                        </LoanForm>
                    </div>

                    {isPurchase ? (
                        <PurchasePanel
                            card={purchaseCard}
                            summary={purchaseSummary}
                            errors={purchaseErrors}
                            errorFields={purchaseErrorFields}
                            highRates={describeHighRates(purchaseInputs)}
                            form={form}
                            selection={keptSelection}
                            onSelectionChange={setPurchaseSelection}
                            view={purchaseView}
                            onViewChange={setPurchaseView}
                            resetMessage={resetMessage}
                            onFocusField={focusField}
                            onOpenDetail={openDetail}
                        />
                    ) : (
                        <ResultPanel
                            title={isAmount ? "Votre taux d’endettement" : "Votre capacité d’emprunt"}
                            status={[resetMessage, resultStatus].filter(Boolean).join(" ")}
                            errorFields={errorFields}
                            errorIntro={isAmount ? debtRatioErrorIntro(errorFields.length) : "Corrigez ces champs pour voir votre capacité d’emprunt :"}
                            blockerMessage={blockerMessage}
                            card={resultCard}
                            onFocusField={focusField}
                        >
                            {summary !== null && <CapacityResult result={summary} />}
                            {debtSummary !== null && <DebtResult result={debtSummary} />}
                            {yourLoan !== null && (
                                <div className={classes.loanBlock}>
                                    <YourLoanBlock yourLoan={yourLoan} />
                                    <LoanActions onOpenDetail={openDetail} onCompare={comparison === null ? null : () => openInPurchase(comparison)} />
                                </div>
                            )}
                        </ResultPanel>
                    )}
                </div>
            ) : (
                <>
                    <LoanDetail
                        titleRef={pageTitle}
                        loan={detailLoan}
                        back={{
                            href: `${import.meta.env.BASE_URL}${objectiveSearch(objective)}`,
                            label: isPurchase ? "Revenir à votre achat" : "Modifier ce prêt",
                            onBack: isPurchase ? returnToPurchase : () => openScreen(() => onObjectiveSelect(objective)),
                        }}
                        simulation={simulated}
                    />
                    <EarlyRepaymentZone
                        earlyRepayment={earlyRepayment}
                        reading={reading}
                        loan={detailLoan}
                        switchRef={simulationSwitch}
                        onToggle={(isOn) => onScreenReplace(isOn ? "simulation" : "detail")}
                    />
                </>
            )}

            <div className={classes.bottomZone}>
                {shownLoan !== null && (
                    <>
                        <YearlyChart chart={buildYearlyChart(years, withInsurance, { earlyRepayment: simulated ?? undefined })} />
                        <AmortizationTable
                            years={years}
                            months={listMonths(shownLoan.amortizationTable, shownLoan.insurancePerMonth)}
                            hasInsurance={withInsurance}
                            opened={amortizationOpened}
                            onOpenedChange={setAmortizationOpened}
                            view={tableView}
                            onViewChange={setTableView}
                        />
                    </>
                )}
                <Assumptions />
            </div>
        </div>
    );
}
