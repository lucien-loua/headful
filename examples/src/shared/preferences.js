// Choices people make once and expect everywhere, kept by UI SDK: the colour scheme (saving it, other tabs, following
// the system, which scheme is on screen) and the density of tables. public/theme.js already put saved choices on
// <html> before the first paint, from preferencesScript: keep these options in step with it.
import { createColorScheme, createLocalStorage, createPreference } from "@ui-sdk/core"
import "@ui-sdk/web/preferences"

export const colorScheme = createColorScheme({ storage: createLocalStorage("examples:color-scheme"), global: true })
export const density = createPreference({
  values: ["comfortable", "compact"], defaultValue: "comfortable", attribute: "data-density",
  storage: createLocalStorage("examples:density"), global: true,
})

const root = document.documentElement
const preferences = document.createElement("ui-preferences")
preferences.preferences = [colorScheme, density]
document.body.append(preferences)

// Every control marked data-theme-control (a menu's radio group, a segmented control) shows the choice and sets it
const controls = () => document.querySelectorAll("[data-theme-control]")
function show({ value, resolved }) {
  if (resolved === "light" || resolved === "dark") root.classList.toggle("dark", resolved === "dark") // for shadcn themes
  for (const control of controls()) if (control.value !== value) control.value = value
}
for (const control of controls()) {
  control.setAttribute("default-value", root.dataset.colorScheme)
  control.addEventListener("valuechange", (event) => {
    root.classList.add("theme-switching") // one switch for the whole page, no element fading on its own
    colorScheme.set(event.detail.value, { reason: "press", event })
    getComputedStyle(root).color
    root.classList.remove("theme-switching")
  })
}
colorScheme.subscribe(show) // subscribing also reads the saved choice back
show(colorScheme.get())
