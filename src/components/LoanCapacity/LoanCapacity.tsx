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
    NumberInput,
    Paper,
    Radio,
    SimpleGrid,
    Slider,
    Stack,
    Table,
    Text,
    Title,
    UnstyledButton,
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
    calculateTotalPaid,
    DEBT_TO_INCOME_RATIO,
    findBudgetBlocker,
    getAnnualEffectiveRateLabel,
    toMonthlyRate,
    validateApplicationFee,
    validateBudgetInputs,
    type InputMode,
} from "../../lib/loan";

type InsuranceMode = "flat" | "rate";
type InsuranceBasis = "initial" | "remaining";
type GuaranteeType = "none" | "caution" | "mortgage";
type GuaranteePayment = "upfront" | "financed";

// Constants
const MAX_LOAN_DURATION_YEARS = 25;
const DEFAULT_RATE = 3.8;
const DEFAULT_INSURANCE_RATE = 0.3;

const numberFromInput = (value: unknown): number | undefined => {
    if (value === "" || value === null || value === undefined) return undefined;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : undefined;
};

const requiredNumberMin = (invalidTypeMessage: string, minValue: number, minMessage: string) =>
    z.preprocess(
        (value) => {
            const numeric = numberFromInput(value);
            return numeric === undefined ? NaN : numeric;
        },
        z.number({ message: invalidTypeMessage }).min(minValue, { message: minMessage })
    );

const optionalNumberMinDefault0 = (invalidTypeMessage: string, minValue: number, minMessage: string) =>
    z.preprocess(
        (value) => {
            const numeric = numberFromInput(value);
            return numeric === undefined ? 0 : numeric;
        },
        z.number({ message: invalidTypeMessage }).min(minValue, { message: minMessage })
    );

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

const loanCapacitySchema = z
    .object({
        inputMode: z.enum(["income", "installment"], { message: "Veuillez choisir une méthode de saisie" }),
        // Budget fields are validated together in superRefine (see validateBudgetInputs).
        monthlyIncome: z.unknown(),
        currentLoanInstallments: z.unknown(),
        monthlyBudget: z.unknown(),
        // Validated in superRefine (see validateApplicationFee).
        applicationFee: z.unknown(),
        insuranceMode: z.enum(["flat", "rate"], { message: "Veuillez choisir un mode d’assurance" }),
        insuranceMonthly: optionalNumberMinDefault0("L’assurance mensuelle doit être un nombre", 0, "L’assurance mensuelle ne peut pas être négative"),
        insuranceRateAnnual: optionalNumberMinDefault0("Le taux d’assurance doit être un nombre", 0, "Le taux d’assurance ne peut pas être négatif"),
        insuranceBasis: z.enum(["initial", "remaining"], { message: "Veuillez choisir une base de calcul" }),
        guaranteeType: z.enum(["none", "caution", "mortgage"], { message: "Veuillez choisir un type de garantie" }),
        guaranteeFee: optionalNumberMinDefault0("Les frais de garantie doivent être un nombre", 0, "Les frais de garantie ne peuvent pas être négatifs"),
        guaranteePayment: z.enum(["upfront", "financed"], { message: "Veuillez choisir un mode de paiement" }),
        interestRate: requiredNumberMin("Le taux d’intérêt doit être un nombre", 0, "Le taux d’intérêt ne peut pas être négatif"),
        durationYears: requiredIntNumberInRange(
            "La durée doit être un nombre",
            1,
            MAX_LOAN_DURATION_YEARS,
            `La durée doit être comprise entre 1 et ${MAX_LOAN_DURATION_YEARS} ans`
        ),
    })
    .superRefine((values, ctx) => {
        const budgetErrors = validateBudgetInputs({
            inputMode: values.inputMode,
            monthlyIncome: numberFromInput(values.monthlyIncome),
            currentLoanInstallments: numberFromInput(values.currentLoanInstallments),
            monthlyBudget: numberFromInput(values.monthlyBudget),
        });
        for (const [field, message] of Object.entries(budgetErrors)) {
            ctx.addIssue({ code: "custom", path: [field], message });
        }

        const applicationFeeError = validateApplicationFee(numberFromInput(values.applicationFee));
        if (applicationFeeError) {
            ctx.addIssue({ code: "custom", path: ["applicationFee"], message: applicationFeeError });
        }

        if (values.insuranceMode === "rate" && values.insuranceRateAnnual <= 0) {
            ctx.addIssue({
                code: "custom",
                path: ["insuranceRateAnnual"],
                message: "Le taux d’assurance est requis dans ce mode",
            });
        }

        if (values.guaranteeType !== "none" && values.guaranteeFee <= 0) {
            ctx.addIssue({
                code: "custom",
                path: ["guaranteeFee"],
                message: "Veuillez renseigner les frais de garantie",
            });
        }
    });

const pickMonthlyBudget = (hasErrors: boolean, inputMode: InputMode, incomeBudget: number, manualBudget: number): number => {
    if (hasErrors) return 0;
    return inputMode === "income" ? incomeBudget : manualBudget;
};

const formatCurrency = (value: number): string =>
    new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);

