// data.md, "Narrow tables": the table loses columns in steps and never scrolls sideways from 1280 to 320px,
// the second line shows once the number leaves, and when it must still scroll (large text) the box and the
// name stay put on an opaque background. surfaces.md, "Label with an icon": 2px less beside the icon, none
// when the icon is alone.
import { read, section, blocks, inBoth, open } from "./lib.mjs"

const tables = blocks(section(read("references/data.md"), "### Narrow tables", "## Rows as Links"), "css").join("\n")
const wide = blocks(section(read("references/data.md"), "### A header that stays", "### Sorting"), "js")[0] // marks the wrapper that has to scroll sideways
const icons = blocks(section(read("references/surfaces.md"), "- **Label with an icon.**", "- **Play triangle.**"), "css").join("\n")

const rows = Array.from({ length: 5 }, (_, i) => `<tr><td class="col-select"><input type="checkbox" aria-label="Select ${i}"></td>
<td class="col-name">Northwind Studio ${i}<span class="second-line">INV-105${i} · Overdue · 11 days late</span></td>
<td class="col-number">INV-105${i}</td><td class="col-issued">16 Dec 2026</td><td class="col-due">15 Jan 2027</td><td class="col-status">Overdue</td>
<td class="amount">€12,850.00</td><td><button aria-label="More">⋯</button></td></tr>`).join("")
const svg = `<svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/></svg>`
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
:root { --card: #fff; --foreground: #111; } body { margin: 16px; font: 14px/1.4 system-ui; }
table { width: 100%; border-spacing: 0; } th, td { padding: 0 12px; height: 48px; white-space: nowrap; text-align: start; }
.col-name { white-space: normal; min-width: 12rem; }
${tables}
${icons}
</style></head><body>
<div class="table-card"><div class="table-wrap"><table><thead><tr><th class="col-select"></th><th class="col-name">Client</th><th class="col-number">Number</th>
<th class="col-issued">Issued</th><th class="col-due">Due</th><th class="col-status">Status</th><th>Amount</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>
<button class="button icon-button" aria-label="More">${svg}</button>
<button class="button" id="label">Add${svg}</button>
<script>const wrap = document.querySelector(".table-wrap"), table = wrap.querySelector("table")
${wide}</script>
</body></html>`

const columns = { 1280: 8, 1024: 8, 768: 6, 375: 4, 320: 4 }

await inBoth(async ({ browser, ok }) => {
  const p = await open(browser, { "/": page })
  for (const [width, count] of Object.entries(columns)) {
    await p.setViewportSize({ width: +width, height: 800 })
    const t = await p.evaluate(() => {
      const wrap = document.querySelector(".table-wrap")
      return { scroll: wrap.scrollWidth - wrap.clientWidth, shown: [...document.querySelectorAll("thead th")].filter((th) => getComputedStyle(th).display !== "none").length,
        second: getComputedStyle(document.querySelector(".second-line")).display, number: getComputedStyle(document.querySelector(".col-number")).display }
    })
    ok(t.scroll === 0, `${width}px: nothing scrolls sideways (${t.scroll}px)`)
    ok(t.shown === count, `${width}px: ${count} columns shown (${t.shown})`)
    ok((t.second === "block") === (t.number === "none"), `${width}px: the second line shows when the number leaves (${t.second}, number ${t.number})`)
  }

  const icon = await p.evaluate(() => {
    const b = document.querySelector(".icon-button"), s = b.querySelector("svg").getBoundingClientRect(), r = b.getBoundingClientRect(), label = getComputedStyle(document.querySelector("#label"))
    return { gaps: [s.left - r.left, r.right - s.right], width: r.width, start: label.paddingInlineStart, end: label.paddingInlineEnd }
  })
  ok(Math.abs(icon.gaps[0] - icon.gaps[1]) < 0.5 && icon.width === 40, `an icon alone is centred in 40px (${icon.gaps}, ${icon.width})`)
  ok(icon.start === "16px" && icon.end === "14px", `a label with an icon: 16px on the text side, 14px beside the icon (${icon.start}, ${icon.end})`)

  // At 400% zoom it still scrolls: the box and the name stay where they were, opaque
  await p.setViewportSize({ width: 1280, height: 800 })
  const sticky = await p.evaluate(async () => {
    document.documentElement.style.fontSize = document.body.style.fontSize = "40px"
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    await new Promise((r) => setTimeout(r, 100)) // the observer marks it wide
    const wrap = document.querySelector(".table-wrap"), scroll = wrap.scrollWidth - wrap.clientWidth
    wrap.scrollLeft = 9999
    await new Promise((r) => requestAnimationFrame(r))
    const scrolled = wrap.scrollLeft, marked = wrap.hasAttribute("data-wide")
    const left = wrap.getBoundingClientRect().left, box = document.querySelector("tbody .col-select").getBoundingClientRect(), name = document.querySelector("tbody .col-name").getBoundingClientRect()
    return { scroll, scrolled, marked, box: [box.left - left, box.width], name: name.left - left, bg: getComputedStyle(document.querySelector("tbody .col-name")).backgroundColor }
  })
  ok(sticky.scroll > 0 && sticky.marked && sticky.scrolled > 0, `large text makes the wrapper wide, and it scrolls (${sticky.scroll}px, scrolled ${sticky.scrolled})`)
  ok(Math.round(sticky.box[0]) === 0 && Math.round(sticky.box[1]) === 44, `the box column stays at the start, 44px wide with its padding (${sticky.box})`)
  ok(Math.round(sticky.name) === 44, `the name sticks right after it, no gap (${sticky.name})`)
  ok(sticky.bg === "rgb(255, 255, 255)", `sticky cells are opaque (${sticky.bg})`)
  await p.context().close()
})
