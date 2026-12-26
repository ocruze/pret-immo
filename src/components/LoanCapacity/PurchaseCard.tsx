import { InputWrapperContext, Table, UnstyledButton, VisuallyHidden } from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";
import { useContext, useMemo, type ReactNode } from "react";

import { getInterestRateWarning } from "../../lib/loan";
import type { PurchaseInputErrors } from "../../lib/purchase";
import {
    describeCellContext,
    findSelectedRow,
    PURCHASE_COLUMNS,
    type PurchaseCard as Card,
    type PurchaseCell,
    type PurchaseColumn,
    type PurchaseSelection,
} from "../../lib/purchaseCard";
import { PURCHASE_DURATIONS } from "../../lib/purchaseRates";
import type { LoanFormValues } from "../../lib/savedInputs";
import { formatExactCurrency, formatPlainAmount, formatYears, numberFromInput } from "../../lib/number";
import FrenchNumberInput from "./FrenchNumberInput";
import { errorLineId, FIELD_IDS, SELECTED_CELL_ID } from "./loanFormFields";

import classes from "./PurchaseCard.module.css";

// The value that a narrow cell shows.
export type PurchaseView = "installment" | "interest";

type PurchaseCardProps = {
    card: Card;
    errors: PurchaseInputErrors;
    form: UseFormReturnType<LoanFormValues>;
    selection: PurchaseSelection;
    onSelectionChange: (selection: PurchaseSelection) => void;
    view: PurchaseView;
    labelledBy: string;
    // The ids of the sentences over the card that give the limits of the free fields.
    durationRangeId: string;
    contributionRangeId: string;
};

type DescribedInputProps = {
    // The texts of the page read before, then after the description of the field.
    before: string | undefined;
    after: string | undefined;
    children: ReactNode;
};

// Mantine writes `aria-describedby` from its own texts only. This adds the texts that are elsewhere in the page.
function DescribedInput({ before, after, children }: DescribedInputProps) {
    const wrapper = useContext(InputWrapperContext);
    const value = useMemo(
        () => ({ ...wrapper, describedBy: [before, wrapper.describedBy, after].filter(Boolean).join(" ") || undefined }),
        [wrapper, before, after]
    );
    return <InputWrapperContext value={value}>{children}</InputWrapperContext>;
}

type CardInputProps = {
    name: keyof PurchaseInputErrors;
    label: string;
    unit: string;
    error: string | undefined;
    // A value accepted, but to check. Like the error, its message is over the card.
    warning?: string;
    // The id of the sentence over the card that gives the limits of the field.
    rangeId?: string;
    required?: boolean;
    isLabelHidden?: boolean;
    value: unknown;
    onChange: (value: number | string) => void;
    step?: number;
};

// A field inside a cell of the card. Its error is a line of the box over the card, which describes it. Its warning is only read by screen readers here.
function CardInput({ name, error, warning, rangeId, isLabelHidden = false, value, onChange, unit, ...props }: CardInputProps) {
    return (
        <FrenchNumberInput
            {...props}
            id={FIELD_IDS[name]}
            unit={unit}
            value={value as number | string}
            onChange={onChange}
            error={error !== undefined}
            description={error === undefined ? warning : undefined}
            inputContainer={(input) => (
                <DescribedInput before={error === undefined ? undefined : errorLineId(name)} after={rangeId}>
                    {input}
                </DescribedInput>
            )}
            rightSectionWidth={`${unit.length * 0.4 + 0.6}rem`}
            classNames={{
                label: isLabelHidden ? classes.hiddenText : classes.inputLabel,
                input: classes.input,
                section: classes.inputUnit,
                description: classes.hiddenText,
            }}
        />
    );
}

type CellProps = {
    cell: PurchaseCell;
    column: PurchaseColumn;
    isSelected: boolean;
    view: PurchaseView;
    onSelect: () => void;
};

function ValueCell({ cell, column, isSelected, view, onSelect }: CellProps) {
    if (cell === null) {
        return (
            <Table.Td className={classes.emptyCell} data-free={column === "other" || undefined}>
                <span aria-hidden="true">—</span>
                <VisuallyHidden component="span">non calculé</VisuallyHidden>
            </Table.Td>
        );
    }

    const { installment, totalInterest } = cell.setting;
    const { setting, limit } = describeCellContext(cell, column);
    // A narrow cell shows one of the two amounts, without its unit. The other texts stay for the screen readers.
    const narrowHidden = (isHidden: boolean) => (isHidden ? ` ${classes.narrowHidden}` : "");

    return (
        <Table.Td className={classes.valueCell} data-free={column === "other" || undefined}>
            {/* The name of the button is its content: the visible amounts, with the words that the screen readers need around them. */}
            <UnstyledButton
                id={isSelected ? SELECTED_CELL_ID : undefined}
                className={classes.cell}
                data-shade={cell.shade ?? undefined}
                data-over={cell.isOverLimit || undefined}
                aria-pressed={isSelected}
                onClick={onSelect}
            >
                <VisuallyHidden component="span">{setting} : </VisuallyHidden>
                {cell.hasLoan ? (
                    <>
                        <span className={`${classes.installment}${narrowHidden(view !== "installment")}`}>
                            {formatPlainAmount(installment, 2)}
                            <span className={classes.narrowHidden}>&nbsp;€</span>
                        </span>
                        <VisuallyHidden component="span"> par mois, </VisuallyHidden>
                        <span className={`${classes.interest}${narrowHidden(view !== "interest")}`}>
                            {formatPlainAmount(totalInterest, 0)}
                            <span className={classes.narrowHidden}>&nbsp;€</span>
                        </span>
                        <VisuallyHidden component="span"> d’intérêts{limit}</VisuallyHidden>
                    </>
                ) : (
                    <>
                        <span className={classes.installment}>Aucun emprunt</span>
                        <VisuallyHidden component="span"> nécessaire</VisuallyHidden>
                    </>
                )}
            </UnstyledButton>
        </Table.Td>
    );
}

