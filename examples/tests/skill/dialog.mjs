// overlays.md, "A dialog never outgrows the window": in a 360px window a long dialog stays inside it, only
// the body scrolls, its bar runs between the head and the actions, and the margins stay even (CLASSIC=1 also
// checks with classic scrollbars). The prose's claim that a percentage height has nothing to resolve against
// is checked too. scrollbars.md, "Edge fades say there is more": the fades follow the scroll, and a bar
// that ends a rounded box stops before the corner.
import { read, section, blocks, snippet, inBoth, open } from "./lib.mjs"

const dialog = section(read("references/overlays.md"), "- **A dialog never outgrows the window.**", "## Menus")
const html = blocks(dialog, "html")[0], css = blocks(dialog, "css")[0]
const fades = blocks(section(read("references/scrollbars.md"), "- **Edge fades say there is more.**", "- **With UI SDK's `web.css`**"), "css").join("\n")
// "thin-bars" is the thin bar's rules on the bar and the thumb, as the dialog section says, renamed from .panel
const bar = [...snippet("references/scrollbars.md", "## A Thin Bar on Top").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, selector]) => /scroll-area-(scrollbar|thumb)/.test(selector)).map(([rule]) => rule.trim().replaceAll(".panel", ".thin-bars")).join("\n")
const whole = snippet("references/scrollbars.md", "## A Thin Bar on Top").replaceAll(".panel", ".thin-bars") // what the old sentence led to

const lines = Array.from({ length: 30 }, (_, i) => `<p style="margin:0;padding:8px;background:#eee">Line ${i}</p>`).join("")
const fill = (id) => `<ui-dialog id="${id}"><ui-dialog-backdrop hidden></ui-dialog-backdrop>${html
  .replace("<ui-dialog-content>", '<ui-dialog-content class="dialog-content" hidden>')
  .replace("…title, description, close…", "<ui-dialog-title>Title</ui-dialog-title><ui-dialog-close><button>Close</button></ui-dialog-close>")
  .replace("<ui-scroll-area-content>…</ui-scroll-area-content>", `<ui-scroll-area-content>${lines}</ui-scroll-area-content>`)
  .replace('<div class="dialog-actions">…</div>', '<div class="dialog-actions"><button>Save</button></div>')
  .replace('class="dialog-body thin-bars"', 'class="dialog-body thin-bars" type="auto"')}</ui-dialog>`
const build = (thin) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><script type="module" src="/ui-sdk/web/web.js"></script><style>
:root { --border: #ccc; } .dialog-content { background: white; width: 400px; border-radius: 20px; }
${thin}
${css}
${fades.replaceAll(".panel", ".thin-bars")}
#percent .dialog-body > ui-scroll-area-viewport { flex: none; height: 100%; }
</style></head><body>${fill("dialog")}${fill("percent")}</body></html>`
const page = build(bar)

const measure = (p, id) => p.evaluate((id) => {
  const c = document.querySelector(`#${id} .dialog-content`), r = c.getBoundingClientRect()
  const head = c.querySelector(".dialog-head").getBoundingClientRect(), acts = c.querySelector(".dialog-actions").getBoundingClientRect()
  const body = c.querySelector(".dialog-body").getBoundingClientRect(), vp = c.querySelector("ui-scroll-area-viewport"), first = c.querySelector("p").getBoundingClientRect()
  const thumb = c.querySelector("ui-scroll-area-scrollbar").getBoundingClientRect(), cs = getComputedStyle(vp)
  const px = (v) => Math.min(...[...v.matchAll(/(-?[\d.]+)px/g)].map((m) => +m[1]))
  return { fits: r.top >= 15 && r.bottom <= innerHeight - 15, between: body.top >= head.bottom - 0.5 && body.bottom <= acts.top + 0.5,
    bar: thumb.height > 0 ? thumb.top >= head.bottom - 0.5 && thumb.bottom <= acts.top + 0.5 : true,
    scrolls: vp.scrollHeight > vp.clientHeight + 1, margins: [first.left - r.left, r.right - first.right],
    fade: [px(cs.getPropertyValue("--fade-start")), px(cs.getPropertyValue("--fade-end"))], mask: cs.maskImage !== "none" && cs.maskImage !== "" }
}, id)

