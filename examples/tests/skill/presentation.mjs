// overlays.md, "On a phone, a popup becomes a sheet": presentation="auto" gives a sheet at 640px or less with a
// touch pointer and a popover elsewhere, decided at each opening; a context menu stays a popover; the CSS from the
// skill gives the sheet the window's width and keeps one max-height from --available-height.
import { read, section, blocks, open, inBoth } from "./lib.mjs"

const rule = section(read("references/overlays.md"), "**On a phone, a popup becomes a sheet.**", "## Without a Dependency")
const [css] = blocks(rule, "css")
const parts = ["Menu", "Select", "Combobox", "Autocomplete", "Popover", "Dialog"]
for (const name of parts) if (!rule.includes(`\`${name}\``)) throw new Error(`The rule no longer names ${name}`)

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<script type="module" src="/ui-sdk/web/web.js"></script><style>
body { margin: 0; padding: 300px 24px; font: 16px system-ui; }
:is(ui-popover-content, ui-select-content, ui-menu-content, ui-dialog-content) { margin: 0; border: 0; background: #fff; padding: 12px; }
${css}
</style></head><body>
<ui-popover id="pop" presentation="auto"><ui-popover-trigger><button id="pop-t">Add reminder</button></ui-popover-trigger>
  <ui-popover-content hidden><ui-popover-title>New reminder</ui-popover-title>${"<p>Line</p>".repeat(30)}</ui-popover-content></ui-popover>
<ui-select id="sel" presentation="auto" default-value="b"><ui-select-trigger><button id="sel-t" aria-label="Status"><ui-select-value></ui-select-value></button></ui-select-trigger>
  <ui-select-content hidden align-item-with-trigger><ui-select-item value="a">Todo</ui-select-item><ui-select-item value="b">Doing</ui-select-item></ui-select-content></ui-select>
<ui-menu id="menu" presentation="auto"><ui-menu-trigger><button id="menu-t">Actions</button></ui-menu-trigger>
  <ui-menu-content hidden><ui-menu-item>Rename</ui-menu-item><ui-menu-item>Delete</ui-menu-item></ui-menu-content></ui-menu>
<ui-dialog id="dlg" presentation="auto"><ui-dialog-trigger><button id="dlg-t">Open dialog</button></ui-dialog-trigger>
  <ui-dialog-content hidden><ui-dialog-title>Rename</ui-dialog-title><p>Body</p><ui-dialog-close><button>Close</button></ui-dialog-close></ui-dialog-content></ui-dialog>
<ui-menu id="ctx" presentation="auto"><ui-menu-context-trigger tabindex="0" id="ctx-t" style="display:block;height:60px">Long-press here</ui-menu-context-trigger>
  <ui-menu-content hidden><ui-menu-item>Copy</ui-menu-item></ui-menu-content></ui-menu>
</body></html>`

const state = (p, id) => p.evaluate((id) => {
  const c = document.querySelector(`#${id} [data-slot$="-content"]`), r = c.getBoundingClientRect(), s = getComputedStyle(c)
  return { presentation: c.getAttribute("data-presentation"), open: !c.hidden, bottom: Math.round(r.bottom), left: Math.round(r.left), width: Math.round(r.width), vw: innerWidth, vh: innerHeight,
    available: s.getPropertyValue("--available-height"), maxHeight: s.maxHeight, radius: s.borderTopLeftRadius, bottomRadius: s.borderBottomLeftRadius }
}, id)
const close = async (p) => { await p.keyboard.press("Escape"); await p.waitForTimeout(400) }
const ready = (p) => p.waitForFunction(() => document.querySelector("#pop [data-slot=popover-trigger]") && document.querySelector("#ctx [data-slot]"))

