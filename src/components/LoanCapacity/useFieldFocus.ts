import { useRef } from "react";

import type { ErrorFieldName } from "../../lib/errorFields";
import { fieldId, fieldSection } from "./loanFormFields";

// The field that takes the focus when its section has finished opening.
type Pending = { name: ErrorFieldName; section: string };

const scrollToField = (element: HTMLElement) => element.scrollIntoView({ block: "center" });

export const isOnScreen = (element: HTMLElement): boolean => {
    const { top, bottom } = element.getBoundingClientRect();
    return top >= 0 && bottom <= window.innerHeight;
};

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
        pending.current = { name, section };
        onOpenSectionsChange([...openSections, section]);
    };

    // For a field that is already visible while other sections close: it takes the focus at once. The page gets shorter under it,
    // so it comes back on the screen whenever the form changes its height, until it loses the focus.
    // The end of each closing is no signal: a closing that starts during an opening may never tell its end.
    const revealWhileClosing = (name: ErrorFieldName) => {
        reveal(name);
        const element = document.getElementById(fieldId(name));
        const form = element?.closest("form");
        if (!element || !form) return;
        const observer = new ResizeObserver(() => {
            if (!isOnScreen(element)) scrollToField(element);
        });
        observer.observe(form);
        element.addEventListener("blur", () => observer.disconnect(), { once: true });
    };

    // To call when a section has finished opening or closing.
    const handleSectionTransitionEnd = (section: string) => {
        if (pending.current === null || pending.current.section !== section) return;
        const { name } = pending.current;
        pending.current = null;
        reveal(name);
    };

    return { focusField, revealWhileClosing, handleSectionTransitionEnd };
}
