import {
    Accordion,
    Alert,
    Anchor,
    Box,
    Button,
    Collapse,
    Container,
    Divider,
    Flex,
    Group,
    InputLabel,
    List,
    Paper,
    Radio,
    SimpleGrid,
    Stack,
    Table,
    Text,
    Title,
    UnstyledButton,
    VisuallyHidden,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { IconInfoCircle } from "@tabler/icons-react";
import { zod4Resolver } from "mantine-form-zod-resolver";
import { useMemo, useState } from "react";
import { z } from "zod/v4";

import {
    buildAmortizationTable,
    buildMonthlyRatesArray,
    calculateAnnualEffectiveRate,
    calculateLoanPrincipalWithSingleRate,
    calculateMaxPrincipalWithInsuranceRate,
    calculateMonthlyBudget,
    calculateMonthlyInstallmentForPrincipal,
    calculateTotalCostWithFees,
    calculateTotalPaid,
    DEBT_TO_INCOME_RATIO,
    findBudgetBlocker,
    getAnnualEffectiveRateLabel,
    getInterestRateWarning,
    toMonthlyRate,
    validateApplicationFee,
    validateBudgetInputs,
    validateGuaranteeFee,
    validateInsurance,
    validateInterestRate,
    type GuaranteeType,
    type InputMode,
    type InsuranceBasis,
    type InsuranceMode,
} from "../../lib/loan";
import { formatCurrency, formatFlooredCurrency, formatRate, formatWholeCurrency, formatYears } from "../../lib/number";
import FrenchNumberInput from "./FrenchNumberInput";

type GuaranteePayment = "upfront" | "financed";

// Constants
const MIN_LOAN_DURATION_YEARS = 1;
const MAX_LOAN_DURATION_YEARS = 25;
const BLOCKED_TITLE = "Aucune capacité d’emprunt calculable";
const ERROR_TITLE = "Résultat non calculé : corrigez les champs en erreur.";
const FIELD_LABELS = {
    monthlyIncome: "Revenu mensuel net avant impôt (€)",
    currentLoanInstallments: "Mensualités des crédits en cours (€)",
    monthlyBudget: "Budget mensuel (€)",
    insuranceMonthly: "Prime mensuelle (€/mois)",
    insuranceRateAnnual: "Taux d’assurance (% / an)",
    guaranteeFee: "Frais de garantie (€)",
    applicationFee: "Frais de dossier (€)",
    interestRate: "Taux d’intérêt (%)",
};
const DEFAULT_RATE = 3.8;
const DEFAULT_INSURANCE_RATE = 0.3;

const numberFromInput = (value: unknown): number | undefined => {
    if (value === "" || value === null || value === undefined) return undefined;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : undefined;
};

const requiredIntNumberInRange = (invalidTypeMessage: string, minValue: number, maxValue: number, rangeMessage: string) =>
    z.preprocess(
        (value) => {
            const numeric = numberFromInput(value);
            return numeric === undefined ? NaN : numeric;
        },
        z
            .number({ message: invalidTypeMessage })
            .int({ message: invalidTypeMessage })
            .min(minValue, { message: rangeMessage })
            .max(maxValue, { message: rangeMessage })
    );

// The typed number fields are validated live, outside this schema.
const loanCapacitySchema = z.object({
    inputMode: z.enum(["income", "installment"], { message: "Veuillez choisir une méthode de saisie" }),
    insuranceMode: z.enum(["flat", "rate"], { message: "Veuillez choisir un mode d’assurance" }),
    insuranceBasis: z.enum(["initial", "remaining"], { message: "Veuillez choisir une base de calcul" }),
    guaranteeType: z.enum(["none", "caution", "mortgage"], { message: "Veuillez choisir un type de garantie" }),
    guaranteePayment: z.enum(["upfront", "financed"], { message: "Veuillez choisir un mode de paiement" }),
    durationYears: requiredIntNumberInRange(
        "La durée doit être un nombre",
        1,
        MAX_LOAN_DURATION_YEARS,
        `La durée doit être comprise entre 1 et ${MAX_LOAN_DURATION_YEARS} ans`
    ),
});

const formatPercent = (value: number): string =>
    new Intl.NumberFormat("fr-FR", {
        style: "percent",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);

export default function LoanCapacity() {
    const [insuranceHelpOpen, setInsuranceHelpOpen] = useState(false);
    const [guaranteeHelpOpen, setGuaranteeHelpOpen] = useState(false);
    // Kept here so that the open sections survive the unmount of the results during an error.
    const [openSections, setOpenSections] = useState<string[]>([]);

    const insuranceHelpId = "insurance-help";
    const guaranteeHelpId = "guarantee-help";
    const durationInputId = "duration-years";
    const durationHelpId = "duration-help";

    const form = useForm({
        mode: "controlled",
        initialValues: {
            inputMode: "income" as InputMode,
            monthlyIncome: 2600,
            currentLoanInstallments: 0,
            monthlyBudget: calculateMonthlyBudget(2600, 0) as number | "",
            applicationFee: 0,
            insuranceMode: "flat" as InsuranceMode,
            insuranceMonthly: 0,
            insuranceRateAnnual: DEFAULT_INSURANCE_RATE,
            insuranceBasis: "initial" as InsuranceBasis,
            guaranteeType: "none" as GuaranteeType,
            guaranteeFee: 0,
            guaranteePayment: "upfront" as GuaranteePayment,
            interestRate: DEFAULT_RATE,
            durationYears: 25,
        },
        validate: zod4Resolver(loanCapacitySchema),
    });

    const { values, setFieldValue } = form;

    // Parse numeric values explicitly since TextInput/Slider can still store strings in form state.
    const inputMode = values.inputMode;
    const applicationFee = Number(values.applicationFee) || 0;
    const insuranceMode = values.insuranceMode;
    const insuranceMonthly = Number(values.insuranceMonthly) || 0;
    const insuranceRateAnnual = Number(values.insuranceRateAnnual) || 0;
    const insuranceBasis = values.insuranceBasis;
    const guaranteeType = values.guaranteeType;
    const guaranteeFee = Number(values.guaranteeFee) || 0;
    const guaranteePayment = values.guaranteePayment;
    const interestRate = Number(values.interestRate) || 0;
    const durationYears = Number(values.durationYears) || 0;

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
    // Labels of the fields in error, in screen order.
    const errorFieldLabels = [
        budgetErrors.monthlyIncome && FIELD_LABELS.monthlyIncome,
        budgetErrors.currentLoanInstallments && FIELD_LABELS.currentLoanInstallments,
        budgetErrors.monthlyBudget && FIELD_LABELS.monthlyBudget,
        insuranceError && (insuranceMode === "flat" ? FIELD_LABELS.insuranceMonthly : FIELD_LABELS.insuranceRateAnnual),
        guaranteeFeeError && FIELD_LABELS.guaranteeFee,
        applicationFeeError && FIELD_LABELS.applicationFee,
        interestRateError && FIELD_LABELS.interestRate,
    ].filter((label): label is string => !!label);
    const hasInputErrors = errorFieldLabels.length > 0;
    const budgetBlocker = hasInputErrors
        ? null
        : findBudgetBlocker({ monthlyBudget, currentLoanInstallments, monthlyInsurance: insuranceMode === "flat" ? insuranceMonthly : 0 });

    const handleInputModeChange = (value: string) => {
        // Start the manual budget from the computed one. Without a valid computed budget, leave the field empty.
        if (value === "installment" && inputMode === "income") {
            setFieldValue("monthlyBudget", monthlyBudget > 0 ? monthlyBudget : "");
        }
        setFieldValue("inputMode", value as InputMode);
    };

    // Derived state
    const totalMonths = durationYears * 12;

    const maxLoanPrincipal = useMemo(() => {
        if (monthlyBudget <= 0) return 0;

        if (insuranceMode === "rate") {
            return calculateMaxPrincipalWithInsuranceRate(monthlyBudget, interestRate, insuranceRateAnnual, totalMonths, insuranceBasis);
        }

        const creditMonthlyInstallment = Math.max(monthlyBudget - insuranceMonthly, 0);
        if (creditMonthlyInstallment <= 0) return 0;
        return calculateLoanPrincipalWithSingleRate(creditMonthlyInstallment, interestRate, totalMonths);
    }, [monthlyBudget, insuranceMode, insuranceMonthly, insuranceRateAnnual, interestRate, totalMonths, insuranceBasis]);

    const creditMonthlyInstallment = useMemo(() => {
        if (totalMonths <= 0 || maxLoanPrincipal <= 0) return 0;

        if (insuranceMode === "rate") {
            return calculateMonthlyInstallmentForPrincipal(maxLoanPrincipal, interestRate, totalMonths);
        }

        return Math.max(monthlyBudget - insuranceMonthly, 0);
    }, [insuranceMode, maxLoanPrincipal, interestRate, totalMonths, monthlyBudget, insuranceMonthly]);

    const monthlyRates = useMemo(() => buildMonthlyRatesArray(interestRate, totalMonths), [interestRate, totalMonths]);

    const amortizationTable = useMemo(
        () => buildAmortizationTable(maxLoanPrincipal, creditMonthlyInstallment, monthlyRates, totalMonths),
        [maxLoanPrincipal, creditMonthlyInstallment, monthlyRates, totalMonths]
    );

    const guaranteeFeeApplied = useMemo(() => (guaranteeType === "none" ? 0 : guaranteeFee), [guaranteeType, guaranteeFee]);

    const netProjectAmount = useMemo(() => {
        if (maxLoanPrincipal <= 0) return 0;
        return Math.max(maxLoanPrincipal - (guaranteePayment === "financed" ? guaranteeFeeApplied : 0), 0);
    }, [maxLoanPrincipal, guaranteePayment, guaranteeFeeApplied]);

    const insurancePerMonth = useMemo(() => {
        const months = amortizationTable.length;
        if (months === 0) return [] as number[];

        if (insuranceMode === "flat") {
            return Array.from({ length: months }, () => insuranceMonthly);
        }

        const monthlyInsuranceRate = toMonthlyRate(insuranceRateAnnual);
        if (monthlyInsuranceRate <= 0) {
            return Array.from({ length: months }, () => 0);
        }

        if (insuranceBasis === "remaining") {
            return amortizationTable.map((row) => row.capitalBefore * monthlyInsuranceRate);
        }

        const monthlyInsurance = maxLoanPrincipal * monthlyInsuranceRate;
        return Array.from({ length: months }, () => monthlyInsurance);
    }, [amortizationTable, insuranceMode, insuranceMonthly, insuranceRateAnnual, insuranceBasis, maxLoanPrincipal]);

    const totalFees = guaranteeFeeApplied + applicationFee;
    const hasFees = totalFees > 0;

    const totals = useMemo(() => {
        const totalCreditRepaid = amortizationTable.reduce((sum, row) => sum + row.installment, 0);
        const totalInterest = amortizationTable.reduce((sum, row) => sum + row.interest, 0);
        const totalPrincipalRepaid = amortizationTable.reduce((sum, row) => sum + row.amortization, 0);
        const totalInsurance = insurancePerMonth.reduce((sum, value) => sum + value, 0);
        const totalRepaid = totalCreditRepaid + totalInsurance;
        const totalCost = totalInterest + totalInsurance;
        const totalCostIncludingFees = calculateTotalCostWithFees({ totalInterest, totalInsurance, applicationFee, guaranteeFee: guaranteeFeeApplied });
        const totalPaidIncludingFees = calculateTotalPaid({
            totalRepaid,
            applicationFee,
            guaranteeFee: guaranteeFeeApplied,
            isGuaranteeFinanced: guaranteePayment === "financed",
        });

        return {
            months: amortizationTable.length,
            totalCreditRepaid,
            totalRepaid,
            totalInterest,
            totalPrincipalRepaid,
            totalInsurance,
            totalCost,
            totalCostIncludingFees,
            totalPaidIncludingFees,
        };
    }, [amortizationTable, insurancePerMonth, applicationFee, guaranteeFeeApplied, guaranteePayment]);

    const annualEffectiveRate = useMemo(() => {
        const payments = amortizationTable.map((row, index) => row.installment + (insurancePerMonth[index] || 0));
        return calculateAnnualEffectiveRate(maxLoanPrincipal, totalFees, payments);
    }, [maxLoanPrincipal, amortizationTable, insurancePerMonth, totalFees]);

    const annualEffectiveRateWithoutInsurance = useMemo(
        () =>
            calculateAnnualEffectiveRate(
                maxLoanPrincipal,
                totalFees,
                amortizationTable.map((row) => row.installment)
            ),
        [maxLoanPrincipal, amortizationTable, totalFees]
    );

    const annualEffectiveRateLabel = getAnnualEffectiveRateLabel({
        hasInsurance: insuranceMode === "flat" ? insuranceMonthly > 0 : insuranceRateAnnual > 0,
        hasApplicationFee: applicationFee > 0,
        hasGuaranteeFee: guaranteeFeeApplied > 0,
    });

    const blockerMessages = {
        currentLoans: `Vos crédits en cours (${formatCurrency(currentLoanInstallments)} par mois) atteignent ou dépassent 35 % de votre revenu (${formatCurrency(monthlyIncome * DEBT_TO_INCOME_RATIO)}). Le budget mensuel vaut 0 €.`,
        insurance: `La prime d’assurance (${formatCurrency(insuranceMonthly)} par mois) atteint ou dépasse le budget mensuel (${formatCurrency(monthlyBudget)}). Il ne reste rien pour rembourser le crédit.`,
    };
    const blockerMessage = budgetBlocker === null ? null : blockerMessages[budgetBlocker];

    // One short message for screen readers, always mounted so that every change is announced.
    const getResultStatus = (): string => {
        if (hasInputErrors) return ERROR_TITLE;
        if (blockerMessage !== null) return `${BLOCKED_TITLE}. ${blockerMessage}`;
        if (maxLoanPrincipal <= 0) return "";
        const capacityStatus = `Capacité d’emprunt : ${formatFlooredCurrency(maxLoanPrincipal)}`;
        return interestRateWarning === undefined ? capacityStatus : `${capacityStatus}. ${interestRateWarning}`;
    };
    const resultStatus = getResultStatus();

    return (
        <Container size={"md"} id="loan-capacity">
            <Flex direction={"column"} gap="2rem" align={"center"}>
                <Title order={1} ta={"center"} my="lg">
                    Calculer votre capacité d’emprunt
                </Title>

                <Box w={{ base: "100%", sm: "90%" }} px={{ base: "md", sm: 0 }}>
                    <form onSubmit={form.onSubmit(() => {})}>
                        <Flex direction={"column"} gap="1.5rem">
                            <Radio.Group
                                withAsterisk
                                label="Budget mensuel"
                                description="Budget mensuel total = mensualité de crédit + assurance emprunteur."
                                key={form.key("inputMode")}
                                {...form.getInputProps("inputMode")}
                                onChange={handleInputModeChange}
                            >
                                <Group mt={8}>
                                    <Radio
                                        value="income"
                                        label="Mon revenu mensuel"
                                        description="Budget mensuel calculé automatiquement : 35 % du revenu, moins les crédits en cours."
                                    />
                                    <Radio value="installment" label="Mon budget mensuel" description="Budget mensuel saisi manuellement." />
                                </Group>
                            </Radio.Group>

                            <Group align="flex-start" justify="flex-start" grow>
                                {inputMode === "income" && (
                                    <>
                                        <FrenchNumberInput
                                            withAsterisk
                                            label={FIELD_LABELS.monthlyIncome}
                                            description="Revenu net avant impôt, sans les revenus exceptionnels. La banque ne retient qu’une partie des loyers."
                                            key={form.key("monthlyIncome")}
                                            {...form.getInputProps("monthlyIncome")}
                                            error={budgetErrors.monthlyIncome}
                                        />

                                        <FrenchNumberInput
                                            label={FIELD_LABELS.currentLoanInstallments}
                                            description="Tous les crédits, assurance comprise : auto, consommation, immobilier. Un prêt relais ne compte pas s’il finance au plus 80 % de la valeur nette du bien vendu."
                                            key={form.key("currentLoanInstallments")}
                                            {...form.getInputProps("currentLoanInstallments")}
                                            error={budgetErrors.currentLoanInstallments}
                                        />
                                    </>
                                )}

                                <FrenchNumberInput
                                    withAsterisk
                                    label={FIELD_LABELS.monthlyBudget}
                                    decimalScale={2}
                                    fixedDecimalScale={inputMode === "income"}
                                    key={form.key("monthlyBudget")}
                                    disabled={inputMode === "income"}
                                    {...form.getInputProps("monthlyBudget")}
                                    value={inputMode === "income" ? (hasBudgetErrors ? "" : monthlyBudget) : values.monthlyBudget}
                                    error={budgetErrors.monthlyBudget}
                                />
                            </Group>

                            <Box>
                                <Radio.Group label="Assurance emprunteur" key={form.key("insuranceMode")} {...form.getInputProps("insuranceMode")}>
                                    <Group mt={8}>
                                        <Radio value="flat" label="Prime mensuelle (€ / mois)" description="Montant exact payé chaque mois." />
                                        <Radio value="rate" label="Taux d’assurance (% / an)" description="Taux appliqué au capital (selon contrat)." />
                                    </Group>
                                </Radio.Group>

                                <Text size="sm" c="dimmed" mt={6}>
                                    Choisissez l’option selon l’information dont vous disposez (montant ou taux).
                                </Text>

                                <UnstyledButton
                                    type="button"
                                    onClick={() => setInsuranceHelpOpen((v) => !v)}
                                    aria-expanded={insuranceHelpOpen}
                                    aria-controls={insuranceHelpId}
                                >
                                    <Text component="span" size="sm" c="dimmed" style={{ textDecoration: "underline" }}>
                                        <IconInfoCircle size={"14px"} /> Comment choisir ?
                                    </Text>
                                </UnstyledButton>

                                <Collapse in={insuranceHelpOpen} id={insuranceHelpId}>
                                    <Box mt={6}>
                                        <Text size="sm">
                                            <strong>Prime mensuelle</strong> : si vous connaissez un montant en €/mois (devis/contrat).
                                        </Text>
                                        <Text size="sm" mt={4}>
                                            <strong>Taux annuel</strong> : si vous connaissez un taux en %/an (ex: 0,30%/an). Base « capital initial » = prime
                                            plutôt constante ; base « capital restant dû » = prime décroissante.
                                        </Text>
                                        <Text size="sm" mt={4}>
                                            <Anchor href="https://www.service-public.gouv.fr/particuliers/vosdroits/F1671" target="_blank" rel="noreferrer">
                                                En savoir plus sur l’assurance emprunteur (service-public.gouv.fr)
                                            </Anchor>
                                        </Text>
                                    </Box>
                                </Collapse>

                                {insuranceMode === "flat" ? (
                                    <FrenchNumberInput
                                        mt={8}
                                        label={FIELD_LABELS.insuranceMonthly}
                                        description="Montant fixe ajouté chaque mois (en plus de la mensualité de crédit)."
                                        key={form.key("insuranceMonthly")}
                                        {...form.getInputProps("insuranceMonthly")}
                                        error={insuranceError}
                                    />
                                ) : (
                                    <Flex direction={{ base: "column", sm: "row" }} gap={"md"} mt={8}>
                                        <FrenchNumberInput
                                            withAsterisk
                                            label={FIELD_LABELS.insuranceRateAnnual}
                                            description="Ex: 0,30 = 0,30%/an (pas 30%)."
                                            step={0.05}
                                            key={form.key("insuranceRateAnnual")}
                                            {...form.getInputProps("insuranceRateAnnual")}
                                            error={insuranceError}
                                        />

                                        <Radio.Group label="Base" key={form.key("insuranceBasis")} {...form.getInputProps("insuranceBasis")}>
                                            <Group mt={8}>
                                                <Radio value="initial" label="Capital initial" description="Prime plutôt constante." />
                                                <Radio value="remaining" label="Capital restant dû" description="Prime décroissante." />
                                            </Group>
                                        </Radio.Group>
                                    </Flex>
                                )}

                                <Text size="xs" c="dimmed" mt={6}>
                                    L’assurance est incluse dans la mensualité totale et dans le TAEG.
                                </Text>
                            </Box>

                            <Box>
                                <Radio.Group label="Garantie" key={form.key("guaranteeType")} {...form.getInputProps("guaranteeType")}>
                                    <Group mt={8}>
                                        <Radio value="none" label="Aucune" description="Pas de frais de garantie modélisés." />
                                        <Radio value="caution" label="Caution" description="Garantie via un organisme de cautionnement." />
                                        <Radio value="mortgage" label="Hypothèque" description="Sûreté réelle sur le bien (frais associés)." />
                                    </Group>
                                </Radio.Group>

                                <Text size="sm" c="dimmed" mt={6}>
                                    La garantie protège la banque. Les frais associés peuvent impacter le TAEG.
                                </Text>

                                <UnstyledButton
                                    type="button"
                                    onClick={() => setGuaranteeHelpOpen((v) => !v)}
                                    aria-expanded={guaranteeHelpOpen}
                                    aria-controls={guaranteeHelpId}
                                >
                                    <Text component="span" size="sm" c="dimmed" style={{ textDecoration: "underline" }}>
                                        <IconInfoCircle size={"14px"} /> Comment choisir ?
                                    </Text>
                                </UnstyledButton>

                                <Collapse in={guaranteeHelpOpen} id={guaranteeHelpId}>
                                    <Box mt={6}>
                                        <Text size="sm">
                                            <strong>Caution</strong> : garantie via un organisme ; coût et modalités selon dossier/organisme.
                                        </Text>
                                        <Text size="sm" mt={4}>
                                            <strong>Hypothèque</strong> : sûreté réelle sur le bien, avec des frais d’inscription. La banque peut utiliser l’hypothèque légale
                                            spéciale du prêteur de deniers. Elle remplace le privilège de prêteur de deniers (PPD) depuis le 1er janvier 2022.
                                        </Text>
                                        <Text size="sm" mt={4}>
                                            <Anchor
                                                href="https://www.lafinancepourtous.com/pratique/credit/credit-immobilier/pret-immo-l-essentiel-a-savoir/les-garanties/"
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                En savoir plus sur les garanties (lafinancepourtous.com)
                                            </Anchor>
                                        </Text>
                                    </Box>
                                </Collapse>

                                {guaranteeType !== "none" && (
                                    <Flex direction={{ base: "column", sm: "row" }} gap={"md"} mt={8}>
                                        <FrenchNumberInput
                                            label={FIELD_LABELS.guaranteeFee}
                                            description="Estimation des frais liés à la garantie (impacte le TAEG)."
                                            key={form.key("guaranteeFee")}
                                            {...form.getInputProps("guaranteeFee")}
                                            error={guaranteeFeeError}
                                        />

                                        <Radio.Group label="Paiement" key={form.key("guaranteePayment")} {...form.getInputProps("guaranteePayment")}>
                                            <Group mt={8}>
                                                <Radio value="upfront" label="Payés comptant" description="Payés au départ (hors prêt)." />
                                                <Radio
                                                    value="financed"
                                                    label="Financés"
                                                    description="Payés au départ via le prêt (réduit le montant net débloqué)."
                                                />
                                            </Group>
                                        </Radio.Group>
                                    </Flex>
                                )}

                                <Text size="xs" c="dimmed" mt={6}>
                                    Les frais de garantie sont inclus dans le TAEG (modélisés comme payés au départ).
                                </Text>
                            </Box>

                            <Box>
                                <FrenchNumberInput
                                    label={FIELD_LABELS.applicationFee}
                                    description="Payés au départ, hors prêt. Ils entrent dans le TAEG."
                                    key={form.key("applicationFee")}
                                    {...form.getInputProps("applicationFee")}
                                    error={applicationFeeError}
                                />
                                <Text size="xs" c="dimmed" mt={6}>
                                    Les frais de notaire de l’achat ne sont pas dans le TAEG.
                                </Text>
                            </Box>

                            <Flex direction="column" w="100%">
                                <Group justify="space-between" gap="xs">
                                    <InputLabel htmlFor={durationInputId} size="sm">
                                        Durée du prêt
                                    </InputLabel>
                                    <Text component="span" size="sm" fw={600}>
                                        {formatYears(durationYears)}
                                    </Text>
                                </Group>
                                <input
                                    type="range"
                                    id={durationInputId}
                                    min={MIN_LOAN_DURATION_YEARS}
                                    max={MAX_LOAN_DURATION_YEARS}
                                    step={1}
                                    value={durationYears}
                                    onChange={(event) => setFieldValue("durationYears", Number(event.currentTarget.value))}
                                    aria-valuetext={formatYears(durationYears)}
                                    aria-describedby={durationHelpId}
                                    style={{ width: "100%", accentColor: "var(--mantine-primary-color-filled)" }}
                                />
                                <Text id={durationHelpId} size="sm" c="dimmed" mt="xs">
                                    Un prêt plus long augmente la capacité, mais aussi le coût total.
                                </Text>
                            </Flex>

                            <Box>
                                <FrenchNumberInput
                                    withAsterisk
                                    label={FIELD_LABELS.interestRate}
                                    description={
                                        <>
                                            <Text component="span" style={{ display: "block" }} size="sm" c="dimmed">
                                                Taux nominal annuel du prêt (hors assurance). Le TAEG inclut aussi l’assurance et les frais.{" "}
                                                <Anchor href="https://www.service-public.gouv.fr/particuliers/vosdroits/F2456" target="_blank" rel="noreferrer">
                                                    En savoir plus
                                                </Anchor>
                                            </Text>
                                            {interestRateWarning !== undefined && (
                                                <Text component="span" style={{ display: "block" }} size="sm" fw={600} c="red.9">
                                                    Attention : {interestRateWarning}
                                                </Text>
                                            )}
                                        </>
                                    }
                                    key={form.key("interestRate")}
                                    step={0.1}
                                    {...form.getInputProps("interestRate")}
                                    error={interestRateError}
                                />
                            </Box>

                            <Group justify="flex-end" mt="md">
                                <Button type="submit">Valider</Button>
                            </Group>
                        </Flex>
                    </form>
                </Box>

                <VisuallyHidden role="status">{resultStatus}</VisuallyHidden>

                {hasInputErrors && (
                    <Box w={{ base: "100%", sm: "90%" }} px={{ base: "md", sm: 0 }}>
                        <Alert color="red" title={ERROR_TITLE} role="group" styles={{ title: { color: "var(--mantine-color-black)" } }}>
                            <List>
                                {errorFieldLabels.map((label) => (
                                    <List.Item key={label}>{label}</List.Item>
                                ))}
                            </List>
                        </Alert>
                    </Box>
                )}

                {blockerMessage !== null && (
                    <Box w={{ base: "100%", sm: "90%" }} px={{ base: "md", sm: 0 }}>
                        <Alert color="orange" title={BLOCKED_TITLE} role="group" styles={{ title: { color: "var(--mantine-color-black)" } }}>
                            {blockerMessage}
                        </Alert>
                    </Box>
                )}

                {!hasInputErrors && budgetBlocker === null && maxLoanPrincipal > 0 && (
                    <Box w={{ base: "100%", sm: "90%" }} px={{ base: "md", sm: 0 }}>
                        <Paper withBorder radius="md" p="lg" component="section" aria-label="Résultats">
                            <Group justify="space-between" align="flex-end" gap="xs">
                                <Title order={2}>Résultats</Title>
                                <Text size="sm" c="dimmed">
                                    Durée : {formatYears(durationYears)} • Taux : {formatRate(interestRate)}
                                    {insuranceMode === "rate" ? ` • Assurance : ${formatRate(insuranceRateAnnual)}/an` : ""}
                                </Text>
                            </Group>

                            <Divider my="md" />

                            <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
                                <Paper withBorder radius="md" p="md">
                                    <Stack gap={2}>
                                        <Text size="xs" c="dimmed">
                                            Capacité d’emprunt maximale
                                        </Text>
                                        <Text fw={700} size="xl">
                                            {formatFlooredCurrency(maxLoanPrincipal)}
                                        </Text>
                                    </Stack>
                                </Paper>

                                <Paper withBorder radius="md" p="md">
                                    <Stack gap={2}>
                                        <Text size="xs" c="dimmed">
                                            Budget mensuel (crédit + assurance)
                                        </Text>
                                        <Text fw={600} size="lg">
                                            {formatCurrency(monthlyBudget)}
                                        </Text>
                                    </Stack>
                                </Paper>

                                <Paper withBorder radius="md" p="md">
                                    <Stack gap={2}>
                                        <Text size="xs" c="dimmed">
                                            Mensualité crédit (hors assurance)
                                        </Text>
                                        <Text fw={600} size="lg">
                                            {formatCurrency(creditMonthlyInstallment)}
                                        </Text>
                                    </Stack>
                                </Paper>

                                <Paper withBorder radius="md" p="md">
                                    <Stack gap={2}>
                                        <Text size="xs" c="dimmed">
                                            Assurance
                                        </Text>
                                        <Text fw={600} size="lg">
                                            {insurancePerMonth.length === 0
                                                ? formatCurrency(0)
                                                : insuranceBasis === "remaining" && insuranceMode === "rate"
                                                  ? `${formatCurrency(insurancePerMonth[0] || 0)} (mois 1, puis décroissante)`
                                                  : formatCurrency(insurancePerMonth[0] || 0)}
                                        </Text>
                                    </Stack>
                                </Paper>

                                <Paper withBorder radius="md" p="md">
                                    <Stack gap={2}>
                                        <Text size="xs" c="dimmed">
                                            {annualEffectiveRateLabel}
                                        </Text>
                                        <Text fw={600} size="lg">
                                            {annualEffectiveRate === null ? "—" : formatPercent(annualEffectiveRate)}
                                        </Text>
                                    </Stack>
                                </Paper>

                                {guaranteeType !== "none" && guaranteePayment === "financed" && (
                                    <Paper withBorder radius="md" p="md">
                                        <Stack gap={2}>
                                            <Text size="xs" c="dimmed">
                                                Montant net disponible
                                            </Text>
                                            <Text fw={600} size="lg">
                                                {formatFlooredCurrency(netProjectAmount)}
                                            </Text>
                                        </Stack>
                                    </Paper>
                                )}
                            </SimpleGrid>

                            <Accordion multiple value={openSections} onChange={setOpenSections} mt="md">
                                {hasFees && (
                                    <Accordion.Item value="fees">
                                        <Accordion.Control>
                                            <Text fw={600}>Frais & montant net</Text>
                                        </Accordion.Control>
                                        <Accordion.Panel>
                                            <Table withTableBorder>
                                                <Table.Tbody>
                                                    {applicationFee > 0 && (
                                                        <Table.Tr>
                                                            <Table.Td>
                                                                <Text size="sm">Frais de dossier</Text>
                                                            </Table.Td>
                                                            <Table.Td align="right">
                                                                <Text size="sm" fw={600}>
                                                                    {formatCurrency(applicationFee)}
                                                                </Text>
                                                            </Table.Td>
                                                        </Table.Tr>
                                                    )}
                                                    {guaranteeType !== "none" && (
                                                        <>
                                                            <Table.Tr>
                                                                <Table.Td>
                                                                    <Text size="sm">Frais de garantie</Text>
                                                                </Table.Td>
                                                                <Table.Td align="right">
                                                                    <Text size="sm" fw={600}>
                                                                        {formatCurrency(guaranteeFeeApplied)}
                                                                    </Text>
                                                                </Table.Td>
                                                            </Table.Tr>
                                                            <Table.Tr>
                                                                <Table.Td>
                                                                    <Text size="sm">Paiement</Text>
                                                                </Table.Td>
                                                                <Table.Td align="right">
                                                                    <Text size="sm" fw={600}>
                                                                        {guaranteePayment === "upfront" ? "Au départ (comptant)" : "Au départ (via le prêt)"}
                                                                    </Text>
                                                                </Table.Td>
                                                            </Table.Tr>
                                                            {guaranteePayment === "financed" && (
                                                                <Table.Tr>
                                                                    <Table.Td>
                                                                        <Text size="sm">Montant net disponible pour le projet</Text>
                                                                    </Table.Td>
                                                                    <Table.Td align="right">
                                                                        <Text size="sm" fw={600}>
                                                                            {formatFlooredCurrency(netProjectAmount)}
                                                                        </Text>
                                                                    </Table.Td>
                                                                </Table.Tr>
                                                            )}
                                                        </>
                                                    )}
                                                </Table.Tbody>
                                            </Table>
                                        </Accordion.Panel>
                                    </Accordion.Item>
                                )}

                                <Accordion.Item value="costs">
                                    <Accordion.Control>
                                        <Text fw={600}>Coûts sur la durée</Text>
                                    </Accordion.Control>
                                    <Accordion.Panel>
                                        <Table withTableBorder>
                                            <Table.Tbody>
                                                <Table.Tr>
                                                    <Table.Td>
                                                        <Text size="sm">Total remboursé (crédit + assurance)</Text>
                                                    </Table.Td>
                                                    <Table.Td align="right">
                                                        <Text size="sm" fw={600}>
                                                            {formatWholeCurrency(totals.totalRepaid)}
                                                        </Text>
                                                    </Table.Td>
                                                </Table.Tr>
                                                {hasFees && (
                                                    <Table.Tr>
                                                        <Table.Td>
                                                            <Text size="sm">Total payé (crédit + assurance + frais)</Text>
                                                        </Table.Td>
                                                        <Table.Td align="right">
                                                            <Text size="sm" fw={600}>
                                                                {formatWholeCurrency(totals.totalPaidIncludingFees)}
                                                            </Text>
                                                        </Table.Td>
                                                    </Table.Tr>
                                                )}
                                                <Table.Tr>
                                                    <Table.Td>
                                                        <Text size="sm">Intérêts</Text>
                                                    </Table.Td>
                                                    <Table.Td align="right">
                                                        <Text size="sm" fw={600}>
                                                            {formatWholeCurrency(totals.totalInterest)}
                                                        </Text>
                                                    </Table.Td>
                                                </Table.Tr>
                                                <Table.Tr>
                                                    <Table.Td>
                                                        <Text size="sm">Assurance</Text>
                                                    </Table.Td>
                                                    <Table.Td align="right">
                                                        <Text size="sm" fw={600}>
                                                            {formatWholeCurrency(totals.totalInsurance)}
                                                        </Text>
                                                    </Table.Td>
                                                </Table.Tr>
                                                <Table.Tr>
                                                    <Table.Td>
                                                        <Text size="sm">Coût total (intérêts + assurance)</Text>
                                                    </Table.Td>
                                                    <Table.Td align="right">
                                                        <Text size="sm" fw={600}>
                                                            {formatWholeCurrency(totals.totalCost)}
                                                        </Text>
                                                    </Table.Td>
                                                </Table.Tr>
                                                {hasFees && (
                                                    <Table.Tr>
                                                        <Table.Td>
                                                            <Text size="sm">Coût total (intérêts + assurance + frais)</Text>
                                                        </Table.Td>
                                                        <Table.Td align="right">
                                                            <Text size="sm" fw={600}>
                                                                {formatWholeCurrency(totals.totalCostIncludingFees)}
                                                            </Text>
                                                        </Table.Td>
                                                    </Table.Tr>
                                                )}
                                                <Table.Tr>
                                                    <Table.Td>
                                                        <Text size="sm">{annualEffectiveRateLabel}</Text>
                                                    </Table.Td>
                                                    <Table.Td align="right">
                                                        <Text size="sm" fw={600}>
                                                            {annualEffectiveRate === null ? "—" : formatPercent(annualEffectiveRate)}
                                                        </Text>
                                                    </Table.Td>
                                                </Table.Tr>
                                                <Table.Tr>
                                                    <Table.Td>
                                                        <Text size="sm">Taux effectif hors assurance</Text>
                                                    </Table.Td>
                                                    <Table.Td align="right">
                                                        <Text size="sm" fw={600}>
                                                            {annualEffectiveRateWithoutInsurance === null
                                                                ? "—"
                                                                : formatPercent(annualEffectiveRateWithoutInsurance)}
                                                        </Text>
                                                    </Table.Td>
                                                </Table.Tr>
                                            </Table.Tbody>
                                        </Table>
                                    </Accordion.Panel>
                                </Accordion.Item>

                                <Accordion.Item value="assumptions">
                                    <Accordion.Control>
                                        <Text fw={600}>Hypothèses (pédagogiques)</Text>
                                    </Accordion.Control>
                                    <Accordion.Panel>
                                        <Text size="sm" c="dimmed">
                                            Budget mensuel : 35 % du revenu net avant impôt, moins les mensualités des crédits en cours (règle du Haut
                                            Conseil de stabilité financière, HCSF, assurance comprise). Mensualités constantes, taux nominal annuel converti en taux mensuel par division par 12,
                                            budget mensuel traité comme un plafond (mensualité crédit + assurance). L’application retient le mois le plus
                                            élevé, le HCSF l’année la plus élevée. Le résultat est un peu plus prudent si l’assurance porte sur le capital
                                            restant dû. TAEG estimé via un calcul d’IRR sur des flux mensuels, avec les frais de dossier et de garantie
                                            modélisés comme payés au départ. Les frais de notaire de l’achat ne sont pas dans le TAEG. Le TAEG
                                            compte toute l’assurance saisie, même la part que la banque n’exige pas. Il ne compte pas les frais de
                                            courtier, de compte bancaire et d’évaluation du bien. La capacité d’emprunt est affichée à l’euro inférieur, pour ne jamais dépasser le budget mensuel.
                                        </Text>
                                    </Accordion.Panel>
                                </Accordion.Item>

                                <Accordion.Item value="amortization">
                                    <Accordion.Control>
                                        <Text fw={600}>Tableau d’amortissement</Text>
                                    </Accordion.Control>
                                    <Accordion.Panel>
                                        <Table.ScrollContainer minWidth={500}>
                                            <Table striped highlightOnHover withTableBorder withColumnBorders w={"100%"}>
                                                <Table.Thead>
                                                    <Table.Tr>
                                                        <Table.Th>Mois</Table.Th>
                                                        <Table.Th>Capital initial</Table.Th>
                                                        <Table.Th>Intérêts</Table.Th>
                                                        <Table.Th>Amortissement</Table.Th>
                                                        <Table.Th>Mensualité (crédit)</Table.Th>
                                                        <Table.Th>Assurance</Table.Th>
                                                        <Table.Th>Total</Table.Th>
                                                        <Table.Th>Capital restant dû</Table.Th>
                                                    </Table.Tr>
                                                </Table.Thead>
                                                <Table.Tbody>
                                                    {amortizationTable.map((row) => (
                                                        <Table.Tr key={row.month}>
                                                            <Table.Td align="right">{row.month}</Table.Td>
                                                            <Table.Td align="right">{formatCurrency(row.capitalBefore)}</Table.Td>
                                                            <Table.Td align="right">{formatCurrency(row.interest)}</Table.Td>
                                                            <Table.Td align="right">{formatCurrency(row.amortization)}</Table.Td>
                                                            <Table.Td align="right">{formatCurrency(row.installment)}</Table.Td>
                                                            <Table.Td align="right">{formatCurrency(insurancePerMonth[row.month - 1] || 0)}</Table.Td>
                                                            <Table.Td align="right">
                                                                {formatCurrency(row.installment + (insurancePerMonth[row.month - 1] || 0))}
                                                            </Table.Td>
                                                            <Table.Td align="right">{formatCurrency(row.capitalAfter)}</Table.Td>
                                                        </Table.Tr>
                                                    ))}
                                                </Table.Tbody>
                                            </Table>
                                        </Table.ScrollContainer>
                                    </Accordion.Panel>
                                </Accordion.Item>
                            </Accordion>
                        </Paper>
                    </Box>
                )}
            </Flex>
        </Container>
    );
}
