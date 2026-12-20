// forms-and-keyboard.md, "A stepper is one control": one outline, ghost buttons inset with nested corners,
// the ring on the whole control, no press scale, a hit area that stops at the value.
import { snippet, inBoth, open } from "./lib.mjs"

const css = snippet("references/forms-and-keyboard.md", "- **A stepper is one control.**")
const page = `<!doctype html><html><head><meta charset="utf-8"><style>
:root{--input:#c9cdd3;--background:#fff;--ring:#2563eb;--accent:#eef0f3;--foreground:#111;--muted-foreground:#666} body{font:16px system-ui;padding:40px}
${css}</style></head><body><label for="q">Tickets</label>
<div data-slot="number-input-group"><button type="button" aria-label="Fewer" disabled>−</button><input id="q" value="1" inputmode="numeric"><button type="button" aria-label="More" style="transition:scale 120ms">+</button></div></body></html>`

await inBoth(async ({ browser, ok }) => {
  const p = await open(browser, { "/": page })
  const g = await p.evaluate(() => {
    const box = document.querySelector("[data-slot]").getBoundingClientRect(), [d, i] = document.querySelectorAll("button"), dr = d.getBoundingClientRect(), ir = i.getBoundingClientRect()
    const inp = document.querySelector("input").getBoundingClientRect()
    return { h: box.height, w: box.width, inset: [dr.left - box.left, dr.top - box.top, box.right - ir.right], size: [dr.width, dr.height], vc: Math.abs((inp.top + inp.height / 2) - (box.top + box.height / 2)), r: getComputedStyle(d).borderTopLeftRadius,
      hitAbove: document.elementFromPoint(ir.left + 16, ir.top - 3)?.getAttribute("aria-label"), hitBeside: document.elementFromPoint(ir.left - 2, ir.top + 16)?.tagName }
  })
  ok(g.h === 40, `40px tall (${g.h})`)
  ok(g.w < 200, `the outline hugs the value and its buttons (${g.w}px wide)`)
  ok(g.inset.every((v) => v === 4), `buttons inset 4px on each side (${g.inset})`)
  ok(g.size.join() === "32,32" && g.r === "6px", `32px buttons with 6px corners, 10 − 4 (${g.size}, ${g.r})`)
  ok(g.vc < 0.5, "the value is centred")
  ok(g.hitAbove === "More", `3px above a button still hits it (${g.hitAbove})`)
  ok(g.hitBeside === "INPUT", `the hit area stops at the value (${g.hitBeside})`)
  await p.focus("input"); await p.keyboard.press("Tab"); await p.keyboard.press("Shift+Tab")
  ok(await p.evaluate(() => document.activeElement.tagName === "INPUT" && getComputedStyle(document.querySelector("[data-slot]")).outlineStyle === "solid" && getComputedStyle(document.activeElement).outlineStyle === "none"), "the ring goes on the whole control, not the input")
  const more = p.locator('[aria-label="More"]'), bb = await more.boundingBox()
  await p.mouse.move(bb.x + 16, bb.y + 16); await p.mouse.down(); await p.waitForTimeout(150)
  ok(await more.evaluate((e) => getComputedStyle(e).scale) !== "0.96", "no press scale")
  await p.mouse.up()
  ok(await p.evaluate(() => getComputedStyle(document.querySelector("button:disabled")).opacity) === "0.4", "a disabled button dims")
  await p.context().close()
})