await inBoth(async ({ browser, ok, name }) => {
  // A phone: 390px, touch
  let p = await open(browser, { "/": page }, "/", { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: name === "chromium" })
  await ready(p)
  ok(await p.evaluate(() => matchMedia("(pointer: coarse)").matches), "the phone has a touch pointer")
  for (const [id, label] of [["pop", "Popover"], ["sel", "Select"], ["menu", "Menu"], ["dlg", "Dialog"]]) {
    await p.tap(`#${id}-t`); await p.waitForTimeout(600)
    const s = await state(p, id)
    ok(s.presentation === "sheet" && s.open, `${label} on a phone: a sheet (${s.presentation})`)
    ok(Math.abs(s.bottom - s.vh) <= 1 && s.left === 0 && s.width === s.vw, `${label}: at the bottom, the window's width (${JSON.stringify([s.bottom, s.left, s.width])})`)
    ok(s.radius === "16px" && s.bottomRadius === "0px", `${label}: rounded at the top only`)
    if (id === "pop") ok(parseFloat(s.available) > 0 && parseFloat(s.maxHeight) === parseFloat(s.available) && parseFloat(s.available) <= s.vh, `the sheet's max-height is the room it has (${s.available}, ${s.maxHeight})`)
    await close(p)
  }
  // A context menu stays a popover
  const ctx = await p.locator("#ctx-t").boundingBox()
  await p.evaluate(() => { const t = document.querySelector("#ctx-t"), r = t.getBoundingClientRect(); t.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 20 })) })
  await p.waitForTimeout(500)
  const c = await state(p, "ctx")
  ok(c.open && c.presentation !== "sheet", `a context menu stays a popover (${c.presentation}, open ${c.open})`)
  await close(p)
  // Decided at each opening: wider, the same touch screen gets the popover
  await p.setViewportSize({ width: 1024, height: 800 })
  await p.tap("#pop-t"); await p.waitForTimeout(500)
  const wide = await state(p, "pop")
  ok(wide.presentation === "popover" && wide.width === 344, `wider than 640px, the same touch screen gets the popover, with its own width (320px and the test page's padding) (${wide.presentation}, ${wide.width})`)
  ok(parseFloat(wide.maxHeight) <= 480 && wide.radius !== "16px", `the popover keeps its own max-height and corners (${wide.maxHeight})`)
  await close(p)
  await p.tap("#dlg-t"); await p.waitForTimeout(500)
  const centred = await p.evaluate(() => { const r = document.querySelector("#dlg [data-slot=dialog-content]").getBoundingClientRect(); return { dx: Math.round(r.left + r.width / 2 - innerWidth / 2), dy: Math.round(r.top + r.height / 2 - innerHeight / 2), pres: document.querySelector("#dlg [data-slot=dialog-content]").dataset.presentation } })
  ok(centred.pres === "dialog" && Math.abs(centred.dx) <= 1 && Math.abs(centred.dy) <= 1, `wider, the dialog is centred again (${JSON.stringify(centred)})`)
  await close(p)
  await p.setViewportSize({ width: 390, height: 800 })
  await p.tap("#pop-t"); await p.waitForTimeout(500)
  ok((await state(p, "pop")).presentation === "sheet", "narrowed again: a sheet at the next opening")
  await close(p)
  await p.context().close()

  // Without the width given back, the popover's width stays on the sheet
  p = await open(browser, { "/": page.replace("[data-presentation=\"sheet\"] { width: auto;", "[data-presentation=\"sheet\"] {") }, "/", { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: name === "chromium" })
  await ready(p); await p.tap("#pop-t"); await p.waitForTimeout(500)
  const narrow = await state(p, "pop")
  ok(narrow.presentation === "sheet" && narrow.width === 344, `without width: auto, the sheet keeps the popover's 320px plus padding (${narrow.width})`)
  await p.context().close()

  // A narrow window with a mouse: a popover
  p = await open(browser, { "/": page }, "/", { viewport: { width: 390, height: 800 } })
  await ready(p); await p.click("#pop-t"); await p.waitForTimeout(500)
  const mouse = await state(p, "pop")
  ok(mouse.presentation === "popover", `390px with a mouse: a popover (${mouse.presentation})`)
  ok(p.errors.length === 0, `no errors (${p.errors})`)
  await p.context().close()
})
