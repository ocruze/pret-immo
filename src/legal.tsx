import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// `Shell` comes first: it loads the styles of Mantine, and the styles of the components must win.
import { Shell } from "./components/Shell/Shell";

import { LegalNotice } from "./components/LegalNotice/LegalNotice";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <Shell simulatorUrl={import.meta.env.BASE_URL}>
            <LegalNotice />
        </Shell>
    </StrictMode>
);
