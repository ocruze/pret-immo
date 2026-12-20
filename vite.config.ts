import { defineConfig } from "vite";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";

export default defineConfig({
    base: "/pret-immo/",
    input: ["index.html", "mentions-legales.html"],
    plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
});
