// data.md, from "Columns that hold still" to "Resizing columns": widths from the header, a header that stays
// with the page and a shadow only once rows are under it, the three-step sort with its arrow and the rows that
// slide, a refresh that keeps the rows, the editor that moves nothing, the ring that follows the keys, density
// that holds the row being read, and columns that resize. Every block is read from the skill as written.
import { read, section, blocks, snippet, open, inBoth } from "./lib.mjs"

const data = read("references/data.md")
const part = section(data, "### Columns that hold still", "### Narrow tables")
const css = blocks(part, "css").join("\n")
const js = blocks(part, "js")
const pick = (needle) => { const b = js.find((x) => x.includes(needle)); if (!b) throw new Error(`No js block with ${needle} in data.md`); return b }
const wide = pick("new ResizeObserver"), sorting = pick("function sortRows"), glide = pick("function glide"), refresh = pick("async function refresh")
const follow = pick("function followFocus"), density = pick("function setDensity"), resize = pick("function resizable")
const pending = snippet("references/states.md", "Wait 300ms before showing a loader", "js")
const pin = blocks(section(data, "### Narrow tables", "## Rows as Links"), "css").at(-1) // the pinned columns, as they come after the rest
const emptyCell = data.match(/`(<span class="none">.*?<\/span><\/span>)`/)[1]
if (!/^<span class="none"><span aria-hidden="true">—<\/span>/.test(emptyCell)) throw new Error("The empty cell is no longer an em dash hidden from screen readers")

const clients = ["Northwind Studio", "Atelier Mirabeau", "Kestrel Labs", "Oaktree Dental Group", "Item 10", "Item 9", "Bluebird Logistics, Freight Forwarding, Customs Brokerage and Warehousing International Holdings", "Zephyr"]
const amounts = [12850, 980.5, null, 4300, 4300, 77, 150000, 2200]
const rows = (n) => Array.from({ length: n }, (_, i) => {
  const name = clients[i % clients.length] + (i >= clients.length ? ` ${i}` : ""), amount = amounts[i % amounts.length]
  return `<tr data-id="${i}"><td class="col-select"><input type="checkbox" aria-label="Select ${name}"></td><td class="col-name"><span class="cut">${name}</span></td>
<td class="col-due" tabindex="-1">${15 + (i % 9)} Jan 2027</td><td class="col-amount num" data-value="${amount ?? ""}" tabindex="-1">${amount == null ? emptyCell : `<span class="value">€${amount.toLocaleString("en")}</span>`}</td></tr>`
}).join("")
const head = `<thead><tr><th class="col-select"><input type="checkbox" aria-label="Select all"></th><th class="col-name"><button class="sort"><span class="label">Client</span><svg class="arrow" width="14" height="14" viewBox="0 0 24 24"><path d="M12 19V5m-6 6 6-6 6 6" stroke="currentColor" fill="none"/></svg></button></th>
<th class="col-due"><span class="cut">Due</span><span class="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize Due" aria-valuemin="64" aria-valuemax="640"></span></th><th class="col-amount num"><button class="sort"><span class="label">Amount</span><svg class="arrow" width="14" height="14" viewBox="0 0 24 24"><path d="M12 19V5m-6 6 6-6 6 6" stroke="currentColor" fill="none"/></svg></button><span class="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize Amount" aria-valuemin="64" aria-valuemax="640"></span></th></tr></thead>`
const colgroup = blocks(part, "html")[0].match(/<colgroup>.*<\/colgroup>/)[0]

