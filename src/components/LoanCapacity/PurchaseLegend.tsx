import classes from "./PurchasePanel.module.css";

const SHADES = [0, 1, 2, 3, 4];

// The meaning of the shades and of the hatching. The swatches are pictures: the texts say everything.
export default function PurchaseLegend() {
    return (
        <div className={classes.legend}>
            <span className={classes.legendItem}>
                <span className={classes.swatches} aria-hidden="true">
                    {SHADES.map((shade) => (
                        <span key={shade} className={classes.swatch} style={{ backgroundColor: `var(--mantine-color-interest-${shade})` }} />
                    ))}
                </span>
                Plus la case est foncée, plus vous payez d’intérêts.
            </span>
            <span className={classes.legendItem}>
                <span className={classes.hatchSwatch} aria-hidden="true" />
                Plus de 35&nbsp;% d’endettement
            </span>
        </div>
    );
}
