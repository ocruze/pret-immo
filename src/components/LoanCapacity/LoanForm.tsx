import { Accordion, Input, Text } from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";
import type { ReactNode } from "react";

import { FIELD_LABELS, type FieldErrors } from "../../lib/errorFields";
import type { InputMode } from "../../lib/loan";
import type { Objective } from "../../lib/objective";
import { formatYears } from "../../lib/number";
import { GUARANTEES_URL, INSURANCE_URL } from "../../sources";
import AccordionTitle from "../Accordion/AccordionTitle";
import ExternalLink from "../ExternalLink/ExternalLink";
import FrenchNumberInput from "./FrenchNumberInput";
import { FIELD_IDS, FORM_SECTIONS, MAX_LOAN_DURATION_YEARS, MIN_LOAN_DURATION_YEARS, type LoanFormValues } from "./loanFormFields";
import SegmentedRadio from "./SegmentedRadio";

import numberInputClasses from "./FrenchNumberInput.module.css";
import classes from "./LoanForm.module.css";

type LoanFormProps = {
    // The capacity starts from the income or the budget. The amount starts from the capital to borrow, and the purchase from the price:
    // both always use the income. The duration and the rates of the purchase are in its card, not here.
    objective: Objective;
    form: UseFormReturnType<LoanFormValues>;
    errors: FieldErrors;
    interestRateWarning: string | undefined;
    // The value of each section, shown on its title when the section is closed.
    summaries: { insurance: string; guarantee: string; applicationFee: string };
    openSections: string[];
    onOpenSectionsChange: (sections: string[]) => void;
    onInputModeChange: (inputMode: InputMode) => void;
    // Called when a section has finished opening.
    onSectionOpened: (section: string) => void;
};

type SectionProps = { value: string; title: string; summary: string; hasError: boolean; onOpened: (section: string) => void; children: ReactNode };

function Section({ value, title, summary, hasError, onOpened, children }: SectionProps) {
    return (
        <Accordion.Item value={value}>
            <Accordion.Control>
                <AccordionTitle title={title} value={hasError ? "à corriger" : summary} hasError={hasError} />
            </Accordion.Control>
            {/* The fields can take the focus only when the opening is over: before, the content is hidden. */}
            <Accordion.Panel onTransitionEnd={() => onOpened(value)}>
                <div className={classes.sectionContent}>{children}</div>
            </Accordion.Panel>
        </Accordion.Item>
    );
}

