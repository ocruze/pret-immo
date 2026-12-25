import { parseInputs, type Inputs } from "../../lib/savedInputs";

const STORAGE_KEY = "pret-immo:inputs";

// The browser can refuse the storage: its access, a reading or a writing then throws. The simulator works without it.
export const readStoredInputs = (): Inputs | null => {
    try {
        const text = window.sessionStorage.getItem(STORAGE_KEY);
        return text === null ? null : parseInputs(text);
    } catch {
        return null;
    }
};

export const storeInputs = (text: string): void => {
    try {
        window.sessionStorage.setItem(STORAGE_KEY, text);
    } catch {
        // Nothing to say: the inputs then last as long as the page.
    }
};
