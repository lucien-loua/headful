// surfaces.md, "Depth", "Hairlines", "A field's edge" and "Pictures": every line is one pixel of the screen at 1x,
// 2x and 3x; Chromium rounds a border, an outline and a height up to 1px where WebKit doesn't; a shadow is drawn as
// written in both; a field shares the card's edge, colours it by state, and falls back to 3:1 and to a border.
import { read, section, snippet, inBoth, open } from "./lib.mjs"

const file = "references/surfaces.md"
const depth = snippet(file, "## Depth")
const hairline = snippet(file, "### Hairlines")
const field = snippet(file, "### A field's edge")
const frame = snippet(file, "For a hairline on a picture")
// The claims the checks below stand for: a heading or a sentence that goes fails the test instead of testing nothing
for (const [start, end] of [
  ["Draw it with `box-shadow`, never with `border`, `outline` or `height`.", "A thinner line reads lighter."],
  ["Between rows, the line belongs to the row below", "A thinner line reads lighter."], // the iOS half is checked in the iOS simulator, not here: Playwright's WebKit doesn't round the next row over it
  ["A shadow vanishes in forced colours", "### A field's edge"],
  ["This edge is under 3:1, so the field needs something else", "With Increase Contrast on"],
  ["An `outline-offset` of 0 puts the focus ring against the field.", "The fill is see-through"],
  ["The outline is 1px in Chromium, whatever width it is given", "```"],
]) section(read(file), start, end)