export default function LoanForm({
    objective,
    form,
    errors,
    interestRateWarning,
    summaries,
    openSections,
    onOpenSectionsChange,
    onInputModeChange,
    onSectionOpened,
}: LoanFormProps) {
    const { values, setFieldValue } = form;

    const incomeFields = (
        <>
            <FrenchNumberInput
                id={FIELD_IDS.monthlyIncome}
                label={FIELD_LABELS.monthlyIncome}
                required
                unit="€"
                description="Net avant impôt."
                {...form.getInputProps("monthlyIncome")}
                error={errors.monthlyIncome}
            />
            <FrenchNumberInput
                id={FIELD_IDS.currentLoanInstallments}
                label={FIELD_LABELS.currentLoanInstallments}
                unit="€ par mois"
                description="Assurance comprise."
                {...form.getInputProps("currentLoanInstallments")}
                error={errors.currentLoanInstallments}
            />
        </>
    );

    return (
        <form className={classes.form} onSubmit={form.onSubmit(() => {})}>
            <Text size="sm" c="dimmed">
                Les champs marqués d’un * sont obligatoires.
            </Text>

            {objective === "purchase" ? (
                <>
                    <h2 className={classes.sectionTitle}>Votre achat</h2>
                    <FrenchNumberInput
                        id={FIELD_IDS.price}
                        label={FIELD_LABELS.price}
                        required
                        unit="€"
                        description="Le prix affiché, sans les frais."
                        {...form.getInputProps("price")}
                        error={errors.price}
                    />
                    <div className={classes.fields}>
                        <FrenchNumberInput
                            id={FIELD_IDS.purchaseFees}
                            label={FIELD_LABELS.purchaseFees}
                            unit="€"
                            description="Notaire et taxes."
                            {...form.getInputProps("purchaseFees")}
                            error={errors.purchaseFees}
                        />
                        <FrenchNumberInput
                            id={FIELD_IDS.availableContribution}
                            label={FIELD_LABELS.availableContribution}
                            unit="€"
                            description="L’épargne que vous pouvez mettre dans l’achat."
                            {...form.getInputProps("availableContribution")}
                            error={errors.availableContribution}
                        />
                    </div>
                    <h2 className={classes.sectionTitle}>Vos revenus</h2>
                    <div className={classes.fields}>{incomeFields}</div>
                </>
            ) : (
                <>
                    {objective === "amount" ? (
                        <FrenchNumberInput
                            id={FIELD_IDS.principal}
                            label={FIELD_LABELS.principal}
                            required
                            unit="€"
                            description="La somme que vous demandez à la banque."
                            {...form.getInputProps("principal")}
                            error={errors.principal}
                        />
                    ) : (
                        <SegmentedRadio
                            legend="Partir de"
                            options={[
                                { value: "income", label: "mon revenu" },
                                { value: "installment", label: "mon budget" },
                            ]}
                            value={values.inputMode}
                            onChange={onInputModeChange}
                        />
                    )}

                    <div className={classes.fields}>
                        {objective === "amount" || values.inputMode === "income" ? (
                            incomeFields
                        ) : (
                            <FrenchNumberInput
                                id={FIELD_IDS.monthlyBudget}
                                label={FIELD_LABELS.monthlyBudget}
                                required
                                unit="€ par mois"
                                description="Assurance comprise."
                                decimalScale={2}
                                {...form.getInputProps("monthlyBudget")}
                                error={errors.monthlyBudget}
                            />
                        )}
                    </div>

                    <div className={classes.fields}>
                        <div>
                            <div className={classes.durationHeader}>
                                <Input.Label htmlFor={FIELD_IDS.durationYears} className={numberInputClasses.label}>
                                    Durée du prêt
                                </Input.Label>
                                <span className={classes.durationValue}>{formatYears(values.durationYears)}</span>
                            </div>
                            <input
                                type="range"
                                id={FIELD_IDS.durationYears}
                                className={classes.slider}
                                min={MIN_LOAN_DURATION_YEARS}
                                max={MAX_LOAN_DURATION_YEARS}
                                step={1}
                                value={values.durationYears}
                                onChange={(event) => setFieldValue("durationYears", Number(event.currentTarget.value))}
                                aria-valuetext={formatYears(values.durationYears)}
                            />
                            <Input.Description className={classes.durationBounds}>
                                <span>{formatYears(MIN_LOAN_DURATION_YEARS)}</span>
                                <span>{formatYears(MAX_LOAN_DURATION_YEARS)} au plus</span>
                            </Input.Description>
                        </div>

                        <FrenchNumberInput
                            id={FIELD_IDS.interestRate}
                            label={FIELD_LABELS.interestRate}
                            required
                            unit="% par an"
                            description={
                                <>
                                    <span className={classes.helpLine}>Taux nominal, sans l’assurance.</span>
                                    {interestRateWarning !== undefined && (
                                        <Text component="span" className={classes.helpLine} size="sm" fw={600} c="attention">
                                            Attention : {interestRateWarning}
                                        </Text>
                                    )}
                                </>
                            }
                            step={0.1}
                            {...form.getInputProps("interestRate")}
                            error={errors.interestRate}
                        />
                    </div>
                </>
            )}

            <div>
                <h2 className={classes.sectionTitle}>Pour affiner</h2>
                <Accordion multiple order={3} value={openSections} onChange={onOpenSectionsChange}>
                    <Section
                        value={FORM_SECTIONS.insurance}
                        title="Assurance emprunteur"
                        summary={summaries.insurance}
                        hasError={errors.insurance !== undefined}
                        onOpened={onSectionOpened}
                    >
                        <SegmentedRadio
                            legend="Vous connaissez"
                            options={[
                                { value: "flat", label: "la prime mensuelle" },
                                { value: "rate", label: "le taux annuel" },
                            ]}
                            value={values.insuranceMode}
                            onChange={(value) => setFieldValue("insuranceMode", value)}
                        />
                        {values.insuranceMode === "flat" ? (
                            <FrenchNumberInput
                                id={FIELD_IDS.insuranceMonthly}
                                label={FIELD_LABELS.insuranceMonthly}
                                unit="€ par mois"
                                description="Montant payé chaque mois."
                                {...form.getInputProps("insuranceMonthly")}
                                error={errors.insurance}
                            />
                        ) : (
                            <>
                                <FrenchNumberInput
                                    id={FIELD_IDS.insuranceRateAnnual}
                                    label={FIELD_LABELS.insuranceRateAnnual}
                                    required
                                    unit="% par an"
                                    description="Exemple : 0,30 pour 0,30 % par an."
                                    step={0.05}
                                    {...form.getInputProps("insuranceRateAnnual")}
                                    error={errors.insurance}
                                />
                                <SegmentedRadio
                                    legend="Le taux s’applique au"
                                    options={[
                                        { value: "initial", label: "capital initial" },
                                        { value: "remaining", label: "capital restant dû" },
                                    ]}
                                    value={values.insuranceBasis}
                                    onChange={(value) => setFieldValue("insuranceBasis", value)}
                                />
                                <Text size="sm" c="dimmed">
                                    Capital initial : prime constante. Capital restant dû : prime en baisse.
                                </Text>
                            </>
                        )}
                        <ExternalLink href={INSURANCE_URL}>En savoir plus sur l’assurance (Service Public)</ExternalLink>
                    </Section>

                    <Section
                        value={FORM_SECTIONS.guarantee}
                        title="Garantie"
                        summary={summaries.guarantee}
                        hasError={errors.guaranteeFee !== undefined}
                        onOpened={onSectionOpened}
                    >
                        <SegmentedRadio
                            legend="Type de garantie"
                            options={[
                                { value: "none", label: "aucune" },
                                { value: "caution", label: "caution" },
                                { value: "mortgage", label: "hypothèque" },
                            ]}
                            value={values.guaranteeType}
                            onChange={(value) => setFieldValue("guaranteeType", value)}
                        />
                        <Text size="sm" c="dimmed">
                            Elle protège la banque si vous ne remboursez plus.
                        </Text>
                        {values.guaranteeType !== "none" && (
                            <>
                                <FrenchNumberInput
                                    id={FIELD_IDS.guaranteeFee}
                                    label={FIELD_LABELS.guaranteeFee}
                                    unit="€"
                                    description="Ils entrent dans le TAEG."
                                    {...form.getInputProps("guaranteeFee")}
                                    error={errors.guaranteeFee}
                                />
                                <SegmentedRadio
                                    legend="Ces frais sont payés"
                                    options={[
                                        { value: "upfront", label: "comptant" },
                                        { value: "financed", label: "avec le prêt" },
                                    ]}
                                    value={values.guaranteePayment}
                                    onChange={(value) => setFieldValue("guaranteePayment", value)}
                                />
                            </>
                        )}
                        <ExternalLink href={GUARANTEES_URL}>En savoir plus sur les garanties (La finance pour tous)</ExternalLink>
                    </Section>

                    <Section
                        value={FORM_SECTIONS.applicationFee}
                        title="Frais de dossier et de courtage"
                        summary={summaries.applicationFee}
                        hasError={errors.applicationFee !== undefined}
                        onOpened={onSectionOpened}
                    >
                        <FrenchNumberInput
                            id={FIELD_IDS.applicationFee}
                            label={FIELD_LABELS.applicationFee}
                            unit="€"
                            description={
                                objective === "purchase"
                                    ? "Payés au départ, hors prêt : ils ne changent pas la mensualité. Ils sont déduits de votre épargne conservée."
                                    : "Payés au départ, hors prêt : ils ne changent pas la mensualité. Ils entrent dans le TAEG et le coût total."
                            }
                            {...form.getInputProps("applicationFee")}
                            error={errors.applicationFee}
                        />
                    </Section>
                </Accordion>
            </div>
        </form>
    );
}
