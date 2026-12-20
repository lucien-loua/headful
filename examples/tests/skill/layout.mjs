// layout-and-theme.md: the spacing scale, one content edge, one container for the site, grouped lists,
// the console check for padding under the gap, and what the page hides staying hidden.
import { blocks, section, read, inBoth, open } from "./lib.mjs"

const md = read("references/layout-and-theme.md")
const space = section(md, "### From the inside out", "### A line belongs")
const css = blocks(space, "css")
const pick = (text) => { const b = css.find((c) => c.includes(text)); if (!b) throw new Error(`layout-and-theme.md: no block with ${text}`); return b }
const tokens = pick("--spacing: 0.25rem"), topbar = pick(".topbar {"), site = pick("--page-max: 1120px"), hidden = pick("[hidden]:not("), totals = pick(".totals {")
const check = blocks(space, "js").find((b) => b.includes("padding under the gap"))
const group = section(md, "### A line belongs", "## Hierarchy")
const [groupHtml] = blocks(group, "html"), [groupCss] = blocks(group, "css")

const theme = `:root{color-scheme:light dark;--muted:light-dark(oklch(0.962 0 0),oklch(0.3 0 0));--foreground:light-dark(#111,#eee);--muted-foreground:light-dark(oklch(0.5 0.01 260),oklch(0.72 0.01 260))}
*{box-sizing:border-box} body{margin:0;font:16px/1.4 system-ui;color:var(--foreground);background:light-dark(#fff,oklch(0.2 0 0))}`
const head = (style) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${theme}\n${style}</style></head>`
const bar = `<header class="topbar"><a class="back" href="#"><svg id="chev" width="16" height="16" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>All examples</a><button class="icon-button" aria-label="Theme"><svg id="icon" width="18" height="18"><rect width="18" height="18"/></svg></button></header>`
const barCss = `.topbar{display:flex;justify-content:space-between;align-items:center;height:56px} .back{display:inline-flex;align-items:center;gap:6px;min-height:40px} .icon-button{display:grid;place-items:center;width:40px;height:40px;padding:0;border:0}`

const spacePage = head(`${tokens}\n${topbar}\n${barCss}\n:root{--page-max:1120px} main{width:min(var(--page-max),100%);margin-inline:auto;padding-inline:var(--page-margin)}
${totals}\n${groupCss}\n.bad{display:flex;gap:8px;padding:4px;background:#eee} .good{display:flex;gap:8px;padding:16px;background:#eee}`) + `<body>${bar}
<main><h1 id="h">Heading</h1><dl class="totals"><div>A</div><div>B</div><div>C</div></dl>${groupHtml}
<div class="bad" id="bad"><span>a</span><span>b</span></div><div class="good" id="good"><span>a</span><span>b</span></div></main></body></html>`

// Two pages of one site: a narrow form and an article, each in the site's container
const sitePage = (inner) => head(`${site}\n${topbar}\n${barCss}\nh1{margin:0}`) + `<body>${bar}<main class="page">${inner}</main></body></html>`
const siteA = sitePage('<div class="settings"><h1>Settings</h1><div class="card" style="height:40px;background:#eee"></div></div>')
const siteB = sitePage('<article class="prose"><h1>Stories</h1><p>A paragraph long enough to show where the lines stop, written out so it runs past sixty-five characters of text on a wide screen and wraps.</p></article>')

const hiddenPage = head(`.order{display:grid} .toolbar{display:grid} .toolbar>*{grid-area:1/1;display:flex;height:40px}\n${hidden}`) + `<body>
<form class="order" hidden id="a">order</form><div class="order" id="b">shown</div>
<div class="toolbar" id="t"><div hidden id="c">filters</div><div id="d">bulk</div></div><div hidden="until-found" id="e" style="height:30px">found</div></body></html>`

await inBoth(async ({ browser, ok }) => {
  for (const [w, margin, sectionGap] of [[375, 16, 32], [700, 24, 48], [1100, 32, 48], [1440, 32, 48]]) {
    const p = await open(browser, { "/": spacePage }, "/", { viewport: { width: w, height: 800 } })
    const r = await p.evaluate(() => {
      const px = (v) => { const d = document.createElement("div"); d.style.width = `var(${v})`; document.body.append(d); const x = d.getBoundingClientRect().width; d.remove(); return x }
      const main = document.querySelector("main"), ms = getComputedStyle(main), mr = main.getBoundingClientRect()
      const left = mr.left + parseFloat(ms.paddingLeft), right = mr.right - parseFloat(ms.paddingRight)
      const totals = [...document.querySelectorAll(".totals > *")].map((e) => e.getBoundingClientRect())
      const g = document.querySelector(".group"), rows = [...g.children], gr = g.getBoundingClientRect(), sep = getComputedStyle(rows[1], "::before")
      const at = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().left }
      return { margin: px("--page-margin"), section: px("--gap-section"), group: px("--gap-group"), pad: px("--pad-box"),
        chev: document.getElementById("chev").getBoundingClientRect().left, icon: document.getElementById("icon").getBoundingClientRect().right, h: at(document.getElementById("h")), left, right,
        totalsRows: new Set(totals.map((t) => Math.round(t.top))).size, totalsCols: new Set(totals.map((t) => Math.round(t.left))).size,
        sepW: parseFloat(sep.width), groupW: gr.width, firstLine: getComputedStyle(rows[0], "::before").content, labelX: at(document.querySelector(".group-label")), rowX: at(rows[0].firstElementChild) }
    })
    ok(r.margin === margin && r.section === sectionGap && r.group === 8 && r.pad === 16, `${w}: margin ${r.margin} (want ${margin}), section ${r.section} (want ${sectionGap}), 8 and 16 inside`)
    ok(Math.abs(r.chev - r.left) < 1 && Math.abs(r.h - r.left) < 1, `${w}: the bar's chevron ${r.chev} and the heading ${r.h} start on the content edge ${r.left}`)
    ok(Math.abs(r.icon - r.right) < 1, `${w}: the bar's icon ends ${r.icon} on the right edge ${r.right}`)
    ok(w < 700 ? (r.totalsRows === 3 && r.totalsCols === 1) : (r.totalsRows === 1 && r.totalsCols === 3), `${w}: totals ${r.totalsRows} rows × ${r.totalsCols} columns`)
    ok(Math.abs(r.sepW - r.groupW) < 1 && r.firstLine === "none", `${w}: lines run between rows only, edge to edge (${r.sepW}/${r.groupW})`)
    ok(Math.abs(r.labelX - r.rowX) < 1, `${w}: the group's label starts where its rows' text does (${r.labelX}/${r.rowX})`)
    // The console check flags the box with 4px padding and an 8px gap, and only it
    await p.evaluate(() => { window.flagged = []; const log = console.log; console.log = (...a) => { if (a[0] === "padding under the gap") window.flagged.push(a[1].id); log(...a) } })
    await p.addScriptTag({ content: check })
    const flagged = await p.evaluate(() => [...new Set(window.flagged)])
    ok(flagged.length === 1 && flagged[0] === "bad", `${w}: the console check flags only the box with padding under its gap: ${flagged}`)
    await p.context().close()
  }

  // The group's line and fill read in both themes
  for (const scheme of ["light", "dark"]) {
    const p = await open(browser, { "/": spacePage }, "/", { colorScheme: scheme })
    const r = await p.evaluate(() => {
      const rgb = (c) => { const x = document.createElement("canvas").getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3) }
      const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
      const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
      const g = document.querySelector(".group"), fill = getComputedStyle(g).backgroundColor, line = getComputedStyle(g.children[1], "::before").backgroundColor
      return { line: ratio(line, fill), fill: ratio(fill, getComputedStyle(document.body).backgroundColor) }
    })
    ok(r.line > 1.2, `${scheme}: the line shows on the group's fill (${r.line.toFixed(2)}:1)`)
    ok(r.fill > 1.05, `${scheme}: the group's fill shows on the page (${r.fill.toFixed(2)}:1)`)
    await p.context().close()
  }

  // One container for the whole site
  for (const width of [375, 1024, 1280, 1600]) {
    const r = []
    for (const path of ["/a", "/b"]) {
      const p = await open(browser, { "/a": siteA, "/b": siteB }, path, { viewport: { width, height: 600 } })
      r.push(await p.evaluate(() => {
        const at = (el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getClientRects()[0].left }
        const page = document.querySelector(".page"), right = page.getBoundingClientRect().right - parseFloat(getComputedStyle(page).paddingRight)
        const widest = Math.max(...[...page.querySelectorAll(".card, p")].map((e) => e.getBoundingClientRect().right))
        const para = document.querySelector(".prose p"); let reading = 0, lines = 0; if (para) { const ruler = Object.assign(document.createElement("div"), { style: "width:65ch" }); para.parentElement.append(ruler); reading = ruler.getBoundingClientRect().width; ruler.remove(); lines = para.getBoundingClientRect().width }
        return { bar: parseFloat(getComputedStyle(document.querySelector(".topbar")).paddingLeft), h1: at(document.querySelector("h1")), icon: document.getElementById("icon").getBoundingClientRect().right, right, widest, reading, lines }
      }))
      await p.context().close()
    }
    ok(r.every((x) => Math.abs(x.bar - x.h1) < 0.5), `${width}: each page's heading starts on the bar's edge ${JSON.stringify(r.map((x) => [x.bar, x.h1]))}`)
    ok(r[0].bar === r[1].bar && r[0].icon === r[1].icon, `${width}: the bar is the same on both pages`)
    ok(Math.abs(r[0].widest - r[0].right) < 1, `${width}: the form's card runs to the container's right edge`)
    ok(r[1].lines <= r[1].reading + 0.5, `${width}: the article's lines stop at 65ch (${Math.round(r[1].lines)} ≤ ${Math.round(r[1].reading)})`)
  }

  // What the page hides stays hidden
  const p = await open(browser, { "/": hiddenPage })
  const h = await p.evaluate(() => Object.fromEntries(["a", "b", "c", "d", "e", "t"].map((id) => { const e = document.getElementById(id), cs = getComputedStyle(e); return [id, `${cs.display}/${cs.visibility}/${Math.round(e.getBoundingClientRect().height)}`] })))
  ok(h.a.startsWith("none"), `a hidden form whose class sets display: grid isn't displayed (${h.a})`)
  ok(h.b.startsWith("grid"), "the class still applies when shown")
  ok(h.c === "flex/hidden/40" && h.t.endsWith("/40"), `a toolbar's hidden row keeps its space with its own !important (${h.c})`)
  ok(h.d.startsWith("flex"), "its sibling shows")
  ok(!h.e.startsWith("none"), "hidden=until-found is left to the browser")
  await p.context().close()
})