// A picture of one flat colour, so its edge is the only thing that changes along a column
const flat = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="#6b8fc0"/></svg>')}`

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
:root { --foreground: #17171c; --border: #d6d6dc; --input: oklch(0.6 0.012 262); --primary: #1a56db; --ring: var(--primary); --destructive: #c81e1e; }
body { margin: 0; background: #fff; font: 14px system-ui; }
${depth}
${hairline}
${field}
${frame}
.at { position: absolute; }
.tile, .input, .select-trigger { width: 120px; height: 40px; }
.input, .select-trigger { box-sizing: border-box; padding: 0 12px; font: inherit; }
.dark-surface { position: absolute; left: 0; top: 300px; width: 400px; height: 100px; background: #111; }
.divider { width: 120px; }
table { border-collapse: separate; border-spacing: 0; }
td { width: 120px; height: 30px; padding: 0; }
.bar { width: 120px; height: 30px; }
.frame { width: 80px; height: 40px; }
.frame img { display: block; width: 80px; height: 40px; }
#border { border-top: var(--hairline) solid #000; } #outline { outline: var(--hairline) solid #000; } #height { height: var(--hairline); background: #000; }
#border, #outline, #height { width: 60px; }
#height { width: 60px; }
#under { box-shadow: inset 0 0 0 4px #f00; }
</style></head><body>
<input class="input at" id="field" aria-label="Name" style="left:40px; top:40px">
<button class="select-trigger at" id="select" type="button" style="left:200px; top:40px">Paris</button>
<div class="at" data-invalid style="left:360px; top:40px"><input class="input" id="invalid" aria-label="Email"></div>
<div class="divider at" id="divider" style="left:40px; top:120px"></div>
<table class="at" style="left:200px; top:110px"><tr><td></td></tr><tr><td id="cell"></td></tr></table>
<div class="bar at" id="bar" style="left:360px; top:110px"></div>
<div class="frame at" id="frame" style="left:40px; top:180px"><img src="${flat}" alt=""></div>
<img class="at" id="under" src="${flat}" alt="" style="left:200px; top:180px; width:80px; height:40px">
<div class="at" id="border" style="left:40px; top:250px"></div>
<div class="at" id="outline" style="left:140px; top:250px; height: 10px"></div>
<div class="at" id="height" style="left:240px; top:250px"></div>
<div class="dark-surface dark"><div class="tile at" id="tile" style="left:40px; top:30px; background:#1c1c22"></div>
<input class="input at" id="field-dark" aria-label="Note" style="left:200px; top:30px"></div>
</body></html>`

// The device pixels down one column of the screenshot, from y0 to y1 in CSS pixels, as [r, g, b]
async function column(p, x, y0, y1) {
  const png = await p.screenshot()
  return p.evaluate(async ({ b64, x, y0, y1 }) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode()
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height
    const g = c.getContext("2d"); g.drawImage(img, 0, 0)
    const d = devicePixelRatio, out = []
    for (let y = Math.round(y0 * d); y < Math.round(y1 * d); y++) out.push([...g.getImageData(Math.round(x * d), y, 1, 1).data].slice(0, 3))
    return out
  }, { b64: png.toString("base64"), x, y0, y1 })
}
const differs = (a, b, by = 4) => a.some((v, i) => Math.abs(v - b[i]) >= by)
/** How many device pixels down the column differ from `base` */
const rows = (col, base) => col.filter((px) => differs(px, base)).length
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
const white = [255, 255, 255]

await inBoth(async ({ browser, name, ok }) => {
  for (const dpr of [1, 2, 3]) {
    const p = await open(browser, { "/": page }, "/", { viewport: { width: 520, height: 420 }, deviceScaleFactor: dpr })
    await p.waitForFunction(() => [...document.images].every((i) => i.complete))
    const tag = `${dpr}x`

    // The token is one device pixel
    // Measured, not parsed: a probe 300 hairlines wide (a width, unlike a height or a border, isn't rounded)
    const token = await p.evaluate(() => { const d = document.createElement("div"); d.style.cssText = "position:absolute; width: calc(var(--hairline) * 300); height: 1px"; document.body.append(d); const w = d.getBoundingClientRect().width / 300; d.remove(); return w })
    ok(Math.abs(token * dpr - 1) < 0.01, `${tag} --hairline is one device pixel (${token}px)`)

    // Each line of the snippets is one device pixel: the field's ring above its top, the divider, the cell's and the bar's line
    ok(rows(await column(p, 100, 36, 40), white) === 1, `${tag} the field's edge is one device pixel`)
    ok(rows(await column(p, 100, 117, 124), white) === 1, `${tag} the divider is one device pixel`)
    ok(rows(await column(p, 260, 132, 146), white) === 1, `${tag} the line between two rows is one device pixel`)
    ok(rows(await column(p, 420, 132, 146), white) === 1, `${tag} the bar's line is one device pixel`)
    // The tile on the dark surface: its edge alone, outside its top
    ok(rows(await column(p, 100, 326, 330), [17, 17, 17]) === 1, `${tag} the card's edge is one device pixel`)

    // Chromium rounds a border, an outline and a height up to 1px; WebKit draws them as written
    const thick = { border: rows(await column(p, 70, 247, 254), white), outline: rows(await column(p, 170, 246, 250), white), height: rows(await column(p, 270, 247, 254), white) }
    const rounded = name === "chromium" ? dpr : 1
    ok(Object.values(thick).every((n) => n === rounded), `${tag} border, outline and height draw ${rounded} device pixel(s) in ${name} (${JSON.stringify(thick)})`)

    // A picture: an inset shadow on the <img> paints under it; the frame's ::after draws a hairline over it
    const under = await column(p, 240, 180, 184)
    ok(!under.some(([r, g, b]) => r > 200 && g < 80 && b < 80), `${tag} an inset shadow on an <img> is hidden under the picture`)
    const top = await column(p, 80, 180, 184), inside = top.at(-1)
    ok(rows(top, inside) === 1 && top[0][2] < inside[2], `${tag} the frame draws a darker hairline over the picture's edge`)
    await p.context().close()
  }

  // The field at rest has the card's edge colour; states colour it
  const p = await open(browser, { "/": page }, "/", { viewport: { width: 520, height: 420 }, deviceScaleFactor: 2 })
  const edge = (id) => p.$eval(id, (el) => getComputedStyle(el).boxShadow)
  const colour = (shadow) => shadow.match(/rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)/)?.[0]
  const tileEdge = colour(await p.$eval("#tile", (el) => getComputedStyle(el).boxShadow))
  const rest = await edge("#field")
  const darkRest = colour(await edge("#field-dark"))
  ok(colour(rest) === colour(await p.evaluate(() => { const d = document.createElement("div"); d.style.color = "rgb(0 0 0 / 9%)"; document.body.append(d); return getComputedStyle(d).color })), `the field's edge is --edge (${colour(rest)})`)
  ok(darkRest === tileEdge, `on a dark surface the field's edge is the card's (${darkRest}, ${tileEdge})`)
  await p.mouse.move(100, 60); await p.waitForTimeout(250)
  ok(colour(await edge("#field")) !== colour(rest), "pointed at, the edge darkens")
  await p.mouse.move(500, 400)
  await p.keyboard.press("Tab"); await p.waitForTimeout(250)
  const focus = await p.$eval("#field", (el) => ({ active: document.activeElement === el, offset: getComputedStyle(el).outlineOffset, width: getComputedStyle(el).outlineWidth }))
  ok(focus.active && focus.offset === "0px" && focus.width === "2px", `focused from the keyboard: a 2px ring with no offset (${JSON.stringify(focus)})`)
  // No gap: every device pixel from the field's edge out to the ring's is blue
  const ring = await column(p, 100, 38, 40)
  ok(ring.length === 4 && ring.every(([r, g, b]) => b - r > 60), `one ring against the field, no line and gap (${JSON.stringify(ring)})`)
  ok(colour(await edge("#field")) === colour(await p.evaluate(() => { const d = document.createElement("div"); d.style.color = "#1a56db"; document.body.append(d); return getComputedStyle(d).color })), "focused, the edge is --primary")
  await p.$eval("#field", (el) => el.blur()); await p.waitForTimeout(250)
  ok(colour(await edge("#invalid")).replace(/\s/g, "") === "rgb(200,30,30)", `wrong, the edge is --destructive (${colour(await edge("#invalid"))})`)
  await p.$eval("#select", (el) => el.setAttribute("data-open", "")); await p.waitForTimeout(250) // the edge eases over 150ms
  ok(colour(await edge("#select")).replace(/\s/g, "") === "rgb(26,86,219)", "an open select's edge is --primary")
  // The fill is see-through: the same field paints darker on a dark surface than on white
  const bg = await p.$eval("#field", (el) => getComputedStyle(el).backgroundColor)
  ok(/oklab\(.*\/ 0\.045\)|rgba\(.*0\.045\)|\/ 0\.045/.test(bg) || /color-mix/.test(bg) || !/^rgb\(/.test(bg), `the fill is see-through (${bg})`)
  const onWhite = (await column(p, 100, 55, 56))[0], onDark = (await column(p, 260, 345, 346))[0]
  ok(lum(onWhite) > 0.8 && lum(onDark) < 0.05, `the fill takes the surface's colour (${onWhite} on white, ${onDark} on dark)`)
  await p.context().close()

  // Increase Contrast: the edge is --input, 1px, at 3:1 on white, and pointing doesn't lighten it
  const q = await open(browser, { "/": page }, "/", { viewport: { width: 520, height: 420 }, deviceScaleFactor: 1 })
  await q.emulateMedia({ contrast: "more" }); await q.waitForTimeout(250)
  const qRows = await column(q, 100, 36, 40)
  const line = qRows.find((px) => differs(px, white))
  ok(rows(qRows, white) === 1 && contrast(line, white) >= 3, `with Increase Contrast, one 1px line at 3:1 or more (${line}, ${line && contrast(line, white).toFixed(2)}:1)`)
  const before = await q.$eval("#field", (el) => getComputedStyle(el).boxShadow)
  await q.mouse.move(100, 60); await q.waitForTimeout(250)
  ok((await q.$eval("#field", (el) => getComputedStyle(el).boxShadow)) === before, "with Increase Contrast, pointing at the field keeps the 3:1 edge")
  // Forced colours (Chromium can show them): the shadow is gone, the border comes back
  if (name === "chromium") {
    await q.emulateMedia({ contrast: "no-preference", forcedColors: "active" }); await q.waitForTimeout(100)
    const forced = await q.$eval("#field", (el) => ({ shadow: getComputedStyle(el).boxShadow, border: getComputedStyle(el).borderTopWidth }))
    ok(forced.shadow === "none" && forced.border === "1px", `forced colours drop the shadow and draw the border (${JSON.stringify(forced)})`)
  }
  await q.context().close()
})
