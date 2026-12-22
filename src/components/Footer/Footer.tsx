import { Anchor } from "@mantine/core";
import { IconBrandGit } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { PURCHASE_RATES } from "../../lib/purchaseRates";
import { APR_URL, HCSF_URL, INSURANCE_URL } from "../../sources";
import ExternalLink from "../ExternalLink/ExternalLink";
import { Logo } from "../Logo/Logo";

import classes from "./Footer.module.css";

const SOURCE_CODE_URL = "https://github.com/ocruze/pret-immo";

function FooterLink({ href, external = false, children }: { href: string; external?: boolean; children: ReactNode }) {
    return (
        <li>
            {external ? (
                <ExternalLink href={href} c="white">
                    {children}
                </ExternalLink>
            ) : (
                <Anchor href={href} c="white" fw={600} className={classes.link}>
                    {children}
                </Anchor>
            )}
        </li>
    );
}

export function Footer({ homeHref, assumptionsHref }: { homeHref: string; assumptionsHref: string }) {
    return (
        <footer className={classes.footer} data-surface="result">
            <div className={classes.blocks}>
                <section>
                    <h2 className={classes.title}>Un simulateur pour comprendre</h2>
                    <p className={classes.text}>Le résultat est une estimation, pas une offre de crédit ni un conseil.</p>
                    <p className={classes.text}>Vos saisies restent dans votre navigateur.</p>
                </section>
                <section>
                    <h2 className={classes.title}>Les règles utilisées</h2>
                    <ul className={classes.list}>
                        <FooterLink external href={HCSF_URL}>
                            Limite de 35 % et durée (HCSF)
                        </FooterLink>
                        <FooterLink external href={INSURANCE_URL}>
                            Assurance emprunteur (Service Public)
                        </FooterLink>
                        <FooterLink external href={APR_URL}>
                            TAEG (Service Public)
                        </FooterLink>
                        <FooterLink external href={PURCHASE_RATES.sourceUrl}>
                            Taux moyens ({PURCHASE_RATES.source})
                        </FooterLink>
                    </ul>
                </section>
                <section>
                    <h2 className={classes.title}>Le site</h2>
                    <ul className={classes.list}>
                        <FooterLink href={homeHref}>Simulateur</FooterLink>
                        <FooterLink href={assumptionsHref}>Comment c’est calculé</FooterLink>
                        <FooterLink href={`${import.meta.env.BASE_URL}mentions-legales.html`}>Mentions légales</FooterLink>
                        <FooterLink external href={SOURCE_CODE_URL}>
                            <IconBrandGit size={20} aria-hidden="true" />
                            Code source (licence MIT)
                        </FooterLink>
                    </ul>
                </section>
            </div>
            <div className={classes.bottom}>
                <Logo variant="onResult" size={24} />
                Règles vérifiées en décembre 2026
            </div>
        </footer>
    );
}
