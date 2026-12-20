import { Anchor, Box } from "@mantine/core";

import { Logo } from "../Logo/Logo";

import classes from "./Header.module.css";

export function Header() {
    return (
        <header className={classes.header}>
            <div className={classes.inner}>
                <a href="#top" className={classes.logo}>
                    <Logo variant="light" />
                    Prêt immo
                </a>
                <Anchor href="#hypotheses" fw={600} className={classes.link}>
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
