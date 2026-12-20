import classes from "./Accordion.module.css";

type AccordionTitleProps = {
    title: string;
    // Shown at the right of the title, and read as part of the name of the button.
    value?: string;
    hasError?: boolean;
};

export default function AccordionTitle({ title, value, hasError = false }: AccordionTitleProps) {
    return (
        <span className={classes.title}>
            <span>{title}</span>
            {value !== undefined && (
                <span className={classes.value} data-error={hasError || undefined}>
                    {value}
                </span>
            )}
        </span>
    );
}