// The comparison: a row for each contribution, a column for each duration. The last row and the last column are free.
export default function PurchaseCard({ card, errors, form, selection, onSelectionChange, view, labelledBy, ...ranges }: PurchaseCardProps) {
    const { values, setFieldValue } = form;
    const selectedRow = findSelectedRow(card, selection);

    // A value typed in the free row or column moves the selection there. The field also calls this without a change, when it loses the focus.
    const handleFreeChange = (name: "otherContribution" | "otherDuration" | "otherRate", value: number | string) => {
        const hasChanged = String(value) !== String(values[name]);
        setFieldValue(name, value);
        if (!hasChanged) return;
        onSelectionChange(name === "otherContribution" ? { ...selection, row: "other" } : { ...selection, column: "other" });
    };

    const renderCells = (cells: PurchaseCell[], isRowSelected: boolean, row: PurchaseSelection["row"]) =>
        PURCHASE_COLUMNS.map((column, index) => (
            <ValueCell
                key={column}
                cell={cells[index]}
                column={column}
                view={view}
                isSelected={isRowSelected && selection.column === column}
                onSelect={() => onSelectionChange({ row, column })}
            />
        ));

    return (
        // The zone scrolls on a narrow screen, and the keyboard reaches it.
        <div className={classes.container}>
            <section
                className={classes.scroller}
                aria-labelledby={labelledBy}
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a zone that scrolls must take the focus, so that the keyboard can scroll it
                tabIndex={0}
                onScroll={(event) => event.currentTarget.toggleAttribute("data-scrolled", event.currentTarget.scrollLeft > 0)}
            >
                <Table aria-labelledby={labelledBy} classNames={{ table: classes.table }} withRowBorders={false}>
                    <colgroup>
                        <col className={classes.firstColumn} />
                        {PURCHASE_COLUMNS.map((column) => (
                            <col key={column} />
                        ))}
                    </colgroup>
                    <Table.Thead>
                        <Table.Tr>
                            <Table.Th scope="col">Apport utilisé</Table.Th>
                            {PURCHASE_DURATIONS.map((duration) => (
                                <Table.Th key={duration} scope="col">
                                    {formatYears(duration)}
                                </Table.Th>
                            ))}
                            <Table.Th scope="col" className={classes.freeHeader}>
                                <CardInput
                                    name="otherDuration"
                                    label="Autre durée"
                                    unit="ans"
                                    error={errors.otherDuration}
                                    rangeId={ranges.durationRangeId}
                                    value={values.otherDuration}
                                    onChange={(value) => handleFreeChange("otherDuration", value)}
                                />
                            </Table.Th>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Th scope="row">
                                Taux{" "}
                                <span className={classes.required} aria-hidden="true">
                                    *
                                </span>
                                <span className={classes.rateUnit}>% par an</span>
                            </Table.Th>
                            {PURCHASE_DURATIONS.map((duration) => {
                                const name = `rate${duration}` as const;
                                return (
                                    <Table.Td key={duration}>
                                        <CardInput
                                            name={name}
                                            required
                                            label={`Taux d’intérêt sur ${formatYears(duration)}, en % par an`}
                                            isLabelHidden
                                            unit="%"
                                            step={0.1}
                                            error={errors[name]}
                                            warning={getInterestRateWarning(numberFromInput(values[name]))}
                                            value={values[name]}
                                            onChange={(value) => setFieldValue(name, value)}
                                        />
                                    </Table.Td>
                                );
                            })}
                            <Table.Td className={classes.freeHeader}>
                                <CardInput
                                    name="otherRate"
                                    label="Taux d’intérêt sur l’autre durée, en % par an"
                                    isLabelHidden
                                    unit="%"
                                    step={0.1}
                                    error={errors.otherRate}
                                    warning={getInterestRateWarning(numberFromInput(values.otherRate))}
                                    value={values.otherRate}
                                    onChange={(value) => handleFreeChange("otherRate", value)}
                                />
                            </Table.Td>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {card.rows.map((row, index) => (
                            <Table.Tr key={row.contribution ?? "none"}>
                                <Table.Th scope="row">{row.contribution === undefined ? "—" : formatExactCurrency(row.contribution)}</Table.Th>
                                {renderCells(row.cells, index === selectedRow, row.contribution ?? "first")}
                            </Table.Tr>
                        ))}
                        <Table.Tr className={classes.freeRow}>
                            <Table.Th scope="row" className={classes.freeHeader}>
                                <CardInput
                                    name="otherContribution"
                                    label="Autre apport"
                                    unit="€"
                                    error={errors.otherContribution}
                                    rangeId={card.maxContribution === undefined ? undefined : ranges.contributionRangeId}
                                    value={values.otherContribution}
                                    onChange={(value) => handleFreeChange("otherContribution", value)}
                                />
                            </Table.Th>
                            {renderCells(card.otherRow, selection.row === "other", "other")}
                        </Table.Tr>
                    </Table.Tbody>
                </Table>
            </section>
        </div>
    );
}