const formatPercent = (value: number): string =>
    new Intl.NumberFormat("fr-FR", {
        style: "percent",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);

export default function LoanCapacity() {
    const [insuranceHelpOpen, setInsuranceHelpOpen] = useState(false);
    const [guaranteeHelpOpen, setGuaranteeHelpOpen] = useState(false);

    const insuranceHelpId = "insurance-help";
    const guaranteeHelpId = "guarantee-help";
    const durationLabelId = "duration-label";

    const form = useForm({
        mode: "controlled",
        initialValues: {
            inputMode: "income" as InputMode,
            monthlyIncome: 2600,
            currentLoanInstallments: 0,
            monthlyBudget: calculateMonthlyBudget(2600, 0),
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
    const incomeBudget = monthlyIncome > 0 && currentLoanInstallments >= 0 ? calculateMonthlyBudget(monthlyIncome, currentLoanInstallments) : 0;
    const manualBudget = Number(values.monthlyBudget) || 0;
    const monthlyBudget = pickMonthlyBudget(hasBudgetErrors, inputMode, incomeBudget, manualBudget);
    const applicationFeeError = validateApplicationFee(numberFromInput(values.applicationFee));
    const hasInputErrors = hasBudgetErrors || applicationFeeError !== undefined;
    const budgetBlocker = hasInputErrors
        ? null
        : findBudgetBlocker({ monthlyBudget, currentLoanInstallments, monthlyInsurance: insuranceMode === "flat" ? insuranceMonthly : 0 });

    const handleInputModeChange = (value: string) => {
        // Start the manual budget from the budget computed from the income.
        const current = form.getValues();
        const startBudget = calculateMonthlyBudget(numberFromInput(current.monthlyIncome) ?? 0, numberFromInput(current.currentLoanInstallments) ?? 0);
        if (value === "installment" && current.inputMode === "income" && startBudget > 0) {
            setFieldValue("monthlyBudget", startBudget);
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
        const totalCostIncludingFees = totalCost + totalFees;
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
    }, [amortizationTable, insurancePerMonth, totalFees, applicationFee, guaranteeFeeApplied, guaranteePayment]);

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
                                        <NumberInput
                                            withAsterisk
                                            label="Revenu mensuel net avant impôt"
                                            description="Revenu net avant impôt, sans les revenus exceptionnels. La banque ne retient qu’une partie des loyers."
                                            key={form.key("monthlyIncome")}
                                            {...form.getInputProps("monthlyIncome")}
                                            error={budgetErrors.monthlyIncome}
                                        />

                                        <NumberInput
                                            label="Mensualités des crédits en cours"
                                            description="Tous les crédits : auto, consommation, immobilier. Un prêt relais ne compte pas s’il finance au plus 80 % de la valeur nette du bien vendu."
                                            placeholder="0"
                                            key={form.key("currentLoanInstallments")}
                                            {...form.getInputProps("currentLoanInstallments")}
                                            error={budgetErrors.currentLoanInstallments}
                                        />
                                    </>
                                )}

                                <NumberInput
                                    withAsterisk
                                    label="Budget mensuel"
                                    decimalScale={2}
                                    key={form.key("monthlyBudget")}
                                    disabled={inputMode === "income"}
                                    {...form.getInputProps("monthlyBudget")}
                                    value={inputMode === "income" ? (hasBudgetErrors ? "" : monthlyBudget) : form.getInputProps("monthlyBudget").value}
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
                                    <NumberInput
                                        mt={8}
                                        label="Prime mensuelle (€/mois)"
                                        description="Montant fixe ajouté chaque mois (en plus de la mensualité de crédit)."
                                        placeholder="0"
                                        min={0}
                                        key={form.key("insuranceMonthly")}
                                        {...form.getInputProps("insuranceMonthly")}
                                    />
                                ) : (
                                    <Flex direction={{ base: "column", sm: "row" }} gap={"md"} mt={8}>
                                        <NumberInput
                                            withAsterisk
                                            label="Taux d’assurance (% / an)"
                                            description="Ex: 0,30 = 0,30%/an (pas 30%)."
                                            placeholder="0.30"
                                            min={0}
                                            step={0.05}
                                            key={form.key("insuranceRateAnnual")}
                                            {...form.getInputProps("insuranceRateAnnual")}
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
                                        <NumberInput
                                            label="Frais de garantie (€)"
                                            description="Estimation des frais liés à la garantie (impacte le TAEG)."
                                            placeholder="0"
                                            min={0}
                                            key={form.key("guaranteeFee")}
                                            {...form.getInputProps("guaranteeFee")}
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
                                <NumberInput
                                    label="Frais de dossier (€)"
                                    description="Payés au départ, hors prêt. Ils entrent dans le TAEG."
                                    placeholder="0"
                                    min={0}
                                    key={form.key("applicationFee")}
                                    {...form.getInputProps("applicationFee")}
                                    error={applicationFeeError}
                                />
                                <Text size="xs" c="dimmed" mt={6}>
                                    Les frais de notaire de l’achat ne sont pas dans le TAEG.
                                </Text>
                            </Box>

                            <Flex direction="column" w="100%">
                                <InputLabel id={durationLabelId} size="sm">
                                    Durée (années)
                                </InputLabel>
                                <Slider
                                    thumbProps={{ "aria-labelledby": durationLabelId }}
                                    restrictToMarks
                                    min={1}
                                    max={25}
                                    marks={[5, 10, 15, 20, 25].map((v) => ({ value: v, label: v }))}
                                    key={form.key("durationYears")}
                                    {...form.getInputProps("durationYears")}
                                />
                                <Text size="sm" c="dimmed" mt={"lg"}>
                                    Plus la durée est longue, plus la mensualité baisse, mais le coût total augmente.
                                </Text>
                            </Flex>

                            <Box>
                                <NumberInput
                                    withAsterisk
                                    label="Taux d’intérêt (%)"
                                    description={
                                        <Text component="span" style={{ display: "block" }} size="sm" c="dimmed">
                                            Taux nominal annuel du prêt (hors assurance). Le TAEG inclut aussi l’assurance et les frais.{" "}
                                            <Anchor href="https://www.service-public.gouv.fr/particuliers/vosdroits/F2456" target="_blank" rel="noreferrer">
                                                En savoir plus
                                            </Anchor>
                                        </Text>
                                    }
                                    placeholder="3.8"
                                    key={form.key("interestRate")}
                                    step={0.1}
                                    {...form.getInputProps("interestRate")}
                                />
                            </Box>

                            <Group justify="flex-end" mt="md">
                                <Button type="submit">Valider</Button>
                            </Group>
                        </Flex>
                    </form>
                </Box>

                {budgetBlocker !== null && (
                    <Box w={{ base: "100%", sm: "90%" }} px={{ base: "md", sm: 0 }}>
                        <Alert color="orange" title="Aucune capacité d’emprunt calculable" role="alert">
                            {budgetBlocker === "currentLoans"
                                ? `Vos crédits en cours (${formatCurrency(currentLoanInstallments)} par mois) atteignent ou dépassent 35 % de votre revenu (${formatCurrency(monthlyIncome * DEBT_TO_INCOME_RATIO)}). Le budget mensuel vaut 0 €.`
                                : `La prime d’assurance (${formatCurrency(insuranceMonthly)} par mois) atteint ou dépasse le budget mensuel (${formatCurrency(monthlyBudget)}). Il ne reste rien pour rembourser le crédit.`}
                        </Alert>
                    </Box>
                )}

                {!hasInputErrors && budgetBlocker === null && maxLoanPrincipal > 0 && (
                    <Box w={{ base: "100%", sm: "90%" }} px={{ base: "md", sm: 0 }}>
                        <Paper withBorder radius="md" p="lg" component="section" aria-label="Résultats" aria-live="polite">
                            <Group justify="space-between" align="flex-end" gap="xs">
                                <Title order={2}>Résultats</Title>
                                <Text size="sm" c="dimmed">
                                    Durée : {durationYears} ans • Taux : {interestRate}%
                                    {insuranceMode === "rate" ? ` • Assurance : ${insuranceRateAnnual}%/an` : ""}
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
                                            {formatCurrency(maxLoanPrincipal)}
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
                                                {formatCurrency(netProjectAmount)}
                                            </Text>
                                        </Stack>
                                    </Paper>
                                )}
                            </SimpleGrid>

                            <Accordion mt="md">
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
                                                                            {formatCurrency(netProjectAmount)}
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
                                                            {formatCurrency(totals.totalRepaid)}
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
                                                                {formatCurrency(totals.totalPaidIncludingFees)}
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
                                                            {formatCurrency(totals.totalInterest)}
                                                        </Text>
                                                    </Table.Td>
                                                </Table.Tr>
                                                <Table.Tr>
                                                    <Table.Td>
                                                        <Text size="sm">Assurance</Text>
                                                    </Table.Td>
                                                    <Table.Td align="right">
                                                        <Text size="sm" fw={600}>
                                                            {formatCurrency(totals.totalInsurance)}
                                                        </Text>
                                                    </Table.Td>
                                                </Table.Tr>
                                                <Table.Tr>
                                                    <Table.Td>
                                                        <Text size="sm">Coût total (intérêts + assurance)</Text>
                                                    </Table.Td>
                                                    <Table.Td align="right">
                                                        <Text size="sm" fw={600}>
                                                            {formatCurrency(totals.totalCost)}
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
                                                                {formatCurrency(totals.totalCostIncludingFees)}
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
                                            Budget mensuel : 35 % du revenu net avant impôt, moins les mensualités des crédits en cours (règle du HCSF,
                                            assurance comprise). Mensualités constantes, taux nominal annuel converti en taux mensuel par division par 12,
                                            budget mensuel traité comme un plafond (mensualité crédit + assurance). L’application retient le mois le plus
                                            élevé, le HCSF l’année la plus élevée. Le résultat est un peu plus prudent si l’assurance porte sur le capital
                                            restant dû. TAEG estimé via un calcul d’IRR sur des flux mensuels, avec les frais de dossier et de garantie
                                            modélisés comme payés au départ. Les frais de notaire de l’achat ne sont pas dans le TAEG.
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
