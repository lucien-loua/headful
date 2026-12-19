// Loaded in <head>, before the first paint, so a saved dark theme never flashes white.
(() => {
  const KEY = "examples:color-scheme"
  const root = document.documentElement
  const valid = (value) => (["light", "dark", "system"].includes(value) ? value : "system")
  let saved = null
  try { saved = localStorage.getItem(KEY) } catch {}
  root.dataset.colorScheme = valid(saved)

  // shadcn themes keep their dark values under .dark: set it whenever dark is on screen, the system's included
  const systemDark = matchMedia("(prefers-color-scheme: dark)")
  const syncDarkClass = () => root.classList.toggle("dark", root.dataset.colorScheme === "dark" || (root.dataset.colorScheme === "system" && systemDark.matches))
  syncDarkClass()
  systemDark.addEventListener("change", syncDarkClass)

  // Every control marked data-theme-control (a menu's radio group, a segmented control) shows and sets it.
  const controls = () => document.querySelectorAll("[data-theme-control]")

  function setScheme(next) {
    next = valid(next)
    root.classList.add("theme-switching") // one switch for the whole page, no element fading on its own
    root.dataset.colorScheme = next
    syncDarkClass()
    getComputedStyle(root).color
    root.classList.remove("theme-switching")
    try { localStorage.setItem(KEY, next) } catch {}
    for (const control of controls()) if (control.value !== next) control.value = next
  }
  window.setScheme = setScheme

  // Drawn scroll bars follow the system setting: shown like a classic bar, or only while scrolling.
  // Registered before UI SDK loads, or its own registration makes them non-inherited (scrollbars.md).
  for (const axis of ["y", "x"]) {
    try { CSS.registerProperty({ name: `--scroll-area-progress-${axis}`, syntax: "<number>", inherits: true, initialValue: "0" }) } catch {}
  }
  function drawsClassicBars() {
    const probe = document.createElement("div")
    probe.style.cssText = "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll"
    document.body.append(probe)
    const classic = probe.offsetWidth - probe.clientWidth > 0
    probe.remove()
    return classic
  }
  function followBars() {
    const type = drawsClassicBars() ? "auto" : "scroll"
    for (const area of document.querySelectorAll("ui-scroll-area.thin-bars")) area.setAttribute("type", type)
  }
  window.followBars = followBars
  document.addEventListener("DOMContentLoaded", followBars)
  addEventListener("resize", followBars)
  addEventListener("focus", followBars) // a mouse plugged in while the window was in the background

  addEventListener("storage", (event) => { if (event.key === KEY) setScheme(event.newValue) }) // another tab changed it
  document.addEventListener("DOMContentLoaded", () => {
    for (const control of controls()) {
      control.setAttribute("default-value", root.dataset.colorScheme)
      control.addEventListener("valuechange", (event) => setScheme(event.detail.value))
    }
  })
})()
