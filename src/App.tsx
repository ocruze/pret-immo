import { Box, ColorSchemeScript, MantineProvider } from "@mantine/core";

import { Footer } from "./components/Footer/Footer";
import { Header } from "./components/Header/Header";
import LoanCapacity from "./components/LoanCapacity/LoanCapacity";

import { cssVariablesResolver, theme } from "./theme";

import "@mantine/core/styles.css";
import "./styles.css";

function App() {
    return (
        <>
            <ColorSchemeScript forceColorScheme="light" />
            <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="light" forceColorScheme="light">
                <Header />
                <Box mih="calc(100vh - 200px)">
                    <LoanCapacity />
                </Box>
                <Footer />
            </MantineProvider>
        </>
    );
}

export default App;
