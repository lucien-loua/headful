// surfaces.md, "What sits in a corner": a card's action, a footer's button, a description beside the action,
// a small button in a slim bar, and a switch, radio or checkbox at the end of a row.
import { blocks, section, read, inBoth, open } from "./lib.mjs"

const corner = section(read("references/surfaces.md"), "### What sits in a corner", "\n## ")
const css = blocks(corner, "css")
const [cardCss, textCss] = css
const bannerCss = css.find((b) => b.includes(".banner {"))
const rowCss = css.find((b) => b.includes("--row-line"))
if (!bannerCss || !rowCss) throw new Error("surfaces.md: the banner or row snippet moved")

const base = `:root{--border:#0002;--muted-foreground:#555} body{margin:0;padding:16px;font:15px/1.5 system-ui;background:#f6f6f8}
.card{background:#fff;border-radius:14px;box-shadow:0 0 0 1px #0002}
button{height:40px;padding:0 16px;border-radius:10px;border:1px solid #0003;background:#fff;font:inherit;white-space:nowrap}`
const page = (style, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${base}\n${style}</style></head><body>${body}</body></html>`

const cardPage = page(cardCss, `
<form class="card"><div style="padding:16px">Fields</div><div class="card-foot"><button>Save changes</button></div></form>
<div style="margin-top:24px"><div class="card setting-card" role="group" aria-describedby="n"><b>Delete Northwind Studio</b><button id="act">Delete account…</button></div>
<p class="group-note" id="n">Deletes the studio, its 14 invoices and every file, for everyone in it. You have 14 days to change your mind.</p></div>`)

const describe = (id, text) => `<div class="card setting-card" id="${id}"><div class="text"><b>Delete Northwind Studio</b><small>${text}</small></div><button>Delete account…</button></div>`
const descPage = page(`${cardCss}\n${textCss}\nbody{display:grid;gap:24px}`, describe("short", "Deletes the studio and its 14 invoices.") +
  describe("long", "Deletes the studio, its 14 invoices and every file, for everyone in it. You have 14 days to change your mind, from this page."))

const rowsPage = page(`body{font:16px/1.4 system-ui} .list{background:#fff;border-radius:14px;margin-bottom:16px} small{display:block;font-size:13px;color:#666}
.switch{display:block;width:40px;height:24px;border-radius:12px;background:#2563eb} .radio,.checkbox{display:block;width:18px;height:18px;border-radius:50%;border:1.5px solid #888;box-sizing:border-box} .checkbox{border-radius:4px}
.banner{background:#fde7e9;font-size:14px} .banner button{height:auto;padding:0 12px}
${rowCss}\n${bannerCss}`, `
<div class="list"><label class="row"><span>An invoice is paid</span><span class="switch"></span></label><label class="row"><span>A weekly summary<small>Mondays at 9:00, in your time zone</small></span><span class="switch"></span></label></div>
<div class="list"><label class="row"><span>Never</span><span class="radio"></span></label><label class="row"><span>7 days after the due date<small>Then every 7 days, three times at most, and a longer line to wrap on a phone</small></span><span class="radio"></span></label><label class="row"><span>Copy me</span><span class="checkbox"></span></label></div>
<div class="banner"><p>Northwind Studio will be deleted on January 2, with its invoices and files.</p><button type="button">Keep my account</button></div>`)

const near = (a, b) => Math.abs(a - b) < 0.6

await inBoth(async ({ browser, ok }) => {
  // A card's action and a footer's button: the same distance to every edge they touch
  for (const width of [1280, 600, 375, 320]) {
    const p = await open(browser, { "/": cardPage }, "/", { viewport: { width, height: 600 } })
    const m = await p.evaluate(() => {
      const box = (el) => el.getBoundingClientRect()
      const card = box(document.querySelector(".setting-card")), btn = box(document.querySelector("#act"))
      const r = document.createRange(); r.selectNodeContents(document.querySelector(".setting-card b")); const line = r.getClientRects()[0]
      const form = box(document.querySelector("form")), save = box(document.querySelector(".card-foot button")), foot = box(document.querySelector(".card-foot"))
      const nr = document.createRange(); nr.selectNodeContents(document.querySelector(".group-note")); const note = nr.getClientRects()[0]
      return { side: btn.left > line.right, top: btn.top - card.top, right: card.right - btn.right, bottom: card.bottom - btn.bottom, left: line.left - card.left,
        mid: (line.top + line.height / 2) - (btn.top + btn.height / 2), saveR: form.right - save.right, saveB: form.bottom - save.bottom, saveT: save.top - foot.top - 1, noteL: note.left - card.left }
    })
    if (m.side) {
      ok(near(m.top, 16) && near(m.right, 16) && near(m.bottom, 16), `${width} card action 16px from each edge: ${m.top}/${m.right}/${m.bottom}`)
      ok(Math.abs(m.mid) < 1, `${width} the title centres on the action: ${m.mid}`)
    } else ok(near(m.bottom, 16), `${width} wrapped action 16px from the bottom: ${m.bottom}`)
    ok(width >= 600 ? m.side : !m.side, `${width} the action wraps only when narrow`)
    ok(near(m.left, 16) && near(m.noteL, 16), `${width} title and note share the 16px inset: ${m.left}, ${m.noteL}`)
    ok(near(m.saveR, 16) && near(m.saveB, 16) && near(m.saveT, 16), `${width} footer button 16px from the line, side and bottom: ${m.saveT}/${m.saveR}/${m.saveB}`)
    await p.context().close()
  }

  // A description beside the action: one line, or the action drops under it
  for (const width of [1280, 900, 700, 560, 480, 420, 375, 320]) {
    const p = await open(browser, { "/": descPage }, "/", { viewport: { width, height: 700 } })
    for (const id of ["short", "long"]) {
      const m = await p.evaluate((id) => {
        const card = document.getElementById(id), cr = card.getBoundingClientRect(), btn = card.querySelector("button").getBoundingClientRect()
        const small = card.querySelector("small"), t = card.querySelector(".text").getBoundingClientRect()
        const lines = Math.round(small.getBoundingClientRect().height / parseFloat(getComputedStyle(small).lineHeight))
        return { side: btn.left >= t.right - 1, lines, top: btn.top - cr.top, right: cr.right - btn.right, bottom: cr.bottom - btn.bottom, left: btn.left - cr.left }
      }, id)
      if (m.side) {
        ok(m.lines === 1, `${width} ${id}: beside the action, the description holds one line (${m.lines})`)
        ok(Math.abs(m.top - m.right) <= 2, `${width} ${id}: top ${m.top} = right ${m.right}`)
      } else ok(near(m.bottom, 16) && near(m.left, 16), `${width} ${id}: under the text, the action sits in the bottom corner: ${m.bottom}/${m.left}`)
      if (id === "long" && width <= 480) ok(!m.side, `${width} a description that would wrap puts the action under it`)
      if (id === "short" && width >= 560) ok(m.side, `${width} a short description keeps the action beside it`)
    }
    await p.context().close()
  }

  // Row controls and the slim bar
  for (const width of [1024, 640, 375]) {
    const p = await open(browser, { "/": rowsPage }, "/", { viewport: { width, height: 800 } })
    const rows = await p.evaluate(() => [...document.querySelectorAll(".row")].map((r) => {
      const rr = r.getBoundingClientRect(), c = r.lastElementChild.getBoundingClientRect(), t = r.firstElementChild
      const range = document.createRange(); range.selectNodeContents(t.firstChild); const line = range.getClientRects()[0]
      const end = Math.max(c.bottom + parseFloat(getComputedStyle(r.lastElementChild).marginBottom), t.getBoundingClientRect().bottom + parseFloat(getComputedStyle(t).marginBottom))
      return { text: t.textContent.slice(0, 16), top: c.top - rr.top, right: rr.right - c.right, bottom: rr.bottom - c.bottom, two: !!t.querySelector("small"),
        centre: Math.abs(line.top + line.height / 2 - (c.top + c.height / 2)), left: line.left - rr.left, slack: rr.bottom - end - parseFloat(getComputedStyle(r).paddingBottom) }
    }))
    for (const r of rows) {
      ok(near(r.top, 16) && near(r.right, 16), `${width} ${r.text}: the control sits 16px from the top and the side ${r.top}/${r.right}`)
      if (!r.two) ok(near(r.bottom, 16), `${width} ${r.text}: one line, 16px at the bottom too ${r.bottom}`)
      ok(r.centre <= 1, `${width} ${r.text}: the first line centres on the control ${r.centre}`)
      ok(near(r.left, 16), `${width} ${r.text}: text 16px from the side ${r.left}`)
      ok(near(r.slack, 0), `${width} ${r.text}: no space under the content ${r.slack}`)
    }
    const bn = await p.evaluate(() => {
      const bar = document.querySelector(".banner").getBoundingClientRect(), btn = document.querySelector(".banner button").getBoundingClientRect()
      const range = document.createRange(); range.selectNodeContents(document.querySelector(".banner p")); const rects = [...range.getClientRects()]
      return { top: btn.top - bar.top, right: bar.right - btn.right, bottom: bar.bottom - btn.bottom, wrapped: btn.top >= rects.at(-1).bottom, lines: new Set(rects.map((r) => Math.round(r.top))).size, left: rects[0].left - bar.left,
        radii: [getComputedStyle(document.querySelector(".banner")).borderTopLeftRadius, getComputedStyle(document.querySelector(".banner button")).borderTopLeftRadius] }
    })
    ok(near(bn.right, 8) && near(bn.bottom, 8), `${width} banner: the button 8px from the side and bottom ${bn.right}/${bn.bottom}`)
    ok(bn.wrapped || (near(bn.top, 8) && bn.lines === 1), `${width} banner: beside the text only while it holds one line ${JSON.stringify(bn)}`)
    ok(near(bn.left, 16), `${width} banner: text 16px from the side ${bn.left}`)
    ok(bn.radii[0] === "18px" && bn.radii[1] === "10px", `${width} banner: corners nest, 10 + 8 = 18 ${bn.radii}`)
    await p.context().close()
  }
})
