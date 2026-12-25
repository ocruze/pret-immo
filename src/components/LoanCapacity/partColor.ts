import type { CSSProperties } from "react";

import type { DebtPartKey } from "../../lib/resultSummary";
import type { YearlyChartKey } from "../../lib/yearlyChart";

// The color of a part of the debt gauge or of a chart. The parts and the swatches of the lists read it, so that it has one
// definition: `--pi-part-*` in the theme.
export const partColor = (key: DebtPartKey | YearlyChartKey): CSSProperties => ({ "--part-color": `var(--pi-part-${key})` }) as CSSProperties;
