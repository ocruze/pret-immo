import { useLayoutEffect, useRef, type RefObject, type SyntheticEvent } from "react";

// An entry of the zone changes the costs over it. The page scrolls by the same height, so that the zone keeps its place on the screen.
// The anchoring of the browsers is not enough: Chromium and WebKit move the field by the height of the change.
export function useStillZone(zone: RefObject<HTMLElement | null>) {
    // The place of the zone on the screen before the change. Null: nothing changed in the zone.
    const topBefore = useRef<number | null>(null);
    const hasScrolled = useRef(false);

    // How far the zone is from this place.
    const shiftFrom = (top: number) => (zone.current === null ? 0 : zone.current.getBoundingClientRect().top - top);

    // For the capture phase of the zone: before the change is on the page.
    const holdPlace = (event: SyntheticEvent) => {
        if (zone.current === null) return;
        const { type } = event;
        const { top } = zone.current.getBoundingClientRect();
        topBefore.current = top;
        hasScrolled.current = false;
        requestAnimationFrame(() => {
            // After an entry, WebKit scrolls to where the cursor was before the change: the zone goes back to its place before it is painted.
            // A click can move the focus, and its scroll is then right.
            if (hasScrolled.current && type === "input") window.scrollBy(0, shiftFrom(top));
            // Without a change on the page, the place is not kept for a later one.
            topBefore.current = null;
            hasScrolled.current = false;
        });
    };

    useLayoutEffect(() => {
        if (topBefore.current === null) return;
        const shift = shiftFrom(topBefore.current);
        topBefore.current = null;
        if (shift === 0) return;
        window.scrollBy(0, shift);
        hasScrolled.current = true;
    });

    return holdPlace;
}
