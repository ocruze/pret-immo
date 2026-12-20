import { Anchor, VisuallyHidden, type AnchorProps } from "@mantine/core";
import { IconExternalLink } from "@tabler/icons-react";
import type { ReactNode } from "react";

import classes from "./ExternalLink.module.css";

type ExternalLinkProps = AnchorProps & { href: string; children: ReactNode };

// This character has no width. It keeps the icon on the line of the last word.
const WORD_JOINER = "\u2060";

// A link to another site. It opens a new tab, and says so: with an icon on screen, with a text for screen readers.
export default function ExternalLink({ children, ...props }: ExternalLinkProps) {
    return (
        <Anchor target="_blank" rel="noreferrer" fw={600} className={classes.link} {...props}>
            <span>
                {children}
                <VisuallyHidden component="span"> (nouvel onglet)</VisuallyHidden>
                <span className={classes.newTab} aria-hidden="true">
                    {WORD_JOINER}
                    <IconExternalLink size={18} />
                </span>
            </span>
        </Anchor>
    );
}
