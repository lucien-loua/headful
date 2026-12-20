// ui-sdk.md, "Before the parts upgrade", with UI SDK held back for a second as the section says to check:
// before the parts work, menus are closed, controls are styled by tag, the switch is on, the select shows its
// label from the attribute, and the first skeleton (states.md) waits 300ms; after, nothing jumps, the select
// follows the choice and each preloaded module loads once. The CDN URLs are served from node_modules.
import { read, section, blocks, origin, serve, inBoth } from "./lib.mjs"

const upgrade = blocks(section(read("references/ui-sdk.md"), "## Before the parts upgrade", "## Traps"), "html")
const css = blocks(section(read("references/ui-sdk.md"), "## Before the parts upgrade", "## Traps"), "css").join("\n")
const [menu, value, scripts] = upgrade
const skeleton = blocks(section(read("references/states.md"), "### Skeletons", "### Buttons that wait"), "css")
  .find((b) => b.includes('[data-skeleton="first"]'))
if (!skeleton) throw new Error('No [data-skeleton="first"] block in states.md')
const cdn = scripts.match(/https:\/\/ui-sdk\.dev\/web@[^/"]+?(?=\.js|\/)/)[0]

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8">
${scripts.replaceAll(cdn, "/ui-sdk/web/web")}
<style>
body { font: 16px system-ui; --input: #888; }
${css}
${skeleton}
</style></head><body>
<ui-menu><ui-menu-trigger><button>Menu</button></ui-menu-trigger>${menu.replace("…", "<ui-menu-item>Rename</ui-menu-item>")}</ui-menu>
<ui-checkbox id="checkbox" aria-label="Pick"><ui-checkbox-indicator></ui-checkbox-indicator></ui-checkbox>
<ui-input><input id="input" aria-label="Name"></ui-input>
<ui-switch id="switch" default-checked data-checked aria-label="On"><ui-switch-thumb></ui-switch-thumb></ui-switch>
<ui-select id="select" placeholder="All statuses"><ui-select-trigger><button id="trigger">${value}</button></ui-select-trigger>
<ui-select-content hidden><ui-select-item value="a">Alpha</ui-select-item><ui-select-item value="b">Beta</ui-select-item></ui-select-content></ui-select>
<ul id="skeleton" data-skeleton="first"><li>Loading row</li></ul>
</body></html>`

await inBoth(async ({ browser, ok }) => {
  const context = await browser.newContext()
  await serve(context, { "/": page })
  const hits = {}
  // Registered last, so it runs first: count and hold UI SDK for a second, then serve it
  await context.route(`${origin}/ui-sdk/web/**`, async (route) => {
    const file = new URL(route.request().url()).pathname.split("/").pop()
    hits[file] = (hits[file] ?? 0) + 1
    await new Promise((r) => setTimeout(r, 1000))
    await route.fallback()
  })
  const p = await context.newPage()
  const errors = []; p.on("pageerror", (e) => errors.push(e.message))
  p.goto(origin + "/").catch(() => {})
  await p.waitForTimeout(150)
  const early = await p.evaluate(() => getComputedStyle(document.getElementById("skeleton")).visibility)
  await p.waitForTimeout(350)
  const before = await p.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect()
    return { waiting: !!document.querySelector(":not(:defined)"), menu: document.querySelector("ui-menu-content").getClientRects().length, checkbox: [box("#checkbox").width, box("#checkbox").height],
      input: box("#input").height, label: getComputedStyle(document.querySelector("ui-select-value"), "::before").content, on: document.getElementById("switch").hasAttribute("data-checked"),
      skeleton: getComputedStyle(document.getElementById("skeleton")).visibility }
  })
  ok(before.waiting, "the parts haven't upgraded yet")
  ok(before.menu === 0, "the menu is closed before it works")
  ok(before.checkbox.join() === "18,18", `the checkbox is styled by its tag (${before.checkbox})`)
  ok(before.input === 40, `the field is styled by its tag (${before.input})`)
  ok(before.label === '"All statuses"', `the select shows its label from the attribute (${before.label})`)
  ok(before.on, "the switch is on from the HTML")
  ok(early === "hidden" && before.skeleton === "visible", `the first skeleton waits 300ms, then shows (${early}, ${before.skeleton})`)

  await p.waitForFunction(() => !document.querySelector(":not(:defined)"), null, { timeout: 30000 })
  await p.waitForTimeout(300)
  const after = await p.evaluate(() => ({ label: getComputedStyle(document.querySelector("ui-select-value"), "::before").content, text: document.querySelector("#trigger").innerText.trim(),
    checkbox: document.getElementById("checkbox").getBoundingClientRect().height, on: document.getElementById("switch").checked }))
  ok(after.label === "none" && after.text === "All statuses", `after: the part's own placeholder replaces the attribute's (${after.label}, ${after.text})`)
  ok(after.checkbox === 18 && after.on, "after: the same size and the same state")
  await p.click("#trigger"); await p.waitForTimeout(400); await p.click("text=Beta"); await p.waitForTimeout(300)
  ok((await p.innerText("#trigger")).trim() === "Beta", `the select follows the choice (${await p.innerText("#trigger")})`)
  ok(hits["menu.js"] === 1 && hits["select.js"] === 1, `each preloaded module loads once (${JSON.stringify(hits)})`)
  ok(!errors.length, `no errors (${errors.join()})`)
  await context.close()
})
