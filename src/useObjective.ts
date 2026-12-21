import { useEffect, useState } from "react";

import { objectiveSearch, parseObjective, type Objective } from "./lib/objective";

// The objective of the page follows the address. A change adds an entry to the history, so that the Back button returns to the previous objective.
export function useObjective(): [Objective, (objective: Objective) => void] {
    const [objective, setObjective] = useState(() => parseObjective(window.location.search));

    useEffect(() => {
        const handlePopState = () => setObjective(parseObjective(window.location.search));
        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, []);

    const select = (next: Objective) => {
        if (next === objective) return;
        window.history.pushState(null, "", `${window.location.pathname}${objectiveSearch(next)}`);
        setObjective(next);
    };

    return [objective, select];
}
