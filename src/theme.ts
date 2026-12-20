import {
    Alert,
    Anchor,
    createTheme,
    defaultVariantColorsResolver,
    rem,
    type CSSVariablesResolver,
    type MantineColorsTuple,
    type VariantColorsResolver,
} from "@mantine/core";

// The only place where a color is written. Components and CSS files use variables.
// Roles and rules of use: docs/design-system.md.
export const palette = {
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
} as const;

// Always on a white background, with a white separator and a label in ink for each part.
export const chartColors = {
    capital: "#00897b",
    interest: "#b77900",
    insurance: "#5a6ad6",
} as const;

const toChannels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

// Color between two hex colors: 0 gives `from`, 1 gives `to`.
const mix = (from: string, to: string, ratio: number) => {
    const [a, b] = [toChannels(from), toChannels(to)];
    return `#${a
        .map((channel, index) =>
            Math.round(channel + (b[index] - channel) * ratio)
                .toString(16)
                .padStart(2, "0")
        )
        .join("")}`;
};

// Shade 6 is the color itself: Mantine uses it for filled components and borders.
const scale = (base: string): MantineColorsTuple => [
    mix(base, palette.white, 0.92),
    mix(base, palette.white, 0.84),
    mix(base, palette.white, 0.7),
    mix(base, palette.white, 0.55),
    mix(base, palette.white, 0.35),
    mix(base, palette.white, 0.15),
    base,
    mix(base, palette.ink, 0.2),
    mix(base, palette.ink, 0.4),
    mix(base, palette.ink, 0.6),
];

// Mantine uses gray-3 for frames, separators and tables, gray-4 for fields and radio buttons, gray-6 for secondary text.
const gray: MantineColorsTuple = [
    mix(palette.softBackground, palette.white, 0.5),
    palette.softBackground,
    mix(palette.softBackground, palette.separator, 0.5),
    palette.separator,
    palette.fieldBorder,
    mix(palette.fieldBorder, palette.secondaryText, 0.5),
    palette.secondaryText,
    mix(palette.secondaryText, palette.ink, 0.4),
    mix(palette.secondaryText, palette.ink, 0.7),
    palette.ink,
];

// Mantine uses red-6 for field errors.
const red = scale(palette.error);
const attention = scale(palette.attention);

// Alerts have a soft background, a border and a title in their color.
const alertBackgrounds: Record<string, string> = {
    red: palette.errorBackground,
    attention: palette.attentionBackground,
};

const variantColorResolver: VariantColorsResolver = (input) => {
    const resolved = defaultVariantColorsResolver(input);
    const background = input.color === undefined ? undefined : alertBackgrounds[input.color];
    if (input.variant !== "light" || input.color === undefined || background === undefined) return resolved;
    const color = `var(--mantine-color-${input.color}-6)`;
    return { ...resolved, background, color, border: `1px solid ${color}` };
};

export const theme = createTheme({
    primaryColor: "action",
    primaryShade: { light: 6, dark: 6 },
    colors: { action: scale(palette.action), gray, red, attention },
    white: palette.white,
    black: palette.ink,
    variantColorResolver,
    fontFamily: "Archivo, system-ui, sans-serif",
    fontFamilyMonospace: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    fontSizes: { xs: rem(14), sm: rem(14), md: rem(16), lg: rem(18), xl: rem(24) },
    lineHeights: { xs: "1.4", sm: "1.5", md: "1.55", lg: "1.5", xl: "1.4" },
    headings: {
        fontFamily: "Archivo, system-ui, sans-serif",
        fontWeight: "700",
        sizes: {
            h1: { fontSize: "clamp(1.5rem, 1.1rem + 1.9vw, 2.375rem)", lineHeight: "1.2" },
            h2: { fontSize: "clamp(1.125rem, 1rem + 0.6vw, 1.5rem)", lineHeight: "1.3" },
            h3: { fontSize: rem(18), lineHeight: "1.35" },
            h4: { fontSize: rem(16), lineHeight: "1.4" },
            h5: { fontSize: rem(16), lineHeight: "1.5" },
            h6: { fontSize: rem(14), lineHeight: "1.5" },
        },
    },
    fontWeights: { regular: "400", medium: "600", bold: "700" },
    spacing: { xs: rem(4), sm: rem(8), md: rem(12), lg: rem(20), xl: rem(32) },
    // Right angles. Radio buttons stay round: Mantine draws them as circles when no radius is set.
    defaultRadius: 0,
    radius: { xs: "0", sm: "0", md: "0", lg: "0", xl: rem(32) },
    components: {
        // A link inside a text is underlined, so that its color is not the only cue.
        Anchor: Anchor.extend({ defaultProps: { underline: "always" } }),
        Alert: Alert.extend({ defaultProps: { variant: "light" } }),
    },
});

// Colors that Mantine has no name for. They become CSS variables for components and CSS files.
export const cssVariablesResolver: CSSVariablesResolver = () => ({
    variables: {
        "--pi-space-2xl": rem(48),
        "--pi-chart-capital": chartColors.capital,
        "--pi-chart-interest": chartColors.interest,
        "--pi-chart-insurance": chartColors.insurance,
        "--pi-result": palette.result,
        "--pi-result-grid": palette.grid,
        "--pi-result-text-soft": palette.softTextOnResult,
        "--pi-dimension": palette.dimension,
        "--pi-dimension-on-light": palette.dimensionOnLight,
        "--pi-soft-background": palette.softBackground,
        "--pi-focus": palette.ink,
        "--pi-focus-on-result": palette.white,
        "--pi-link": palette.action,
    },
    light: {},
    dark: {},
});
