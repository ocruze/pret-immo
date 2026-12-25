import {
    Accordion,
    AccordionChevron,
    Alert,
    Anchor,
    Button,
    ComboboxChevron,
    createTheme,
    Input,
    NativeSelect,
    rem,
    SegmentedControl,
    type CSSVariablesResolver,
    type MantineColorsTuple,
} from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";

import accordion from "./components/Accordion/Accordion.module.css";
import alert from "./components/Alert/Alert.module.css";
import anchor from "./components/Anchor/Anchor.module.css";
import button from "./components/Button/Button.module.css";
import displayBar from "./components/DisplayBar/DisplayBar.module.css";
import input from "./components/Input/Input.module.css";

// The only place where a color is written. Components and CSS files use variables.
// Roles and rules of use: docs/design-system.md.
const palette = {
    white: "#ffffff",
    ink: "#14201e",
    secondaryText: "#4c5a57",
    action: "#0f5a52",
    result: "#0a433d",
    dimension: "#ffdf5e",
    dimensionOnLight: "#b77900",
    softBackground: "#dde8e5",
    fieldBorder: "#74837f",
    error: "#a8201a",
    attention: "#7a4b00",
    separator: "#cfdad7",
    softTextOnResult: "#c9e0db",
    grid: "#1d5c54",
    errorBackground: "#fdeeec",
    attentionBackground: "#fff4dc",
    hatchStripe: "#ecd29a",
} as const;

// The shades of the purchase card, from the lowest interest to the highest. Contrasts with the ink: docs/design-system.md.
const interest: MantineColorsTuple = ["#e6f0ed", "#c9ded9", "#acccc5", "#8fbab1", "#60a193", "#60a193", "#60a193", "#60a193", "#60a193", "#60a193"];

// Shade 6 is used for filled components and field errors, shade 1 for the background of an alert, shade 9 for its text.
const tone = (color: string, background: string): MantineColorsTuple => [background, background, background, color, color, color, color, color, color, color];

// Mantine uses gray-3 for frames, separators and tables, gray-4 for fields and radio buttons, gray-6 for secondary text.
const gray: MantineColorsTuple = [
    "#eef4f2",
    palette.softBackground,
    palette.softBackground,
    palette.separator,
    palette.fieldBorder,
    "#606f6b",
    palette.secondaryText,
    "#364340",
    "#25312f",
    palette.ink,
];

