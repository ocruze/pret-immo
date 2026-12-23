import type { MouseEvent } from "react";

// A link that the page follows by itself keeps the usual meaning of a click with a modifier key, like a new tab.
export const isPlainClick = (event: MouseEvent<HTMLAnchorElement>): boolean =>
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
