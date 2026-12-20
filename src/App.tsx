// The styles of Mantine come first, so that the styles of the components win.
import "@mantine/core/styles.css";
import "./styles.css";

import { Box, ColorSchemeScript, Flex, MantineProvider } from "@mantine/core";

import { Footer } from "./components/Footer/Footer";
import { Header } from "./components/Header/Header";
import LoanCapacity from "./components/LoanCapacity/LoanCapacity";

import classes from "./App.module.css";
import { cssVariablesResolver, theme } from "./theme";

function App() {
    return (
        <>
            <ColorSchemeScript forceColorScheme="light" />
            <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="light" forceColorScheme="light">
                <a href="#content" className={classes.skipLink}>
                    Aller au contenu principal
                </a>
                <Flex direction="column" mih="100vh">
                    <Header />
                    <Box component="main" id="content" tabIndex={-1} flex={1} className={classes.main}>
                        <LoanCapacity />
                    </Box>
                    <Footer />
                </Flex>
            </MantineProvider>
        </>
    );
}

export default App;
