// layout-and-theme.md, from "A static page has no server" to "Switch the theme with transitions off": the
// pasted preferencesScript plus the head snippet set .dark before UI SDK loads, from the saved choice or the
// system; once UI SDK runs, the subscription keeps .dark in step. Without the semicolon nothing after the
// pasted script runs. setScheme switches every colour at once, ::before included, and without its
// getComputedStyle line everything still fades.
import { createColorScheme, createLocalStorage, preferencesScript } from "@ui-sdk/core"
import { read, section, blocks, origin, inBoth, open } from "./lib.mjs"

const theme = read("references/layout-and-theme.md")
const [head, subscribe] = blocks(section(theme, "- A static page has no server", "- Switch the theme with transitions off."), "js")
const switching = section(theme, "- Switch the theme with transitions off.", "- Contrast:")
const [offCss] = blocks(switching, "css"), [setScheme] = blocks(switching, "js")

const key = "skill:color-scheme"
const pasted = preferencesScript([createColorScheme({ storage: createLocalStorage(key), global: true })])

const page = (headScript) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<script>${pasted}
${headScript}</script>
<script type="importmap">{ "imports": { "ui-sdk/": "/ui-sdk/web/web/" } }</script>
<script type="module">
import { createColorScheme, createLocalStorage } from "ui-sdk/core.js"
import "ui-sdk/preferences.js"
const colorScheme = createColorScheme({ storage: createLocalStorage("${key}"), global: true })
const p = document.createElement("ui-preferences"); p.preferences = [colorScheme]; document.body.append(p)
${subscribe}
${setScheme}
// The same function without the line that applies the colours while transitions are off
const setSchemeLate = (${setScheme.replace("function setScheme", "function").replace(/^.*getComputedStyle\(root\)\.color.*$/m, "")})
window.colorScheme = colorScheme; window.setScheme = setScheme; window.setSchemeLate = setSchemeLate; window.ready = true
</script>
<style>
:root { --fg: #111; } .dark { --fg: #eee; }
#text { color: var(--fg); transition: color 1s linear; } #text::before { content: "•"; color: var(--fg); transition: color 1s linear; }
${offCss}
</style></head><body><p id="text">Text</p></body></html>`

const isDark = (p) => p.evaluate(() => document.documentElement.classList.contains("dark"))

await inBoth(async ({ browser, ok }) => {
  for (const [system, saved, dark] of [["dark", null, true], ["light", null, false], ["light", "dark", true], ["dark", "light", false]]) {
    const p = await open(browser, { "/": page(head) }, "/", { colorScheme: system })
    await p.evaluate(([key, v]) => v ? localStorage.setItem(key, v) : localStorage.clear(), [key, saved])
    await p.route(`${origin}/ui-sdk/**`, (r) => r.abort())
    await p.reload(); await p.waitForLoadState("domcontentloaded")
    ok(await isDark(p) === dark, `before UI SDK, system ${system}, saved ${saved}: .dark ${dark ? "set" : "not set"}`)
    await p.unroute(`${origin}/ui-sdk/**`)
    await p.reload(); await p.waitForFunction(() => window.ready)
    await p.evaluate(() => window.colorScheme.set("dark")); await p.waitForTimeout(100)
    const d = await isDark(p)
    await p.evaluate(() => window.colorScheme.set("light")); await p.waitForTimeout(100)
    ok(d && !(await isDark(p)), `once UI SDK runs, .dark follows the scheme (system ${system}, saved ${saved})`)
    ok(!p.errors.length, `no errors (${p.errors.join()})`)
    await p.context().close()
  }

  // A choice made through UI SDK, in the format it saves
  const saved = await open(browser, { "/": page(head) }, "/", { colorScheme: "light" })
  await saved.waitForFunction(() => window.ready)
  await saved.evaluate(() => window.colorScheme.set("dark")); await saved.reload(); await saved.waitForLoadState("domcontentloaded")
  ok(await isDark(saved), "a choice saved by UI SDK is read by the pasted script on the next load")
  await saved.context().close()

  const bare = await open(browser, { "/": page(head.replace(/^(\s*(\/\/.*\n)*\s*);/, "$1")) }, "/", { colorScheme: "dark" })
  ok(!(await isDark(bare)), "without the semicolon, the head snippet doesn't run")
  await bare.context().close()

  const p = await open(browser, { "/": page(head) }, "/", { colorScheme: "light" })
  await p.waitForFunction(() => window.ready); await p.waitForTimeout(100)
  const colours = () => p.evaluate(() => [getComputedStyle(document.getElementById("text")).color, getComputedStyle(document.getElementById("text"), "::before").color])
  await p.evaluate(() => window.setScheme("dark"))
  const now = await colours()
  ok(now.every((c) => c === "rgb(238, 238, 238)"), `setScheme switches the text and its ::before at once (${now})`)
  await p.evaluate(() => window.setSchemeLate("light")); await p.waitForTimeout(200)
  const late = await colours()
  ok(late.every((c) => c !== "rgb(17, 17, 17)" && c !== "rgb(238, 238, 238)"), `without the getComputedStyle line, everything still fades (${late})`)
  await p.context().close()
})
