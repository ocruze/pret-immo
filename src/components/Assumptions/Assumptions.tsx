import { Accordion, Box } from "@mantine/core";
import { useEffect, useRef, useState } from "react";

import { formatCardRate } from "../../lib/number";
import { describeRatesMonth, PURCHASE_DURATIONS, PURCHASE_RATES } from "../../lib/purchaseRates";
import AccordionTitle from "../Accordion/AccordionTitle";
import { isPlainClick } from "../isPlainClick";

import classes from "./Assumptions.module.css";

const ASSUMPTIONS_HASH = "#hypotheses";
const OPEN_VALUE = "assumptions";

// The rates that the card of the purchase starts from: “3,44 % sur 15 ans, 3,69 % sur 20 ans et 3,72 % sur 25 ans”.
const averageRates = new Intl.ListFormat("fr-FR", { type: "conjunction" }).format(
    PURCHASE_DURATIONS.map((years) => `${formatCardRate(PURCHASE_RATES.rates[years])} sur ${years} ans`)
);

// The seventeen points of the calculation, one term and one definition each. Together they hold every hypothesis of the simulator.
const POINTS = [
    {
        term: "Revenu mensuel",
        definition: "Le revenu net avant impôt, sans les revenus exceptionnels. La banque ne retient qu’une partie des loyers.",
    },
    {
        term: "Crédits en cours",
        definition:
            "Toutes les mensualités, assurance comprise : auto, consommation, immobilier. Un prêt relais ne compte pas s’il finance au plus 80 % de la valeur nette du bien vendu.",
    },
    {
        term: "Taux d’intérêt",
        definition: "Le taux nominal annuel, sans l’assurance ni les frais. Il figure sur la proposition de la banque.",
    },
    {
        term: "Garantie",
        definition:
            "Elle protège la banque si vous ne remboursez plus. Une caution passe par un organisme : son coût et ses modalités dépendent du dossier. Une hypothèque porte sur le bien, avec des frais d’inscription. La banque peut utiliser l’hypothèque légale spéciale du prêteur de deniers. Elle remplace le privilège de prêteur de deniers (PPD) depuis le 1er janvier 2022.",
    },
    {
        term: "Budget mensuel",
        definition:
            "35 % du revenu net avant impôt, moins les mensualités des crédits en cours, assurance comprise. C’est la règle du Haut Conseil de stabilité financière (HCSF). Le budget est un plafond : il couvre la mensualité de crédit et l’assurance.",
    },
    {
        term: "Taux d’endettement",
        definition:
            "Le total des crédits par mois divisé par le revenu. Ce total est la mensualité de crédit, l’assurance du mois le plus élevé et les crédits en cours. La limite d’endettement est de 35\u00A0% du revenu. L’objectif « Un montant précis » calcule ce taux pour le capital saisi. Au-dessus de la limite, il donne la capacité d’emprunt et le revenu nécessaire pour revenir à 35\u00A0%. Le simulateur n’applique pas la dérogation du HCSF : il la signale seulement. Une banque peut accepter un dossier au-dessus de la limite pour une part réduite de ses prêts.",
    },
    {
        term: "Mensualité",
        definition: "Sans remboursement anticipé, la mensualité de crédit est constante. Le taux mensuel est le taux nominal annuel divisé par 12.",
    },
    {
        term: "Mois le plus élevé",
        definition:
            "Le simulateur retient le mois le plus cher, le HCSF l’année la plus chère. Si l’assurance porte sur le capital restant dû, le résultat est un peu plus prudent.",
    },
    {
        term: "TAEG",
        definition:
            "Il exprime le coût complet du prêt : intérêts, assurance et frais. Il est estimé à partir des paiements mensuels (taux de rendement interne). Les frais de dossier, de courtage et de garantie comptent comme payés au départ. Toute l’assurance saisie est comptée, même la part que la banque n’exige pas.",
    },
    {
        term: "Ce que le TAEG ne compte pas",
        definition: "Les frais de notaire de l’achat, de compte bancaire et d’évaluation du bien.",
    },
    {
        term: "Coût de l’achat",
        definition:
            "Le prix du bien plus les frais d’achat. Le capital emprunté est le coût de l’achat, plus la garantie payée avec le prêt, moins l’apport utilisé. Si l’apport utilisé atteint le coût de l’achat, il n’y a pas d’emprunt. La comparaison d’un prêt de « Ma capacité maximale » ou d’« Un montant précis » fait le calcul inverse. Le prix du bien est le capital emprunté, moins la garantie payée avec le prêt, plus l’apport disponible, moins les frais d’achat.",
    },
    {
        term: "Épargne conservée",
        definition:
            "L’apport disponible, moins l’apport utilisé, les frais de dossier et de courtage et la garantie payée comptant. Sans emprunt, ces frais ne sont pas déduits. Si le résultat est négatif, l’écran donne la somme qui manque.",
    },
    {
        term: "Carte de l’achat",
        definition:
            "Chaque case donne la mensualité de crédit, sans l’assurance, et les intérêts sur toute la durée. Plus une case est foncée, plus les intérêts sont élevés : les 5 teintes sont relatives aux intérêts les plus élevés de la carte. Une case hachurée dépasse la limite d’endettement de 35\u00A0%, assurance et crédits en cours compris.",
    },
    {
        term: "Taux moyens",
        definition: `La carte de l’achat part des taux moyens ${describeRatesMonth(PURCHASE_RATES.month)} de l’${PURCHASE_RATES.source} : ${averageRates}. Ces taux ne comptent ni l’assurance, ni la garantie. Remplacez-les par les taux de votre offre. Après plus de 6 mois, l’écran vous demande de les vérifier.`,
    },
    {
        term: "Remboursement anticipé",
        definition:
            "La hausse de la mensualité s’ajoute à la mensualité de crédit à partir du numéro saisi. La hausse dépend de votre contrat. Un versement en une fois réduit le capital restant dû juste après la mensualité du numéro saisi. Avec « Finir plus tôt », la mensualité de crédit ne change pas. Avec « Payer moins chaque mois », la mensualité de crédit baisse dans la même proportion que le capital restant dû. La date de fin prévue juste avant ce versement ne change pas. Votre contrat peut refuser un versement de 10\u00A0% ou moins du capital emprunté, sauf si ce versement solde le prêt. L’assurance s’arrête à la nouvelle fin du prêt. Un taux d’assurance sur le capital restant dû suit le nouveau capital. Sur le graphique, une année en pointillés a la hauteur de 12 mensualités de crédit d’origine, sans l’assurance.",
    },
    {
        term: "Indemnités de remboursement anticipé",
        definition:
            "La banque peut demander des indemnités pour un versement en une fois, seulement si votre contrat les prévoit. Le maximum légal est de six mois d’intérêts sur le capital remboursé, sans dépasser 3\u00A0% du capital restant dû avant le versement. Le simulateur propose ce maximum, que vous pouvez modifier. Le simulateur ne compte pas d’indemnités pour une hausse de la mensualité. La loi supprime les indemnités dans certains cas : vente après un changement de lieu de travail, décès, fin forcée de l’activité professionnelle. Dans ces cas, saisissez 0\u00A0€. L’économie finale est égale aux intérêts en moins, plus l’assurance en moins, moins les indemnités.",
    },
    {
        term: "Arrondis",
        definition:
            "La capacité et la somme qui reste pour votre projet sont affichées à l’euro inférieur, pour ne jamais dépasser le budget. Le taux d’endettement est arrondi au dixième le plus proche, sans contredire le verdict : au-dessus de la limite il vaut au moins 35,1\u00A0%, sous la limite au plus 35,0\u00A0%. Le revenu nécessaire est affiché à l’euro supérieur. Les totaux sont arrondis à l’euro : un écart de 1 € entre deux totaux est possible. Les montants du tableau d’amortissement sont arrondis au centime : leur somme peut différer de quelques centimes du total affiché. Le montant qui suffit pour solder le prêt est affiché à l’euro supérieur. Les indemnités maximales sont arrondies à l’affichage seulement. Pour comparer une capacité, le prix du bien part du capital arrondi à l’euro inférieur : la mensualité de « Financer un achat » peut différer d’un centime.",
    },
];

