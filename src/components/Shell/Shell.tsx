// The styles of Mantine come first, so that the styles of the components win.
import "@mantine/core/styles.css";
import "../../styles.css";

import { Box, ColorSchemeScript, Flex, MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";

import type { Objective } from "../../lib/objective";
import { cssVariablesResolver, theme } from "../../theme";
import { Footer } from "../Footer/Footer";
import { Header } from "../Header/Header";

import classes from "./Shell.module.css";

type ShellProps = {
    /** Address of the simulator, for the other pages. Without it, the links stay in the page and keep the inputs. */
    simulatorUrl?: string;
    /** The objective of the simulator. Without it, no objective of the header is the current page. */
    objective?: Objective;
    /** Without it, the objectives of the header are links to the simulator. */
    onObjectiveSelect?: (objective: Objective) => void;
    children: ReactNode;
};

// What every page of the site shares: the theme, the skip link, the header and the footer.
export function Shell({ simulatorUrl, objective, onObjectiveSelect, children }: ShellProps) {
    const homeHref = simulatorUrl ?? "#top";
    const assumptionsHref = `${simulatorUrl ?? ""}#hypotheses`;

    return (
        <>
            <ColorSchemeScript forceColorScheme="light" />
            <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="light" forceColorScheme="light">
                <a href="#content" className={classes.skipLink}>
                    Aller au contenu principal
                </a>
                <Flex direction="column" mih="100vh">
                    <Header
                        homeHref={homeHref}
                        assumptionsHref={assumptionsHref}
                        simulatorHref={simulatorUrl ?? import.meta.env.BASE_URL}
                        objective={objective}
                        onObjectiveSelect={onObjectiveSelect}
                    />
                    <Box component="main" id="content" tabIndex={-1} flex={1} className={classes.main}>
                        {children}
                    </Box>
                    <Footer homeHref={homeHref} assumptionsHref={assumptionsHref} />
                </Flex>
            </MantineProvider>
        </>
    );
}
