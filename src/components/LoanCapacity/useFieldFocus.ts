import { useRef } from "react";

import type { ErrorFieldName } from "../../lib/errorFields";
import { fieldId, fieldSection } from "./loanFormFields";

// The field to show again when the sections that move it are over.
type Pending = { name: ErrorFieldName; sections: string[]; takesFocus: boolean };

const scrollToField = (element: HTMLElement) => element.scrollIntoView({ block: "center" });

// Puts the focus on a field of the form, and shows it. A field in a closed section waits until the section has finished opening:
// before, the content is hidden and cannot take the focus.
export function useFieldFocus(openSections: string[], onOpenSectionsChange: (sections: string[]) => void) {
    const pending = useRef<Pending | null>(null);

    const reveal = (name: ErrorFieldName) => {
        const element = document.getElementById(fieldId(name));
        if (element === null) return;
        // The browser moves the focus and scrolls to the field. The scroll is made once, with the field in the middle of the screen.
        element.focus({ preventScroll: true });
        scrollToField(element);
    };

    const focusField = (name: ErrorFieldName) => {
        const section = fieldSection(name);
        if (section === undefined || openSections.includes(section)) {
            reveal(name);
            return;
        }
        pending.current = { name, sections: [section], takesFocus: true };
        onOpenSectionsChange([...openSections, section]);
    };

    // For a field that is already visible while other sections close: it takes the focus at once, and it moves up with them.
    const revealWhileClosing = (name: ErrorFieldName, closingSections: string[]) => {
        reveal(name);
        pending.current = closingSections.length > 0 ? { name, sections: closingSections, takesFocus: false } : null;
    };

    // To call when a section has finished opening or closing.
    const handleSectionTransitionEnd = (section: string) => {
        if (pending.current === null || !pending.current.sections.includes(section)) return;
        const { name, sections, takesFocus } = pending.current;
        const remaining = sections.filter((other) => other !== section);
        pending.current = remaining.length > 0 ? { name, sections: remaining, takesFocus } : null;
        if (remaining.length > 0) return;

        if (takesFocus) {
            reveal(name);
            return;
        }
        // The user may have gone to another field in the meantime.
        const element = document.getElementById(fieldId(name));
        if (element !== null && element === document.activeElement) scrollToField(element);
    };

    return { focusField, revealWhileClosing, handleSectionTransitionEnd };
}
