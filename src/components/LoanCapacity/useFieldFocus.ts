import { useRef } from "react";

import type { ErrorFieldName } from "../../lib/errorFields";
import { FIELD_IDS, FIELD_SECTIONS } from "./loanFormFields";

// Puts the focus on a field of the form, and shows it. A field in a closed section waits until the section has finished opening:
// before, the content is hidden and cannot take the focus.
export function useFieldFocus(openSections: string[], onOpenSectionsChange: (sections: string[]) => void) {
    const pending = useRef<{ id: string; section: string } | null>(null);

    const reveal = (id: string) => {
        const element = document.getElementById(id);
        if (element === null) return;
        // The browser moves the focus and scrolls to the field. The scroll is made once, with the field in the middle of the screen.
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: "center" });
    };

    const focusField = (name: ErrorFieldName) => {
        const id = FIELD_IDS[name];
        const section = FIELD_SECTIONS[name];
        if (section === undefined || openSections.includes(section)) {
            reveal(id);
            return;
        }
        pending.current = { id, section };
        onOpenSectionsChange([...openSections, section]);
    };

    // To call when a section has finished opening.
    const handleSectionOpened = (section: string) => {
        if (pending.current?.section !== section) return;
        const { id } = pending.current;
        pending.current = null;
        reveal(id);
    };

    return { focusField, handleSectionOpened };
}
