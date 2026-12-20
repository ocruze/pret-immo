import { Anchor, Box } from "@mantine/core";

import { Logo } from "../Logo/Logo";

import classes from "./Header.module.css";

export function Header({ homeHref, assumptionsHref }: { homeHref: string; assumptionsHref: string }) {
    return (
        // The target of `#top`: the next Tab starts from here.
        <header id="top" className={classes.header}>
            <div className={classes.inner}>
                <a href={homeHref} className={classes.logo}>
                    <Logo variant="light" />
                    Prêt immo
                </a>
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