const page = ({ n = 40, wrapStyle = "", extra = "" } = {}) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
:root { --card: #fff; --foreground: #111; --border: #ddd; --muted-foreground: #666; --ring: #2563eb; --primary: #2563eb; --ease-out: cubic-bezier(0.23, 1, 0.32, 1); --top-bar: 56px; }
body { margin: 0; font: 14px/20px system-ui; }
.bar { position: sticky; top: 0; height: 56px; background: #eee; z-index: 5; }
.spacer { height: 200px; } .after { height: 2000px; }
.table-card { margin: 0 24px; } .data th, .data td { padding: 0 12px; text-align: start; } .data .num { text-align: end; }
.data td { background: var(--card); border-bottom: 1px solid var(--border); }
.sort { border: 0; padding: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
.visually-hidden:not(:focus, :active) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
${css}
${pin}
${extra}
</style></head><body><div class="bar"></div><div class="spacer"></div>
<div class="table-card"><div class="table-wrap" style="${wrapStyle}"><table class="data">${colgroup}${head}<tbody>${rows(n)}</tbody></table></div><div class="ring" aria-hidden="true"></div></div>
<div class="after"></div>
<script>
const card = document.querySelector(".table-card"), wrap = document.querySelector(".table-wrap"), table = document.querySelector(".data")
const list = table
${pending}
${sorting}
${glide}
${follow}
${density}
${resize}
${wide}
const original = [...table.tBodies[0].rows]
let state = { key: null, dir: "none" }
const get = (row, key) => { const cell = row.querySelector(".col-" + key); return key === "amount" ? (cell.dataset.value === "" ? null : +cell.dataset.value) : cell.textContent.trim() }
for (const th of table.tHead.rows[0].cells) th.querySelector(".sort")?.addEventListener("click", () => {
  const key = th.className.match(/col-(\\w+)/)[1]
  state = { key, dir: NEXT[state.key === key ? state.dir : "none"] }
  for (const h of table.tHead.rows[0].cells) h.removeAttribute("aria-sort")
  if (state.dir !== "none") th.setAttribute("aria-sort", state.dir)
  glide(table.tBodies[0], () => table.tBodies[0].append(...sortRows(original, state, get)))
})
function render(rows) { table.tBodies[0].replaceChildren(...rows) }
function showError(message) { const row = table.tBodies[0].insertRow(0); row.className = "error"; row.innerHTML = '<td colspan="4">' + message + ' <button>Retry</button></td>' }
${refresh}
followFocus(card, table, wrap)
table.addEventListener("keydown", (e) => { // stands in for createGridFocus: Down moves to the same column, one row down
  const cell = e.target.closest("td"), row = cell?.parentElement.nextElementSibling
  if (e.key === "ArrowDown" && row) { e.preventDefault(); row.cells[cell.cellIndex].focus() }
})
resizable(table, { save: () => { window.saved = (window.saved ?? 0) + 1 } })
</script></body></html>`

const widths = (p) => p.evaluate(() => [...document.querySelectorAll(".data thead th")].map((th) => Math.round(th.getBoundingClientRect().width * 10) / 10))
let p
const frame = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

await inBoth(async ({ browser, ok, name }) => {
  const viewport = { width: 900, height: 700 }

  // ---- Columns that hold still ----
  p = await open(browser, { "/": page({ n: 0 }) }, "/", { viewport })
  const empty = await widths(p)
  await p.evaluate((html) => document.querySelector(".data tbody").innerHTML = html, rows(40))
  const full = await widths(p)
  await p.click(".col-amount .sort"); await p.waitForTimeout(400)
  const sorted = await widths(p)
  ok(empty.join() === full.join() && full.join() === sorted.join(), `the columns don't move: empty, with rows, sorted (${empty} / ${full} / ${sorted})`)
  ok(full[0] === 44 && full[2] === 120 && full[3] === 140 && Math.abs(full[1] - (852 - 304)) < 1, `the name takes what the others leave (${full})`)
  await p.evaluate(() => document.documentElement.style.fontSize = "24px")
  const larger = await widths(p)
  ok(larger[2] === 180 && larger[3] === 210 && larger[0] === 44, `widths in rem follow the text size people set (${larger})`)
  await p.evaluate(() => document.documentElement.style.fontSize = "")
  const cut = await p.evaluate(() => { const s = [...document.querySelectorAll(".cut")].find((e) => e.textContent.startsWith("Bluebird")); return { cut: s.scrollWidth > s.clientWidth, ellipsis: getComputedStyle(s).textOverflow } })
  ok(cut.cut && cut.ellipsis === "ellipsis", "a long name ends in an ellipsis instead of widening its column")
  await p.context().close()

  // A column that leaves at a narrower width takes its width with it, when its <col> has its class
  const hide = "@container rows (max-width: 700px) { .col-due { display: none; } } .table-card { container: rows / inline-size; }"
  p = await open(browser, { "/": page({ extra: hide }) }, "/", { viewport: { width: 600, height: 700 } })
  const narrowed = await p.evaluate(() => ({ th: [...document.querySelectorAll(".data thead th")].map((th) => Math.round(th.getBoundingClientRect().width)), table: Math.round(document.querySelector(".data").getBoundingClientRect().width), wrap: document.querySelector(".table-wrap").clientWidth }))
  ok(narrowed.th[2] === 0 && narrowed.table === narrowed.wrap && narrowed.th[1] === narrowed.wrap - 184, `hidden with its <col>, the column leaves no gap and the name grows (${narrowed.th}, table ${narrowed.table} of ${narrowed.wrap})`)
  await p.context().close()
  p = await open(browser, { "/": page({ extra: hide }).replace(/<col class="col-due"/, '<col class="x"') }, "/", { viewport: { width: 600, height: 700 } })
  const gap = await p.evaluate(() => [...document.querySelectorAll(".data thead th")].map((th) => Math.round(th.getBoundingClientRect().width)))
  ok(gap[1] < narrowed.th[1] - 60, `without the class on its <col>, the hidden column still takes its 120px from the name (${gap})`)
  await p.context().close()

  // ---- A header that stays ----
  for (const [style, sticks, what] of [["overflow-x: auto", false, "overflow-x: auto on the wrapper"], ["overflow: hidden", false, "overflow: hidden"], ["overflow: clip", true, "overflow: clip"], ["", true, "a wrapper that doesn't scroll"]]) {
    p = await open(browser, { "/": page({ wrapStyle: style }) }, "/", { viewport })
    await p.evaluate(() => scrollTo(0, 600)); await frame()
    const top = await p.evaluate(() => Math.round(document.querySelector(".data thead").getBoundingClientRect().top))
    ok((top === 56) === sticks, `${what}: the header ${sticks ? "sticks under the bar" : "leaves with the page"} (${top})`)
    await p.context().close()
  }
  p = await open(browser, { "/": page() }, "/", { viewport })
  await frame()
  ok(await p.evaluate(() => !wrap.hasAttribute("data-wide")), "a table that fits: the wrapper isn't marked wide")
  const shadow = []
  for (const y of [100, 200, 206, 212, 400]) {
    await p.evaluate((y) => scrollTo(0, y), y); await frame()
    shadow.push(await p.evaluate(() => [Math.round(document.querySelector(".data thead").getBoundingClientRect().top), +(+getComputedStyle(document.querySelector(".data th"), "::after").opacity).toFixed(2)]))
  }
  ok(shadow[0][1] === 0 && shadow[1][0] === 56 && shadow[1][1] === 0, `no shadow at rest, nor at the moment it sticks (${JSON.stringify(shadow.slice(0, 2))})`)
  ok(shadow[2][1] === 0.5 && shadow[3][1] === 1 && shadow[4][1] === 1, `the shadow appears over the first 12px once rows pass under it (${JSON.stringify(shadow.slice(2))})`)
  ok(await p.evaluate(() => /^oklch\(0 0 none \/ 0\)/.test(getComputedStyle(document.querySelector("tbody .col-name")).boxShadow)), "the pinned column has no edge while nothing scrolls sideways")
  // Wider than its frame: the wrapper scrolls sideways, the name keeps its place and gets its edge
  await p.evaluate(() => { scrollTo(0, 0); document.querySelector("col.col-due").style.width = "900px" })
  await p.waitForTimeout(150)
  await p.evaluate(() => scrollTo(0, 400)); await frame()
  const wideState = await p.evaluate(() => ({ wide: wrap.hasAttribute("data-wide"), overflow: getComputedStyle(wrap).overflowX, shadow: getComputedStyle(document.querySelector(".data th"), "::after").opacity }))
  ok(wideState.wide && wideState.overflow === "auto" && wideState.shadow === "0", `wider than its wrapper: marked wide, scrolls sideways, no header shadow (${JSON.stringify(wideState)})`)
  await p.evaluate(() => scrollTo(0, 0)); await frame()
  const edge = []
  for (const x of [0, 6, 40]) { await p.evaluate((x) => wrap.scrollLeft = x, x); await frame(); edge.push(await p.evaluate(() => getComputedStyle(document.querySelector("tbody .col-name")).boxShadow)) }
  const headLine = await p.evaluate(() => getComputedStyle(document.querySelector("th.col-name")).boxShadow)
  const pinned = await p.evaluate(() => ["th.col-name", "tbody .col-name", "th.col-select"].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left - wrap.getBoundingClientRect().left)))
  ok(pinned[0] === 44 && pinned[1] === 44 && pinned[2] === 0, `scrolled 40px sideways, the name and the box stay put, in the header too (${pinned})`)
  ok(/^rgb\(221, 221, 221\) 0px -1px 0px 0px inset, oklch\(0\.89\d* [\d.e-]+ none\) -1px 0px 0px 0px inset/.test(headLine), `the pinned header keeps its bottom line under the edge (${headLine})`)
  ok(/^oklch\(0 0 none \/ 0\) -1px/.test(edge[0]) && /^oklch\(0\.89\d* [\d.e-]+ none \/ 0\.5\) -1px/.test(edge[1]) && /^oklch\(0\.89\d* [\d.e-]+ none\) -1px 0px 0px 0px inset/.test(edge[2]), `the pinned edge comes over the first 12px of sideways scroll (${edge.map((e) => e.slice(0, 40)).join(" | ")})`)
  await p.context().close()

  // ---- Sorting ----
  p = await open(browser, { "/": page({ n: 8 }) }, "/", { viewport })
  const order = (key) => p.evaluate((key) => [...table.tBodies[0].rows].map((r) => get(r, key)), key)
  const arrow = (col) => p.evaluate((col) => { const a = document.querySelector(`th.${col} .arrow`), s = getComputedStyle(a); return { opacity: +(+s.opacity).toFixed(2), rotate: s.rotate, sort: document.querySelector(`th.${col}`).getAttribute("aria-sort"), others: [...document.querySelectorAll("th[aria-sort]")].length, label: Math.round(document.querySelector(`th.${col} .label`).getBoundingClientRect().left) } }, col)
  const rest = await arrow("col-amount")
  ok(rest.opacity === 0 && rest.sort === null, "unsorted: no arrow, no aria-sort")
  await p.hover("th.col-amount .sort"); await p.waitForTimeout(250)
  ok((await arrow("col-amount")).opacity === 0.4, "hovering an unsorted header shows its arrow faintly")
  await p.click("th.col-amount .sort"); await p.waitForTimeout(400)
  const asc = await arrow("col-amount")
  ok(asc.sort === "ascending" && asc.others === 1 && asc.opacity === 1 && (asc.rotate === "none" || asc.rotate === "0deg"), `first press: ascending, arrow up, aria-sort on that header only (${JSON.stringify(asc)})`)
  ok(asc.label === rest.label, `the label doesn't move when the arrow shows (${rest.label} → ${asc.label})`)
  ok((await order("amount")).join() === "77,980.5,2200,4300,4300,12850,150000,", `amounts by value, the empty one last (${await order("amount")})`)
  await p.click("th.col-amount .sort"); await p.waitForTimeout(100)
  const turning = await arrow("col-amount")
  await p.waitForTimeout(300)
  const desc = await arrow("col-amount")
  ok(desc.sort === "descending" && desc.rotate === "180deg" && turning.rotate !== "180deg" && turning.rotate !== "0deg", `second press: descending, the arrow turns rather than swapping (${turning.rotate} midway, then ${desc.rotate})`)
  ok((await order("amount")).join() === "150000,12850,4300,4300,2200,980.5,77,", "descending, the empty one still last")
  const ties = await p.evaluate(() => [...table.tBodies[0].rows].filter((r) => get(r, "amount") === 4300).map((r) => r.dataset.id).join())
  ok(ties === "3,4", `equal values keep their order (${ties})`)
  await p.mouse.move(5, 5); await p.focus("th.col-amount .sort"); await p.keyboard.press("Enter"); await p.waitForTimeout(80)
  const leaving = await arrow("col-amount")
  await p.waitForTimeout(300)
  const none = await arrow("col-amount")
  ok(leaving.rotate === "180deg" && leaving.opacity < 1 && none.opacity === 0 && (none.rotate === "none" || none.rotate === "0deg") && none.sort === null, `third press from the keys: the arrow fades out first, then turns back hidden (${JSON.stringify([leaving.rotate, leaving.opacity, none.rotate])})`)
  ok((await p.evaluate(() => [...table.tBodies[0].rows].map((r) => r.dataset.id).join())) === "0,1,2,3,4,5,6,7", "back to the order the rows came in")
  await p.click("th.col-amount .sort"); await p.click("th.col-amount .sort"); await p.waitForTimeout(400)
  await p.click("th.col-amount .sort"); await p.waitForTimeout(100)
  const dimming = await arrow("col-amount")
  await p.waitForTimeout(300)
  const hint = await arrow("col-amount")
  const deg = (r) => r === "none" ? 0 : parseFloat(r)
  ok(deg(dimming.rotate) > 0 && deg(dimming.rotate) < 180 && (hint.rotate === "none" || hint.rotate === "0deg") && hint.opacity === 0.4, `third press under the pointer: it turns back up as it dims to the hint (${dimming.rotate} midway, then ${hint.rotate} at ${hint.opacity})`)
  await p.click("th.col-amount .sort"); await p.waitForTimeout(300)
  await p.mouse.move(5, 5); await p.focus("th.col-amount .sort"); await p.keyboard.press("Enter"); await p.keyboard.press("Enter"); await p.waitForTimeout(300)
  await p.click("th.col-name .sort"); await p.waitForTimeout(400)
  const names = await order("name")
  ok(names.indexOf("Item 9") === names.indexOf("Item 10") - 1, `"Item 9" comes before "Item 10" (${names})`)
  const numHead = await p.evaluate(() => { const b = document.querySelector("th.col-amount .sort"); return b.querySelector(".arrow").getBoundingClientRect().left < b.querySelector(".label").getBoundingClientRect().left })
  ok(numHead, "in a column of numbers the arrow comes before the label")
  await p.context().close()

  // The rows slide: halfway at 140ms, the furthest on top, rows from off screen fade in, rows ending off screen don't animate
  p = await open(browser, { "/": page({ n: 40 }) }, "/", { viewport: { width: 900, height: 500 } })
  await p.evaluate(() => scrollTo(0, 200))
  const slid = await p.evaluate(async () => {
    const before = new Map([...table.tBodies[0].rows].map((r) => [r.dataset.id, r.getBoundingClientRect().top]))
    document.querySelector("th.col-amount .sort").click()
    const anims = document.getAnimations().filter((a) => a.effect.target.closest?.("tbody"))
    anims.forEach((a) => a.pause())
    const moves = anims.filter((a) => a.effect.getKeyframes()[0].translate), fades = anims.filter((a) => a.effect.getKeyframes()[0].opacity !== undefined)
    const timing = moves[0]?.effect.getTiming()
    const row = moves.map((a) => a.effect.target).sort((a, b) => Math.abs(before.get(b.dataset.id) - b.getBoundingClientRect().top) - Math.abs(before.get(a.dataset.id) - a.getBoundingClientRect().top))[0]
    moves.forEach((a) => a.currentTime = 140)
    const half = row.getBoundingClientRect().top, end = (() => { const t = row.style.translate; return null })()
    const target = { from: before.get(row.dataset.id), now: half }
    moves.forEach((a) => a.finish())
    const landed = row.getBoundingClientRect().top
    const top = Math.max(...moves.map((a) => +a.effect.target.style.zIndex || 0))
    const offscreen = [...table.tBodies[0].rows].filter((r) => { const b = r.getBoundingClientRect(); return b.top > innerHeight || b.bottom < 0 })
    return { moves: moves.length, fades: fades.length, duration: timing?.duration, easing: timing?.easing, from: target.from, half: target.now, landed, furthestOnTop: +row.style.zIndex === top || row.style.zIndex === "", offscreenAnimated: offscreen.some((r) => r.getAnimations().length) }
  })
  ok(slid.moves > 3 && slid.duration === 280 && /0\.65, 0, 0\.25, 1/.test(slid.easing), `the visible rows slide, 280ms on the in-out curve (${slid.moves} rows, ${slid.duration}ms)`)
  const ratio = (slid.half - slid.landed) / (slid.from - slid.landed)
  ok(ratio > 0.3 && ratio < 0.7, `at 140ms a row is about halfway (${ratio.toFixed(2)} of the way left)`)
  ok(slid.fades > 0, `rows that come from off screen fade in where they land (${slid.fades})`)
  ok(!slid.offscreenAnimated, "rows that end off screen don't animate")
  await p.evaluate(() => scrollTo(0, 900)); await frame()
  const covered = await p.evaluate(() => {
    document.querySelector("th.col-name .sort").click()
    const anims = document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && a.effect.target.closest?.("tbody") && a.effect.getKeyframes().some((k) => k.translate))
    anims.forEach((a) => a.pause())
    const head = table.tHead.getBoundingClientRect(), x = head.left + 300, y = head.top + head.height / 2
    let under = 0, maxZ = 0, leaks = 0
    for (let t = 0; t <= 280; t += 10) {
      anims.forEach((a) => a.currentTime = t)
      for (const a of anims) {
        const b = a.effect.target.getBoundingClientRect()
        if (b.top < y && b.bottom > y) { under++; maxZ = Math.max(maxZ, +a.effect.target.style.zIndex || 0) }
      }
      if (!document.elementFromPoint(x, y)?.closest("thead")) leaks++
    }
    anims.forEach((a) => a.finish())
    return { moving: anims.length, under, maxZ, leaks }
  })
  ok(covered.under > 0 && covered.maxZ > 2 && covered.leaks === 0, `a row sliding under the sticky header stays under it, whatever its z-index (${JSON.stringify(covered)})`)
  const z = await p.evaluate(() => getComputedStyle(table.tBodies[0].rows[0]).position)
  ok(z === "relative", "rows are positioned, so the one travelling furthest can draw on top")
  await p.context().close()
  p = await open(browser, { "/": page({ n: 20 }) }, "/", { viewport, reducedMotion: "reduce" })
  const still = await p.evaluate(() => { document.querySelector("th.col-amount .sort").click(); return document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && a.effect.target.closest?.("tbody")).map((a) => a.constructor.name + ":" + (a.transitionProperty ?? a.animationName ?? "")) })
  ok(still.length === 0, `with reduced motion the rows reorder without moving (${still})`)
  await p.context().close()

  // ---- Refreshing without losing the rows ----
  p = await open(browser, { "/": page({ n: 10 }) }, "/", { viewport })
  const t = await p.evaluate(async () => {
    const log = []
    const slow = (ms, fail) => () => new Promise((res, rej) => setTimeout(() => fail ? rej(new Error("x")) : res([...table.tBodies[0].rows].slice(0, 5)), ms))
    const t0 = performance.now(), job = refresh(slow(700))
    log.push({ at: 0, busy: table.getAttribute("aria-busy"), loading: table.hasAttribute("data-loading"), rows: table.tBodies[0].rows.length })
    await new Promise((r) => setTimeout(r, 200)); log.push({ at: 200, loading: table.hasAttribute("data-loading"), rows: table.tBodies[0].rows.length })
    await new Promise((r) => setTimeout(r, 200)); log.push({ at: 400, loading: table.hasAttribute("data-loading"), line: getComputedStyle(document.querySelector(".data th"), "::before").height })
    await job
    let gone = null
    while (performance.now() - t0 < 2000) { await new Promise((r) => requestAnimationFrame(r)); if (!table.hasAttribute("data-loading")) { gone = performance.now() - t0; break } }
    log.push({ gone: Math.round(gone), busy: table.getAttribute("aria-busy"), rows: table.tBodies[0].rows.length })
    await refresh(slow(50, true))
    log.push({ error: table.tBodies[0].rows[0].className, rows: table.tBodies[0].rows.length })
    return log
  })
  ok(t[0].busy === "true" && !t[0].loading && t[0].rows === 10, "aria-busy at once, the rows stay, no line yet")
  ok(!t[1].loading && t[1].rows === 10, "still no line at 200ms")
  ok(t[2].loading && t[2].line === "2px", `a 2px line under the header after 300ms (${t[2].line})`)
  ok(t[3].gone >= 700 + 0 && t[3].gone >= 300 + 500 - 20 && t[3].busy === null && t[3].rows === 5, `the line stays at least 500ms, then the new rows (${t[3].gone}ms)`)
  ok(t[4].error === "error" && t[4].rows === 6, `a failed refresh keeps the rows, with the error above them (${t[4].rows} rows)`)
  await p.context().close()

  // ---- Editing: the editor moves nothing ----
  p = await open(browser, { "/": page({ n: 6 }) }, "/", { viewport })
  const edit = await p.evaluate(() => {
    const cell = table.tBodies[0].rows[0].querySelector(".col-amount"), value = cell.querySelector(".value")
    const text = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect() }
    const before = { right: text(value).right, row: cell.parentElement.offsetHeight, col: cell.offsetWidth, next: table.tBodies[0].rows[1].getBoundingClientRect().top }
    cell.classList.add("editing")
    const input = document.createElement("input"); input.value = value.textContent; cell.append(input)
    const c = document.createElement("canvas").getContext("2d"); c.font = getComputedStyle(input).font
    const ib = input.getBoundingClientRect(), is = getComputedStyle(input)
    const inputTextRight = ib.right - parseFloat(is.paddingRight)
    return { before, after: { row: cell.parentElement.offsetHeight, col: cell.offsetWidth, next: table.tBodies[0].rows[1].getBoundingClientRect().top }, inputTextRight, align: is.textAlign, font: is.font === getComputedStyle(cell).font, hidden: getComputedStyle(value).visibility }
  })
  ok(edit.before.row === edit.after.row && edit.before.col === edit.after.col && edit.before.next === edit.after.next, "editing moves nothing: same row height, column width, next row")
  ok(Math.abs(edit.inputTextRight - edit.before.right) < 0.5 && edit.align === "end" && edit.font, `the typed text ends where the value did (${edit.inputTextRight} vs ${edit.before.right})`)
  ok(edit.hidden === "hidden", "the value stays under the editor, hidden")
  await p.context().close()

  // ---- One ring that follows the cell ----
  p = await open(browser, { "/": page({ n: 6 }) }, "/", { viewport })
  await p.click("tbody tr:nth-child(1) .col-due"); await p.waitForTimeout(200)
  ok(await p.evaluate(() => document.activeElement.matches(".col-due") && getComputedStyle(document.querySelector(".ring")).opacity === "0"), "a click puts focus in the table without the ring")
  await p.keyboard.press("ArrowDown"); await p.waitForTimeout(200)
  const at = () => p.evaluate(() => { const r = document.querySelector(".ring").getBoundingClientRect(), c = document.activeElement.closest("td, th").getBoundingClientRect(); return { dx: r.left - c.left, dy: r.top - c.top, dw: r.width - c.width, opacity: getComputedStyle(document.querySelector(".ring")).opacity } })
  const first = await at()
  ok(first.opacity === "1" && Math.abs(first.dx) < 0.5 && Math.abs(first.dy) < 0.5 && Math.abs(first.dw) < 0.5, `after a key, the ring sits on the focused cell (${JSON.stringify(first)})`)
  const mid = await p.evaluate(async () => {
    const next = table.tBodies[0].rows[2].querySelector(".col-due"), from = document.querySelector(".ring").getBoundingClientRect()
    document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)))
    const r = document.querySelector(".ring").getBoundingClientRect(), to = next.getBoundingClientRect()
    return { t: (r.top - from.top) / (to.top - from.top) }
  })
  ok(mid.t > 0.1 && mid.t < 0.98, `it slides to the next cell rather than jumping (${mid.t.toFixed(2)} of the way at ~60ms)`)
  await p.waitForTimeout(200)
  const settled = await at()
  ok(Math.abs(settled.dy) < 0.5 && Math.abs(settled.dx) < 0.5, "and lands on it")
  await p.context().close()

  // ---- Density ----
  p = await open(browser, { "/": page({ n: 40 }) }, "/", { viewport })
  await p.evaluate(() => scrollTo(0, 800)); await frame()
  const d = await p.evaluate(async () => {
    const below = table.tHead.getBoundingClientRect().bottom
    const row = [...table.tBodies[0].rows].find((r) => r.getBoundingClientRect().bottom > below), y = row.getBoundingClientRect().top
    setDensity(table, "comfortable")
    const tops = [], heights = []
    const t0 = performance.now()
    while (performance.now() - t0 < 400) { await new Promise((r) => requestAnimationFrame(r)); tops.push(row.getBoundingClientRect().top - y); heights.push(row.getBoundingClientRect().height) }
    const calls = { n: 0 }, real = window.scrollBy
    window.scrollBy = (...a) => { calls.n++; return real.apply(window, a) }
    await new Promise((r) => setTimeout(r, 300))
    window.scrollBy = real
    return { after: calls.n, drift: Math.max(...tops.map(Math.abs)), heights: [...new Set(heights.map((h) => Math.round(h)))], last: Math.round(heights.at(-1)) }
  })
  ok(d.last === 48, `comfortable rows are 48px (${d.last})`)
  ok(d.heights.length > 3, `the height eases through steps rather than snapping (${d.heights.join(", ")})`)
  ok(d.drift < 1.5, `the row being read holds its place (${d.drift.toFixed(2)}px at most)`)
  ok(d.after === 0, `and the holding stops once the rows have their new height (${d.after} calls after)`)
  await p.context().close()

  // ---- Resizing columns ----
  p = await open(browser, { "/": page({ n: 8 }) }, "/", { viewport })
  const handle = await p.evaluate(() => {
    const h = document.querySelector("th.col-amount .resize").getBoundingClientRect(), th = document.querySelector("th.col-amount").getBoundingClientRect()
    const due = document.querySelector("th.col-due .resize").getBoundingClientRect()
    return { width: h.width, centred: Math.abs((h.left + h.width / 2) - th.right), overNext: document.elementFromPoint(due.right - 1, due.top + 10)?.className, nameHandle: !!document.querySelector("th.col-name .resize") }
  })
  ok(handle.width === 8 && handle.centred < 0.5, `8px, centred on the divider (${handle.width}, ${handle.centred})`)
  ok(handle.overNext === "resize", `its half over the next header still takes the pointer (${handle.overNext})`)
  const sizes = () => p.evaluate(() => ({ name: Math.round(document.querySelector("th.col-name").getBoundingClientRect().width), due: Math.round(document.querySelector("th.col-due").getBoundingClientRect().width), amount: Math.round(document.querySelector("th.col-amount").getBoundingClientRect().width), table: Math.round(table.getBoundingClientRect().width), wrap: wrap.clientWidth, wide: wrap.hasAttribute("data-wide") }))
  const s0 = await sizes()
  const drag = async (sel, dx) => { const b = await p.locator(sel).boundingBox(); await p.mouse.move(b.x + 4, b.y + 10); await p.mouse.down(); await p.mouse.move(b.x + 4 + dx, b.y + 10, { steps: 4 }) }
  await drag("th.col-due .resize", 100)
  const guide = await p.evaluate(() => ({ line: parseFloat(getComputedStyle(document.querySelector("th.col-due .resize"), "::before").height), table: table.offsetHeight }))
  await p.mouse.up()
  const s1 = await sizes()
  ok(guide.line === guide.table, `while dragging, a guide runs down the whole table (${guide.line} of ${guide.table})`)
  ok(s1.due === s0.due + 100 && s1.name === s0.name - 100 && s1.table === s0.table, `a column widens and the name gives way, the table keeps its width (${JSON.stringify([s0, s1])})`)
  await drag("th.col-due .resize", -1000); await p.mouse.up()
  ok((await sizes()).due === 64, `a column stops at 64px (${(await sizes()).due})`)
  await drag("th.col-amount .resize", 2000); await p.mouse.up(); await p.waitForTimeout(150)
  const s2 = await sizes()
  ok(s2.amount === 640, `and at 640px (${s2.amount})`)
  ok(s2.name === 192 && s2.table > s2.wrap && s2.wide, `past the name's minimum the table grows wider than its frame and scrolls sideways (${JSON.stringify(s2)})`)
  ok(await p.evaluate(() => !document.querySelector("th[aria-sort]")), "a press on the divider is never a sort")
  await p.dblclick("th.col-amount .resize")
  const fit = await p.evaluate(() => {
    const th = document.querySelector("th.col-amount"), widest = Math.max(...[...document.querySelectorAll(".data tr")].map((r) => { const part = r.cells[3].querySelector(".value, .sort"); if (!part) return 0; const range = document.createRange(); range.selectNodeContents(part); return range.getBoundingClientRect().width }))
    return { width: th.getBoundingClientRect().width, need: widest + 24 }
  })
  ok(Math.abs(fit.width - Math.ceil(fit.need)) <= 1, `a double-click fits the widest value, header included (${fit.width} for ${fit.need.toFixed(1)})`)
  await p.focus("th.col-amount .resize"); const k0 = (await sizes()).amount; await p.keyboard.press("ArrowRight"); const k1 = (await sizes()).amount; await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowLeft")
  ok(k1 - k0 === 8 && (await sizes()).amount === k0 - 8, `the arrow keys move it by 8px (${k0} → ${k1} → ${(await sizes()).amount})`)
  ok(await p.evaluate(() => document.querySelector("th.col-amount .resize").getAttribute("aria-valuenow")) === String((await sizes()).amount), "aria-valuenow follows")
  ok(await p.evaluate(() => window.saved >= 6), "each change is saved")
  ok(p.errors.length === 0, `no errors (${p.errors})`)
  await p.context().close()
})
