import { useCallback, useEffect, useState } from "react";

import { hasScreenParameter, objectiveSearch, parseObjective, parseScreen, type Objective, type Screen } from "./lib/objective";

const readAddress = () => ({ objective: parseObjective(window.location.search), screen: parseScreen(window.location.search) });

// The objective of the page and its screen follow the address.
// A change adds an entry to the history, so that the Back button returns to the previous one. The switch of the simulation adds none.
export function useObjective() {
    // `isFromHistory`: the Back or the Forward button of the browser made the last change.
    const [address, setAddress] = useState({ ...readAddress(), isFromHistory: false });
    const { objective, screen } = address;

    useEffect(() => {
        const handlePopState = () =>
            setAddress((current) => {
                const next = readAddress();
                // Only the fragment changed.
                if (next.objective === current.objective && next.screen === current.screen) return current;
                return { ...next, isFromHistory: true };
            });
        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, []);

    // An address that asks for a screen that the page does not show is replaced, without a new entry in the history.
    useEffect(() => {
        const { pathname, search, hash } = window.location;
        if (address.screen !== "loan" || !hasScreenParameter(search)) return;
        window.history.replaceState(null, "", `${pathname}${objectiveSearch(address.objective)}${hash}`);
    }, [address]);

    const select = (nextObjective: Objective, nextScreen: Screen = "loan") => {
        if (nextObjective === objective && nextScreen === screen) return;
        window.history.pushState(null, "", `${window.location.pathname}${objectiveSearch(nextObjective, nextScreen)}`);
        setAddress({ objective: nextObjective, screen: nextScreen, isFromHistory: false });
    };

    // For the switch of the simulation: the same screen of the loan in detail, so its entry of the history is replaced.
    const replaceScreen = (nextScreen: Screen) => {
        const { pathname, hash } = window.location;
        window.history.replaceState(null, "", `${pathname}${objectiveSearch(objective, nextScreen)}${hash}`);
        setAddress({ objective, screen: nextScreen, isFromHistory: false });
    };

    // For a screen that cannot show: the screen of the objective takes its place.
    const leaveScreen = useCallback(() => setAddress((current) => ({ ...current, screen: "loan" })), []);

    return { objective, screen, isFromHistory: address.isFromHistory, select, replaceScreen, leaveScreen };
}
