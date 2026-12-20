import { resolve } from "node:path"
import { defineConfig } from "vite"

// One folder per sample under src/, each with its index.html: the address is the folder (/invoices/).
// A relative base lets the build run from any folder.
const page = (name) => resolve(import.meta.dirname, "src", name, "index.html")

export default defineConfig({
  root: "src",
  publicDir: "../public",
  base: "./",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        index: resolve(import.meta.dirname, "src/index.html"),
        invoices: page("invoices"),
        settings: page("settings"),
        stories: page("stories"),
        event: page("event"),
        reminders: page("reminders"),
        wallet: page("wallet"),
        music: page("music"),
      },
    },
  },
})