// The explanation of the calculation, always shown below the results.
// Every link to `#hypotheses` opens the panel and puts the focus on its button, even if the address already has this fragment.
export function Assumptions() {
    const [opened, setOpened] = useState(() => window.location.hash === ASSUMPTIONS_HASH);
    const button = useRef<HTMLButtonElement>(null);
    // True from the moment a link opens the closed panel, until its opening ends.
    const scrollAfterOpening = useRef(false);
    const openedRef = useRef(opened);
    useEffect(() => {
        openedRef.current = opened;
    }, [opened]);

    const scrollToTitle = () => {
        // The top of the section goes to the top of the screen, so that the text is visible.
        button.current?.scrollIntoView();
    };

    useEffect(() => {
        const reveal = () => {
            if (!openedRef.current) scrollAfterOpening.current = true;
            setOpened(true);
            button.current?.focus({ preventScroll: true });
            scrollToTitle();
        };
        const revealFromAddress = () => {
            if (window.location.hash === ASSUMPTIONS_HASH) reveal();
        };
        const revealFromLink = (event: MouseEvent) => {
            const link = event.target instanceof Element ? event.target.closest("a") : null;
            if (link === null || link.getAttribute("href") !== ASSUMPTIONS_HASH) return;
            if (event.defaultPrevented || !isPlainClick(event)) return;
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

    // The page is short until the panel is full, and a short page cannot scroll far enough: scroll again at the end of the opening.
    const handleTransitionEnd = () => {
        if (!scrollAfterOpening.current) return;
        scrollAfterOpening.current = false;
        scrollToTitle();
    };

    return (
        <Box id="hypotheses">
            <Accordion
                order={2}
                value={opened ? OPEN_VALUE : null}
                onChange={(value) => {
                    scrollAfterOpening.current = false;
                    setOpened(value === OPEN_VALUE);
                }}
            >
                <Accordion.Item value={OPEN_VALUE}>
                    <Accordion.Control ref={button}>
                        <AccordionTitle title="Comment c’est calculé" />
                    </Accordion.Control>
                    <Accordion.Panel onTransitionEnd={handleTransitionEnd}>
                        <dl className={classes.list}>
                            {POINTS.map(({ term, definition }) => (
                                <div key={term} className={classes.point}>
                                    <dt className={classes.term}>{term}</dt>
                                    <dd className={classes.definition}>{definition}</dd>
                                </div>
                            ))}
                        </dl>
                    </Accordion.Panel>
                </Accordion.Item>
            </Accordion>
        </Box>
    );
}
