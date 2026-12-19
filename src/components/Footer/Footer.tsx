import { Anchor, Container, Flex, Group, Text } from "@mantine/core";

import { links } from "../../links";
import classes from "./Footer.module.css";

export function Footer() {
    const items = links.map((link) => (
        <Anchor<"a"> c="dimmed" key={link.label} href={link.link} size="sm">
            {link.label}
        </Anchor>
    ));

    const legalLink = (
        <Anchor<"a"> c="dimmed" key="legal" href={`${import.meta.env.BASE_URL}mentions-legales.html`} size="sm">
            Mentions légales
        </Anchor>
    );

    return (
        <div className={classes.footer}>
            <Container className={classes.inner}>
                <Flex
                    direction={{
                        base: "column",
                        sm: "row",
                    }}
                    justify={"space-between"}
                    align="center"
                    gap={{ base: "1rem", sm: "6rem" }}
                    w={"100%"}
                >
                    <span>Prêt immo</span>
                    <Text
                        size="sm"
                        c="dimmed"
                        w={{
                            base: "100%",
                            sm: "400px",
                        }}
                        ta={"center"}
                    >
                        Petit site vibe-codé pour calculer la capacité d'emprunt immobilier. À but éducatif uniquement, ne pas utiliser pour des demandes
                        réelles.
                    </Text>
                    <Group className={classes.links}>
                        {items}
                        {legalLink}
                    </Group>
                </Flex>
            </Container>
        </div>
    );
}
