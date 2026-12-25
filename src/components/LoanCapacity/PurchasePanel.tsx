import { Alert, Box, Text, Title, VisuallyHidden } from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";
import { IconAlertCircle } from "@tabler/icons-react";

import { describeErrorStatus, describePurchaseErrors, type ErrorField, type ErrorFieldName } from "../../lib/errorFields";
import type { LoanView } from "../../lib/objective";
import type { PurchaseInputErrors } from "../../lib/purchase";
import { describePurchaseCell, findSelectedCell, type PurchaseCard as Card, type PurchaseSelection } from "../../lib/purchaseCard";
import { areRatesStale, describeRatesMonth, PURCHASE_RATES } from "../../lib/purchaseRates";
import type { PurchaseSummary as Summary } from "../../lib/purchaseSummary";
import ExternalLink from "../ExternalLink/ExternalLink";
import ErrorAlert from "./ErrorAlert";
import type { LoanFormValues } from "./loanFormFields";
import PurchaseCard, { type PurchaseView } from "./PurchaseCard";
import PurchaseLegend from "./PurchaseLegend";
import PurchaseSummary from "./PurchaseSummary";
import SegmentedRadio from "./SegmentedRadio";

import classes from "./LoanCapacity.module.css";
import panelClasses from "./PurchasePanel.module.css";

// The date of the visit: read once, when the page loads.
const ARE_RATES_OLD = areRatesStale(PURCHASE_RATES.month, new Date());

const TITLE_ID = "purchase-card-title";
const CARD_NAME_ID = "purchase-card-name";

const VIEW_OPTIONS: { value: PurchaseView; label: string }[] = [
    { value: "installment", label: "Mensualités" },
    { value: "interest", label: "Intérêts" },
];
// The sentence over a narrow card, which shows one value in each cell.
const VIEW_CAPTIONS: Record<PurchaseView, string> = {
    installment: "Mensualités de crédit, en euros par mois. Touchez une case pour voir le détail.",
    interest: "Intérêts sur toute la durée, en euros. Touchez une case pour voir le détail.",
};

type PurchasePanelProps = {
    card: Card;
    // Null with an error in a field of the form.
    summary: Summary | null;
    errors: PurchaseInputErrors;
    // The fields in error, of the form and of the card.
    errorFields: ErrorField[];
    rateWarning: string | undefined;
    form: UseFormReturnType<LoanFormValues>;
    selection: PurchaseSelection;
    onSelectionChange: (selection: PurchaseSelection) => void;
    view: PurchaseView;
    onViewChange: (view: PurchaseView) => void;
    onFocusField: (name: ErrorFieldName) => void;
    onOpenView: (view: LoanView) => void;
};

// The panel of the purchase: the card that compares the contributions and the durations, then the selected setting.
export default function PurchasePanel(props: PurchasePanelProps) {
    const { card, summary, errors, errorFields, rateWarning, form, selection, onSelectionChange, view, onViewChange, onFocusField, onOpenView } = props;
    const errorSummary = errorFields.length === 0 ? null : describePurchaseErrors(errorFields);
    const selectedCell = findSelectedCell(card, selection);

    // One short message for screen readers: the errors, or the selected cell.
    const getStatus = (): string => {
        if (errorSummary !== null) return describeErrorStatus(errorSummary.title, errorFields);
        const missing = summary?.kind === "unavailable" ? summary.message : "";
        const cell = selectedCell === null ? missing : `${describePurchaseCell(selectedCell, selection.column)}.`;
        const shortfall = summary?.kind === "setting" && summary.shortfall !== null ? `${summary.shortfall.title}.` : "";
        const missingRates = summary?.kind === "setting" ? summary.yourLoan?.warning : null;
        return [cell, shortfall, missingRates, rateWarning].filter(Boolean).join(" ");
    };

    return (
        <section className={classes.panel} aria-label="Résultat">
            <Title order={2} id={TITLE_ID} className={classes.panelTitle}>
                Comparez votre apport et la durée
            </Title>

            {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the status role */}
            <VisuallyHidden role="status">{getStatus()}</VisuallyHidden>

            <Box hiddenFrom="sm">
                <SegmentedRadio legend="Valeur affichée dans la carte" isLegendHidden options={VIEW_OPTIONS} value={view} onChange={onViewChange} />
            </Box>

            <Text size="sm" c="dimmed">
                La ligne « Taux » donne le taux d’intérêt de chaque durée, sans l’assurance. Par défaut, ce sont les taux moyens{" "}
                {describeRatesMonth(PURCHASE_RATES.month)} (
                <ExternalLink href={PURCHASE_RATES.sourceUrl} className={panelClasses.sourceLink}>
                    {PURCHASE_RATES.source}
                </ExternalLink>
                ) : remplacez-les par les taux de votre offre.
            </Text>

            {ARE_RATES_OLD && (
                <Alert
                    color="attention"
                    title="Ces taux datent de plus de 6 mois. Vérifiez les taux actuels."
                    icon={<IconAlertCircle aria-hidden="true" />}
                    classNames={{ root: classes.alert, title: classes.alertTitle }}
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the group role
                    role="group"
                />
            )}

            {rateWarning !== undefined && (
                <Text size="sm" fw={600} c="attention">
                    Attention : {rateWarning}
                </Text>
            )}

            {errorSummary !== null && <ErrorAlert {...errorSummary} errorFields={errorFields} onFocusField={onFocusField} />}

            <div>
                <VisuallyHidden component="span" id={CARD_NAME_ID}>
                    Carte de l’apport et de la durée
                </VisuallyHidden>
                <Text size="sm" c="dimmed" className={panelClasses.caption}>
                    <Box component="span" visibleFrom="sm">
                        Dans chaque case : la mensualité de crédit, puis les intérêts sur toute la durée.
                    </Box>
                    <Box component="span" hiddenFrom="sm">
                        {VIEW_CAPTIONS[view]}
                    </Box>
                </Text>
                <PurchaseCard
                    card={card}
                    errors={errors}
                    form={form}
                    selection={selection}
                    onSelectionChange={onSelectionChange}
                    view={view}
                    labelledBy={CARD_NAME_ID}
                />
            </div>

            {summary !== null && <PurchaseLegend />}

            {summary !== null && <PurchaseSummary summary={summary} onOpenView={onOpenView} />}
        </section>
    );
}
