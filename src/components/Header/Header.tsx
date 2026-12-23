import { Anchor, Box } from "@mantine/core";
import type { MouseEvent } from "react";

import { objectiveSearch, type Objective, type Screen } from "../../lib/objective";
import { isPlainClick } from "../isPlainClick";
import { Logo } from "../Logo/Logo";

import classes from "./Header.module.css";

// The long name is for the header, the short one for the tabs of a narrow screen.
const OBJECTIVES: { value: Objective; longName: string; shortName: string }[] = [
    { value: "capacity", longName: "Ma capacité maximale", shortName: "Capacité" },
    { value: "amount", longName: "Un montant précis", shortName: "Montant" },
    { value: "purchase", longName: "Financer un achat", shortName: "Achat" },
];

type HeaderProps = {
    homeHref: string;
    assumptionsHref: string;
    // The address of the simulator, without a query. The links of the objectives add the query to it.
    simulatorHref: string;
    // The objective of the page. Without it (legal notice), no link is the current page.
    objective?: Objective;
    // Beyond the screen of its loan, the objective stays marked, but its link is not the current page: it leads back to the loan.
    screen?: Screen;
    // Called by a click on an objective. Without it, the links open the simulator.
    onObjectiveSelect?: (objective: Objective) => void;
};

export function Header({ homeHref, assumptionsHref, simulatorHref, objective, screen = "loan", onObjectiveSelect }: HeaderProps) {
    const handleClick = (event: MouseEvent<HTMLAnchorElement>, value: Objective) => {
        if (onObjectiveSelect === undefined || !isPlainClick(event)) return;
        event.preventDefault();
        onObjectiveSelect(value);
    };

    return (
        // The target of `#top`: the next Tab starts from here.
        <header id="top" className={classes.header}>
            <div className={classes.inner}>
                <a href={homeHref} className={classes.logo}>
                    <Logo variant="light" />
                    Prêt immo
                </a>
                <nav aria-label="Que voulez-vous calculer ?" className={classes.objectives}>
                    {OBJECTIVES.map(({ value, longName, shortName }) => (
                        <a
                            key={value}
                            href={`${simulatorHref}${objectiveSearch(value)}`}
                            className={classes.objective}
                            aria-current={value === objective ? (screen === "loan" ? "page" : "true") : undefined}
                            onClick={(event) => handleClick(event, value)}
                        >
                            <Box component="span" visibleFrom="sm">
                                {longName}
                            </Box>
                            <Box component="span" hiddenFrom="sm">
                                {shortName}
                            </Box>
                        </a>
                    ))}
                </nav>
                <Anchor href={assumptionsHref} fw={600} className={classes.link}>
                    <Box component="span" visibleFrom="sm">
                        Comment c’est calculé
                    </Box>
                    <Box component="span" hiddenFrom="sm">
                        Le calcul
                    </Box>
                </Anchor>
            </div>
        </header>
    );
}
