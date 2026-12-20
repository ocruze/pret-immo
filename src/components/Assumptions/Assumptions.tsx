import { Accordion, Box, Text } from "@mantine/core";
import { useEffect, useRef, useState } from "react";

const ASSUMPTIONS_HASH = "#hypotheses";
const OPEN_VALUE = "assumptions";

// The calculation hypotheses, always shown below the results.
// Every link to `#hypotheses` opens the panel and puts the focus on its button, even if the address already has this fragment.
export function Assumptions() {
    const [opened, setOpened] = useState(() => window.location.hash === ASSUMPTIONS_HASH);
    const button = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const reveal = () => {
            setOpened(true);
            button.current?.focus({ preventScroll: true });
            // The top of the panel goes to the top of the screen, so that the text is visible.
            button.current?.scrollIntoView();
        };
        const revealFromAddress = () => {
            if (window.location.hash === ASSUMPTIONS_HASH) reveal();
        };
        const revealFromLink = (event: MouseEvent) => {
            const link = event.target instanceof Element ? event.target.closest("a") : null;
            if (link === null || link.getAttribute("href") !== ASSUMPTIONS_HASH) return;
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            // The browser would move the focus to the target, which is not the button.
            event.preventDefault();
            if (window.location.hash !== ASSUMPTIONS_HASH) window.history.pushState(null, "", ASSUMPTIONS_HASH);
            reveal();
        };

        revealFromAddress();
        window.addEventListener("hashchange", revealFromAddress);
        document.addEventListener("click", revealFromLink);
        return () => {
            window.removeEventListener("hashchange", revealFromAddress);
            document.removeEventListener("click", revealFromLink);
        };
    }, []);

    return (
        <Box id="hypotheses" w={{ base: "100%", sm: "90%" }} px={{ base: "md", sm: 0 }}>
            <Accordion variant="contained" order={2} value={opened ? OPEN_VALUE : null} onChange={(value) => setOpened(value === OPEN_VALUE)}>
                <Accordion.Item value={OPEN_VALUE}>
                    <Accordion.Control ref={button}>
                        <Text fw={600} style={{ overflowWrap: "anywhere" }}>
                            Hypothèses (pédagogiques)
                        </Text>
                    </Accordion.Control>
                    <Accordion.Panel>
                        <Text size="sm" c="dimmed">
                            Budget mensuel : 35 % du revenu net avant impôt, moins les mensualités des crédits en cours (règle du Haut Conseil de stabilité
                            financière, HCSF, assurance comprise). Mensualités constantes, taux nominal annuel converti en taux mensuel par division par 12,
                            budget mensuel traité comme un plafond (mensualité crédit + assurance). L’application retient le mois le plus élevé, le HCSF l’année
                            la plus élevée. Le résultat est un peu plus prudent si l’assurance porte sur le capital restant dû. TAEG estimé via un calcul d’IRR
                            sur des flux mensuels, avec les frais de dossier et de garantie modélisés comme payés au départ. Les frais de notaire de l’achat ne
                            sont pas dans le TAEG. Le TAEG compte toute l’assurance saisie, même la part que la banque n’exige pas. Il ne compte pas les frais
                            de courtier, de compte bancaire et d’évaluation du bien. La capacité d’emprunt et le montant net disponible sont affichés à l’euro
                            inférieur, pour ne jamais dépasser le budget mensuel. Les totaux sont arrondis à l’euro : un écart de 1 € entre deux totaux est
                            possible.
                        </Text>
                    </Accordion.Panel>
                </Accordion.Item>
            </Accordion>
        </Box>
    );
}