const box = `<!doctype html><html><head><script type="module" src="/ui-sdk/web/web.js"></script><style>
.box { position: fixed; inset: 40px auto auto 40px; width: 300px; height: 300px; border-radius: 20px; overflow: hidden; display: flex; flex-direction: column; background: #f4f4f5; }
.panel { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; } .panel > ui-scroll-area-viewport { flex: 1; min-height: 0; }
ui-scroll-area-scrollbar { width: 10px; background: rgb(0 0 0 / .1); }
${fades}</style></head><body><div class="box"><ui-scroll-area class="panel dialog-body" type="always"><ui-scroll-area-viewport><ui-scroll-area-content>${lines}</ui-scroll-area-content></ui-scroll-area-viewport>
<ui-scroll-area-scrollbar orientation="vertical"><ui-scroll-area-thumb></ui-scroll-area-thumb></ui-scroll-area-scrollbar></ui-scroll-area></div></body></html>`

await inBoth(async ({ browser, ok, name }) => {
  const p = await open(browser, { "/": page }, "/", { viewport: { width: 1000, height: 360 } })
  await p.waitForFunction(() => customElements.get("ui-dialog") && customElements.get("ui-scroll-area"))
  await p.evaluate(() => { document.getElementById("dialog").open = true }); await p.waitForTimeout(400)
  const top = await measure(p, "dialog")
  ok(top.fits, "a long dialog stays 16px inside a 360px window")
  ok(top.between && top.bar, "the body and its bar run between the head and the actions")
  ok(top.scrolls, "only the body scrolls")
  ok(Math.round(top.margins[0]) === Math.round(top.margins[1]), `${name}: even margins either side of the content (${top.margins})`)
  ok(top.mask && top.fade[0] === 0 && top.fade[1] === 24, `at the top, a fade at the bottom only (${top.fade})`)
  await p.evaluate(() => { document.querySelector("#dialog ui-scroll-area-viewport").scrollTop = 12 }); await p.waitForTimeout(150)
  const started = await measure(p, "dialog")
  ok(started.fade[0] === 12, `the top fade grows from nothing as the scroll starts (${started.fade[0]})`)
  await p.evaluate(() => { const v = document.querySelector("#dialog ui-scroll-area-viewport"); v.scrollTop = v.scrollHeight }); await p.waitForTimeout(150)
  const end = await measure(p, "dialog")
  ok(end.fade[0] === 24 && end.fade[1] === 0, `at the end, a fade at the top only (${end.fade})`)
  await p.evaluate(() => { document.getElementById("dialog").open = false }); await p.waitForTimeout(400)
  await p.evaluate(() => { document.getElementById("percent").open = true }); await p.waitForTimeout(400)
  ok(!(await measure(p, "percent")).scrolls, "with height: 100% instead, the viewport has nothing to resolve against and doesn't scroll")
  ok(!p.errors.length, `no errors (${p.errors.join()})`)
  await p.context().close()

  const w = await open(browser, { "/": build(whole) }, "/", { viewport: { width: 1000, height: 360 } })
  await w.waitForFunction(() => customElements.get("ui-dialog") && customElements.get("ui-scroll-area"))
  await w.evaluate(() => { document.getElementById("dialog").open = true }); await w.waitForTimeout(400)
  const wholeBar = await measure(w, "dialog")
  ok(Math.round(wholeBar.margins[0]) !== Math.round(wholeBar.margins[1]), `with the thin bar's sizing too, the margins come out uneven, as the prose warns (${wholeBar.margins})`)
  await w.context().close()

  const b = await open(browser, { "/": box })
  await b.waitForFunction(() => customElements.get("ui-scroll-area")); await b.waitForTimeout(300)
  const corner = await b.evaluate(() => Math.round(document.querySelector(".box").getBoundingClientRect().bottom - document.querySelector("ui-scroll-area-scrollbar").getBoundingClientRect().bottom))
  ok(corner === 20, `a bar that ends a rounded box stops its radius before the corner (${corner}px)`)
  await b.context().close()
}, { classic: true })
