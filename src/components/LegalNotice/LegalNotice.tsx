import { Title } from "@mantine/core";

import classes from "./LegalNotice.module.css";

export function LegalNotice() {
    return (
        <div className={classes.text}>
            <Title order={1}>Mentions légales</Title>

            <Title order={2}>Éditeur</Title>
            <p>
                Ce site est édité à titre non professionnel par un particulier, sous le pseudonyme ocruze (article 1-1 de la loi n° 2004-575 du 21 juin 2004).
            </p>

            <Title order={2}>Hébergeur</Title>
            <p>GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p>

            <Title order={2}>Nature du site</Title>
            <p>
                Ce simulateur est éducatif. Ses résultats sont des estimations. Ils ne sont ni une offre de crédit, ni un conseil. L’éditeur n’est ni prêteur,
                ni intermédiaire de crédit.
            </p>

            <Title order={2}>Données</Title>
            <p>
                Vos saisies restent dans votre navigateur, jusqu’à la fermeture de l’onglet. Votre navigateur peut les retrouver si vous rouvrez cet onglet. Le
                site n’utilise pas de cookies. L’hébergeur peut enregistrer des données techniques, comme votre adresse IP.
            </p>
        </div>
    );
}
