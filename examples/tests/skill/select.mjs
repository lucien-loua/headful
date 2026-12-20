// controls.md, "A list of one choice opens over its field": the chosen option sits on the value, its text starts
// where the value's does, it fades in place without sliding, it falls back below on touch or without room,
// and the two cases kept below (several choices, a search field) behave as the prose says.
// The popups' motion comes from ui-sdk.md's "Motion recipes", which this rule overrides.
import { read, section, blocks, snippet, open, inBoth } from "./lib.mjs"

const rule = section(read("references/controls.md"), "**A list of one choice opens over its field**", "## Select or Menu")
const [html] = blocks(rule, "html"), [css] = blocks(rule, "css")
const motion = snippet("references/ui-sdk.md", "## Motion recipes")
if (!html.includes("align-item-with-trigger")) throw new Error("The snippet no longer sets align-item-with-trigger")

const page = (body, { top = 300 } = {}) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<script type="module" src="/ui-sdk/web/web.js"></script><style>
:root { --input: #8a8f98; --ease-out: cubic-bezier(0.23, 1, 0.32, 1); }
body { font: 14px system-ui; margin: 0; padding: ${top}px 40px 40px; }
.select-trigger { display: flex; align-items: center; justify-content: space-between; width: 240px; min-height: 40px; background: #fff; font: inherit; }
[data-slot="select-content"] { margin: 0; border: 0; background: #fff; box-shadow: 0 8px 24px #0003; min-width: var(--anchor-width); }
[data-slot="select-item"] { display: flex; align-items: center; min-height: 36px; }
[data-slot="select-item-indicator"] { margin-inline-start: auto; }
${motion}
${css}
</style></head><body>${body}</body></html>`

const several = html.replace('class="one" default-value="fr"', 'class="several" multiple default-value="en, de"').replace('aria-label="Language"', 'aria-label="Languages"')
const searched = html.replace("<ui-select-item value=\"en\">", '<ui-select-input><input aria-label="Search languages"></ui-select-input><ui-select-list><ui-select-item value="en">').replace("</ui-select-content>", "</ui-select-list></ui-select-content>")

const ready = (p) => p.waitForFunction(() => document.querySelector("[data-slot=select-trigger]"))
const geometry = (p) => p.evaluate(() => {
  const trigger = document.querySelector(".select-trigger"), content = document.querySelector("[data-slot=select-content]")
  const chosen = content.querySelector("[data-slot=select-item][data-selected]"), t = trigger.getBoundingClientRect(), c = content.getBoundingClientRect(), i = chosen.getBoundingClientRect()
  const textStart = (node) => { const r = document.createRange(); r.selectNodeContents(node); return r.getBoundingClientRect().left }
  return { triggerMid: t.top + t.height / 2, chosenMid: i.top + i.height / 2, triggerLeft: t.left, triggerTop: t.top, triggerBottom: t.bottom, top: c.top, bottom: c.bottom, left: c.left,
    valueText: textStart(trigger.querySelector("[data-slot=select-value]")), chosenText: textStart(chosen.firstChild), chosen: chosen.getAttribute("value") }
})
// Samples every frame of an opening: [ms since the press, opacity, scale, top of the chosen option]
const sample = (p) => p.evaluate(() => {
  const trigger = document.querySelector(".select-trigger"), content = document.querySelector("[data-slot=select-content]")
  window.frames = []
  trigger.addEventListener("pointerdown", () => {
    const t0 = performance.now()
    const tick = () => {
      const chosen = content.querySelector("[data-slot=select-item][data-selected]"), s = getComputedStyle(content)
      if (!content.hidden) frames.push([performance.now() - t0, +s.opacity, s.scale, chosen.getBoundingClientRect().top])
      if (performance.now() - t0 < 500) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, { once: true })
})
const opening = async (p) => {
  await p.click(".select-trigger"); await p.keyboard.press("Escape"); await p.waitForTimeout(300) // the first opening renders the list: time the second
  await sample(p); await p.click(".select-trigger"); await p.waitForTimeout(600)
  const frames = await p.evaluate(() => frames), shown = frames.filter((f) => f[1] > 0)
  return { frames, fadeMs: frames.find((f) => f[1] === 1)[0] - shown[0][0], drift: Math.max(...shown.map((f) => Math.abs(f[3] - frames.at(-1)[3]))), scales: [...new Set(shown.map((f) => f[2]))] }
}

await inBoth(async ({ browser, ok }) => {
  // Over the field, from a pointer
  let p = await open(browser, { "/": page(html) }, "/", { viewport: { width: 800, height: 800 } })
  await ready(p)
  const fade = await opening(p)
  const g = await geometry(p)
  ok(g.chosen === "fr" && Math.abs(g.chosenMid - g.triggerMid) <= 1, `the chosen option sits on the value (${g.chosenMid} vs ${g.triggerMid})`)
  ok(g.top < g.triggerTop, `the options before it show above the field (${g.top} < ${g.triggerTop})`)
  ok(Math.abs(g.left - g.triggerLeft) < 0.5, `the list starts at the field's edge (${g.left} vs ${g.triggerLeft})`)
  ok(Math.abs(g.chosenText - g.valueText) < 0.5, `the option's text starts where the value's does (${g.chosenText} vs ${g.valueText})`)
  ok(fade.scales.every((v) => v === "1" || v === "none"), `it fades in place, no scale (${fade.scales})`)
  ok(fade.drift < 0.5, `the chosen option doesn't move while it opens (${fade.drift}px)`)
  ok(fade.fadeMs <= 130, `the fade takes about 100ms (${Math.round(fade.fadeMs)}ms from first frame to opaque)`)
  await p.keyboard.press("Escape"); await p.waitForTimeout(200)
  await p.focus(".select-trigger"); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(100)
  const k = await geometry(p)
  ok(Math.abs(k.chosenMid - k.triggerMid) <= 1, "from the keyboard too")
  await p.keyboard.press("Escape"); await p.context().close()

  // Without the override: growing from the corner slides the option off the value, and the fade alone is slower.
  // The last option, the farthest from the corner the list grows from
  p = await open(browser, { "/": page(html).replace('default-value="fr"', 'default-value="de"').replace(css, css.split("\n").filter((l) => !l.includes("[align-item-with-trigger]")).join("\n")) }, "/", { viewport: { width: 800, height: 800 } })
  await ready(p)
  const grow = await opening(p)
  ok(grow.drift > 2, `growing from the corner slides the option while it opens (${grow.drift.toFixed(1)}px)`)
  ok(grow.fadeMs > fade.fadeMs + 30, `at 180ms it reaches full opacity later (${Math.round(grow.fadeMs)}ms vs ${Math.round(fade.fadeMs)}ms)`)
  await p.context().close()

  // Touch: below or above the field, never over it
  p = await open(browser, { "/": page(html) }, "/", { viewport: { width: 400, height: 800 }, hasTouch: true })
  await ready(p); await p.tap(".select-trigger"); await p.waitForTimeout(300)
  const t = await geometry(p)
  ok(t.top >= t.triggerBottom || t.bottom <= t.triggerTop, `opened by touch, it doesn't cover the field (list ${t.top}–${t.bottom}, field ${t.triggerTop}–${t.triggerBottom})`)
  await p.context().close()

  // No room above the field for the options before the chosen one: below
  p = await open(browser, { "/": page(html, { top: 30 }).replace('default-value="fr"', 'default-value="de"') }, "/", { viewport: { width: 800, height: 800 } })
  await ready(p); await p.click(".select-trigger"); await p.waitForTimeout(300)
  const r = await geometry(p)
  ok(r.top >= r.triggerBottom, `without room above, it opens below (${r.top} >= ${r.triggerBottom})`)
  await p.context().close()

  // Several choices: only the first chosen option could sit on the value
  p = await open(browser, { "/": page(several) }, "/", { viewport: { width: 800, height: 800 } })
  await ready(p); await p.click(".select-trigger"); await p.waitForTimeout(300)
  const s = await p.evaluate(() => {
    const t = document.querySelector(".select-trigger").getBoundingClientRect(), mid = t.top + t.height / 2
    return { chosen: [...document.querySelectorAll("[data-slot=select-item][data-selected]")].map((e) => e.getAttribute("value")), onValue: [...document.querySelectorAll("[data-slot=select-item][data-selected]")].filter((e) => { const r = e.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - mid) <= 1 }).map((e) => e.getAttribute("value")) }
  })
  ok(s.chosen.length === 2 && s.onValue.length === 1, `with two chosen, one sits on the value and the other doesn't (${s.chosen} chosen, ${s.onValue} on it)`)
  await p.context().close()

  // A search field: it opens above the value, and the list jumps below once the typing hides the chosen option
  p = await open(browser, { "/": page(searched).replace('default-value="fr"', 'default-value="de"') }, "/", { viewport: { width: 800, height: 800 } })
  await ready(p); await p.click(".select-trigger"); await p.waitForTimeout(300)
  const where = () => p.evaluate(() => ({ input: document.querySelector("[aria-label='Search languages']").getBoundingClientRect().top, list: document.querySelector("[data-slot=select-content]").getBoundingClientRect().top, trigger: document.querySelector(".select-trigger").getBoundingClientRect(), focus: document.activeElement.getAttribute("aria-label") }))
  const before = await where()
  ok(before.focus === "Search languages" && before.input < before.trigger.top - 40, `the field to type in opens above the value (${before.input} vs ${before.trigger.top})`)
  await p.keyboard.type("g"); await p.waitForTimeout(300)
  ok((await where()).list === before.list, "a letter that keeps the chosen option doesn't move the list")
  await p.keyboard.press("Backspace"); await p.keyboard.type("en"); await p.waitForTimeout(300)
  const after = await where()
  ok(after.list >= after.trigger.bottom, `once the typing hides the chosen option, the list jumps below the field (${before.list} → ${after.list})`)
  ok(p.errors.length === 0, `no errors (${p.errors})`)
  await p.context().close()
})
