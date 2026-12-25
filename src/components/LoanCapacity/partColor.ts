import type { CSSProperties } from "react";

import type { ChartPartKey, DebtPartKey } from "../../lib/resultSummary";

// The color of a part of the debt gauge or of a bar of the costs. The parts and the swatches of the lists read it, so that it has one
// definition: `--pi-part-*` in the theme.
export const partColor = (key: DebtPartKey | ChartPartKey): CSSProperties => ({ "--part-color": `var(--pi-part-${key})` }) as CSSProperties;
