import { expect, test } from "@playwright/test";

for (const path of ["./", "mentions-legales.html"]) {
    test(`${path} loads Archivo from the site and requests no other origin`, async ({ page }) => {
        const origins = new Set<string>();
        page.on("request", (request) => {
            if (request.url().startsWith("http")) origins.add(new URL(request.url()).origin);
        });
        const fontResponse = page.waitForResponse((response) => response.url().endsWith("/pret-immo/fonts/archivo.woff2"));

        await page.goto(path);

        expect((await fontResponse).status()).toBe(200);
        await expect
            .poll(() => page.evaluate(() => [...document.fonts].some((face) => face.family.replaceAll('"', "") === "Archivo" && face.status === "loaded")))
            .toBe(true);
        await expect(page.locator("body")).toHaveCSS("font-family", /^Archivo,/);
        expect([...origins]).toEqual([new URL(page.url()).origin]);
    });
}
