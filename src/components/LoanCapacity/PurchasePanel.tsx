import { Alert, Box, SegmentedControl, Text, Title, VisuallyHidden } from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";

import { describeErrorStatus, describePurchaseErrors, type ErrorField, type ErrorFieldName } from "../../lib/errorFields";
import { MAX_LOAN_DURATION_YEARS } from "../../lib/loan";
import { formatExactCurrency } from "../../lib/number";
import type { PurchaseInputErrors } from "../../lib/purchase";
import { describePurchaseCell, findSelectedCell, type PurchaseCard as Card, type PurchaseSelection } from "../../lib/purchaseCard";
import { areRatesStale, describeRatesMonth, PURCHASE_RATES } from "../../lib/purchaseRates";
import type { PurchaseSummary as Summary } from "../../lib/purchaseSummary";
import type { LoanFormValues } from "../../lib/savedInputs";
import ExternalLink from "../ExternalLink/ExternalLink";
import ErrorAlert from "./ErrorAlert";
import PurchaseCard, { type PurchaseView } from "./PurchaseCard";
import PurchaseLegend from "./PurchaseLegend";
import PurchaseSummary from "./PurchaseSummary";

import classes from "./LoanCapacity.module.css";
import panelClasses from "./PurchasePanel.module.css";

// The date of the visit: read once, when the page loads.
const ARE_RATES_OLD = areRatesStale(PURCHASE_RATES.month, new Date());

const TITLE_ID = "purchase-card-title";
const CARD_NAME_ID = "purchase-card-name";
const DURATION_RANGE_ID = "purchase-duration-range";
const CONTRIBUTION_RANGE_ID = "purchase-contribution-range";

const VIEW_OPTIONS: { value: PurchaseView; label: string }[] = [
    { value: "installment", label: "Mensualités" },
    { value: "interest", label: "Intérêts" },
];
// Under the title of the warning about a very high rate.
const HIGH_RATES_ADVICE = "Vérifiez votre saisie.";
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
    // The title of the warning about a very high rate, which names its durations.
    highRates: string | undefined;
    form: UseFormReturnType<LoanFormValues>;
    selection: PurchaseSelection;
    onSelectionChange: (selection: PurchaseSelection) => void;
    view: PurchaseView;
    onViewChange: (view: PurchaseView) => void;
    onFocusField: (name: ErrorFieldName) => void;
    onOpenDetail: (screen: "detail" | "simulation") => void;
    // Says that all the inputs were reset. It starts the message for screen readers.
    resetMessage: string | undefined;
};

// The panel of the purchase: the card that compares the contributions and the durations, then the selected setting.
export default function PurchasePanel(props: PurchasePanelProps) {
    const { card, summary, errors, errorFields, highRates, form, selection, onSelectionChange, view, onViewChange, onFocusField, onOpenDetail, resetMessage } =
        props;
    const errorSummary = errorFields.length === 0 ? null : describePurchaseErrors(errorFields);
    const selectedCell = findSelectedCell(card, selection);

    // One short message for screen readers: the errors, or the selected cell.
    const getStatus = (): string => {
        if (errorSummary !== null) return describeErrorStatus(errorSummary.title, errorFields);
        const missing = summary?.kind === "unavailable" ? summary.message : "";
        const cell = selectedCell === null ? missing : `${describePurchaseCell(selectedCell, selection.column)}.`;
        const shortfall = summary?.kind === "setting" && summary.shortfall !== null ? `${summary.shortfall.title}.` : "";
        const missingRates = summary?.kind === "setting" ? summary.yourLoan?.warning : null;
        const rateWarning = highRates === undefined ? "" : `${highRates}. ${HIGH_RATES_ADVICE}`;
        return [cell, shortfall, missingRates, rateWarning].filter(Boolean).join(" ");
    };

    return (
        <section className={classes.panel} aria-label="Résultat">
            <Title order={2} id={TITLE_ID} className={classes.panelTitle}>
                Comparez votre apport et la durée
            </Title>

            {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the Mantine component renders the status role */}
            <VisuallyHidden role="status">{[resetMessage, getStatus()].filter(Boolean).join(" ")}</VisuallyHidden>

            <Box hiddenFrom="sm">
                <SegmentedControl aria-label="Valeur affichée dans la carte" data={VIEW_OPTIONS} value={view} onChange={onViewChange} />
            </Box>

            <Text size="sm" c="dimmed">
                La ligne « Taux » donne le taux d’intérêt de chaque durée, sans l’assurance. Par défaut, ce sont les taux moyens{" "}
                {describeRatesMonth(PURCHASE_RATES.month)} (
                <ExternalLink href={PURCHASE_RATES.sourceUrl} className={panelClasses.sourceLink}>
                    {PURCHASE_RATES.source}
                </ExternalLink>
                ) : remplacez-les par les taux de votre offre.
            </Text>

            {ARE_RATES_OLD && <Alert color="attention" title="Ces taux datent de plus de 6 mois. Vérifiez les taux actuels." />}

            {highRates !== undefined && (
                <Alert color="attention" title={highRates}>
                    {HIGH_RATES_ADVICE}
                </Alert>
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
                    <span className={panelClasses.ranges}>
                        <span id={DURATION_RANGE_ID}>«&nbsp;Autre&nbsp;durée&nbsp;»&nbsp;: de 1 à {MAX_LOAN_DURATION_YEARS} ans.</span>
                        {card.maxContribution !== undefined && (
                            <>
                                {" "}
                                <span id={CONTRIBUTION_RANGE_ID}>
                                    «&nbsp;Autre&nbsp;apport&nbsp;»&nbsp;: {formatExactCurrency(card.maxContribution)} au plus.
                                </span>
                            </>
                        )}
                    </span>
                </Text>
                <PurchaseCard
                    card={card}
                    errors={errors}
                    form={form}
                    selection={selection}
                    onSelectionChange={onSelectionChange}
                    view={view}
                    labelledBy={CARD_NAME_ID}
                    durationRangeId={DURATION_RANGE_ID}
                    contributionRangeId={CONTRIBUTION_RANGE_ID}
                />
            </div>

            {summary !== null && <PurchaseLegend />}

            {summary !== null && <PurchaseSummary summary={summary} onOpenDetail={onOpenDetail} />}
        </section>
    );
}