export const theme = createTheme({
    primaryColor: "action",
    // Mantine shows an arrow on links and accordions by default.
    cursorType: "pointer",
    colors: {
        action: tone(palette.action, palette.softBackground),
        gray,
        red: tone(palette.error, palette.errorBackground),
        attention: tone(palette.attention, palette.attentionBackground),
        interest,
    },
    white: palette.white,
    black: palette.ink,
    fontFamily: "Archivo, system-ui, sans-serif",
    fontSizes: { xs: rem(14), sm: rem(14), md: rem(16), lg: rem(18), xl: rem(24) },
    lineHeights: { xs: "1.4", sm: "1.5", md: "1.55", lg: "1.5", xl: "1.4" },
    headings: {
        sizes: {
            h1: { fontSize: "clamp(1.5rem, 1.1rem + 1.9vw, 2.375rem)", lineHeight: "1.2" },
            h2: { fontSize: "clamp(1.125rem, 1rem + 0.6vw, 1.5rem)", lineHeight: "1.3" },
        },
    },
    // The only scale of the room between two blocks, or between a block and the edge of its zone: 4, 8, 12, 16, 20, 24, 32, 40 and 48 px.
    // A “-plus” name is the step just above the name without it: 16, 24 and 40 px.
    spacing: {
        xs: rem(4),
        sm: rem(8),
        md: rem(12),
        "md-plus": rem(16),
        lg: rem(20),
        "lg-plus": rem(24),
        xl: rem(32),
        "xl-plus": rem(40),
        "2xl": rem(48),
    },
    // Right angles. Radio buttons stay round: Mantine draws them as circles when no radius is set.
    defaultRadius: 0,
    components: {
        Accordion: Accordion.extend({
            // The state of the section is in `aria-expanded`: the chevron is a decoration.
            defaultProps: { chevron: <AccordionChevron aria-hidden="true" /> },
            classNames: { item: accordion.item, control: accordion.control, label: accordion.label, content: accordion.content },
        }),
        Button: Button.extend({ defaultProps: { size: "md" }, classNames: { root: button.root, label: button.label } }),
        // Every field and list: `Input` is the base of NumberInput and NativeSelect.
        Input: Input.extend({ classNames: { input: input.input } }),
        // The arrow of the list is a decoration.
        NativeSelect: NativeSelect.extend({ defaultProps: { rightSection: <ComboboxChevron size="sm" aria-hidden="true" /> } }),
        // A link inside a text is underlined, so that its color is not the only cue.
        Anchor: Anchor.extend({ defaultProps: { underline: "always" }, classNames: { root: anchor.root } }),
        // A group with a name: the title of the box. The icon is a decoration.
        Alert: Alert.extend({
            defaultProps: { icon: <IconAlertCircle aria-hidden="true" />, role: "group" },
            classNames: { root: alert.root, title: alert.title, message: alert.message },
            styles: { root: { borderColor: "currentColor" } },
        }),
        SegmentedControl: SegmentedControl.extend({
            defaultProps: {
                color: "action",
                fullWidth: true,
                withItemsBorders: false,
                transitionDuration: 220,
                transitionTimingFunction: "cubic-bezier(0.3, 0.9, 0.4, 1)",
            },
            classNames: {
                root: displayBar.root,
                control: displayBar.control,
                input: displayBar.input,
                label: displayBar.label,
                indicator: displayBar.indicator,
            },
        }),
    },
});

// Colors that Mantine has no name for. They become CSS variables for components and CSS files.
export const cssVariablesResolver: CSSVariablesResolver = () => ({
    variables: {
        // Charts: on a white background or on the background of the panel, with a separator of the background color and a label in ink for each part.
        "--pi-chart-capital": "#00897b",
        // The capital that the early repayment repays in one go: the color of the result, darker than the capital of the installments.
        "--pi-chart-one-off-payment": palette.result,
        "--pi-chart-interest": "#b77900",
        "--pi-chart-insurance": "#5a6ad6",
        // The parts of the debt gauge and of the charts, shared by the parts and the swatches of the lists.
        "--pi-part-capital": "var(--pi-chart-capital)",
        "--pi-part-oneOffPayment": "var(--pi-chart-one-off-payment)",
        "--pi-part-interest": "var(--pi-chart-interest)",
        "--pi-part-currentLoans": "var(--mantine-color-gray-4)",
        "--pi-part-installment": "var(--mantine-primary-color-filled)",
        "--pi-part-insurance": "var(--pi-chart-insurance)",
        // A cell of the purchase card over the debt limit: a dark corner, which the eye sees, on a light hatching.
        "--pi-over-limit": palette.attention,
        "--pi-hatch-stripe": palette.hatchStripe,
        "--pi-hatch": `repeating-linear-gradient(45deg, ${palette.attentionBackground} 0 7px, ${palette.hatchStripe} 7px 10px)`,
        "--pi-result": palette.result,
        "--pi-result-grid": palette.grid,
        "--pi-result-text-soft": palette.softTextOnResult,
        "--pi-dimension": palette.dimension,
        "--pi-dimension-on-light": palette.dimensionOnLight,
    },
    // Mantine sets the hover of its buttons for each color scheme: its variables are replaced here.
    light: {
        "--mantine-color-action-filled-hover": palette.result,
        "--mantine-color-action-outline-hover": palette.softBackground,
        "--mantine-color-red-outline-hover": palette.errorBackground,
    },
    dark: {},
});
