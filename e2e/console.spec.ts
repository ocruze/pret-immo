import { expect, test } from "@playwright/test";

for (const [name, path] of [
    ["the simulator", "./"],
    ["the legal notice", "mentions-legales.html"],
] as const) {
    test(`${name} loads without console errors`, async ({ page }) => {
        const errors: string[] = [];
        page.on("console", (message) => {
            if (message.type() === "error") errors.push(message.text());
        });
        page.on("pageerror", (error) => errors.push(error.message));

        await page.goto(path, { waitUntil: "networkidle" });
        await expect(page.getByRole("main")).toBeVisible();
        // React warns only in development, so check the client render too.
        await expect(page.locator("script[data-mantine-script]")).toHaveCount(0);
        expect(errors).toEqual([]);
    });
}
