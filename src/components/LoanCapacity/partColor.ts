import type { CSSProperties } from "react";

import type { DebtPartKey } from "../../lib/resultSummary";

// The color of a part of the debt gauge. The gauge and the swatches of the list read it, so that it has one definition: `--pi-part-*` in the theme.
export const partColor = (key: DebtPartKey): CSSProperties => ({ "--part-color": `var(--pi-part-${key})` }) as CSSProperties;
