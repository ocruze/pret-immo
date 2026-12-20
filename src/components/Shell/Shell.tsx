// The styles of Mantine come first, so that the styles of the components win.
import "@mantine/core/styles.css";
import "../../styles.css";

import { Box, ColorSchemeScript, Flex, MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";

import { cssVariablesResolver, theme } from "../../theme";
import { Footer } from "../Footer/Footer";
import { Header } from "../Header/Header";

import classes from "./Shell.module.css";

type ShellProps = {
    /** Address of the simulator, for the other pages. Without it, the links stay in the page and keep the inputs. */
    simulatorUrl?: string;
    children: ReactNode;
};

// What every page of the site shares: the theme, the skip link, the header and the footer.
export function Shell({ simulatorUrl, children }: ShellProps) {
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
                    <Header homeHref={homeHref} assumptionsHref={assumptionsHref} />
                    <Box component="main" id="content" tabIndex={-1} flex={1} className={classes.main}>
                        {children}
                    </Box>
                    <Footer homeHref={homeHref} assumptionsHref={assumptionsHref} />
                </Flex>
            </MantineProvider>
        </>
    );
}
