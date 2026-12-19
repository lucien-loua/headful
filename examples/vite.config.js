import { defineConfig } from "vite"

// One page per sample: each HTML file is its own entry. A relative base lets the build run from any folder.
export default defineConfig({
  base: "./",
  build: {
    rolldownOptions: {
      input: { invoices: "invoices.html", settings: "settings.html", stories: "stories.html" },
    },
  },
})
