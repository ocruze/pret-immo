import classes from "./Logo.module.css";

type LogoProps = {
    // "light" for a white background, "onResult" for the green background of the result and the footer.
    variant: "light" | "onResult";
    size?: number;
};

// A house and a dimension line below it. The colors come from the theme variables.
export function Logo({ variant, size = 32 }: LogoProps) {
    return (
        <svg className={variant === "light" ? classes.light : classes.onResult} viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
            <path className={classes.house} d="M3 13.5L16 3l13 10.5V24H3z" />
            <path className={classes.door} d="M13 15h6v9h-6z" />
            <path className={classes.dimension} strokeWidth="2" d="M3 26.5v4M29 26.5v4M3 28.5h26" />
        </svg>
    );
}
