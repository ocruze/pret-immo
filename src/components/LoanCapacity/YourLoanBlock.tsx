import { Text } from "@mantine/core";

import type { buildYourLoan } from "../../lib/loanDetail";
import ResultBlock from "./ResultBlock";
import SummaryList from "./SummaryList";

// “Votre prêt”, the last block of the result of the three forms.
export default function YourLoanBlock({ yourLoan }: { yourLoan: ReturnType<typeof buildYourLoan> }) {
    return (
        <ResultBlock title="Votre prêt">
            <SummaryList rows={yourLoan.rows} />
            {yourLoan.warning !== null && (
                <Text size="sm" c="dimmed">
                    {yourLoan.warning}
                </Text>
            )}
        </ResultBlock>
    );
}
