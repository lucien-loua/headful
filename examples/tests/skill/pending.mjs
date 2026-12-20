// states.md, the button that waits: the label stays for 300ms, then the spinner, without changing the width,
// in the source and once minified the way Vite does it (Lightning CSS), which drops a nameless animation shorthand.
import { transform } from "lightningcss"
import { read, inBoth, open } from "./lib.mjs"

// The fenced block that holds this comment, whole
const md = read("references/states.md"), at = md.indexOf("/* Fast saves never show the spinner")
if (at < 0) throw new Error("states.md: the pending snippet moved")
const full = md.slice(md.lastIndexOf("```css\n", at) + 7, md.indexOf("```", at))
const min = (code) => transform({ filename: "a.css", code: Buffer.from(code), minify: true, targets: { chrome: 111 << 16, safari: 16 << 16 } }).code.toString()
const minified = min(full)
const page = (style) => `<!doctype html><style>${style}</style><div data-slot="button" id="b"><button><span data-show="idle">Save changes</span><span data-show="pending">…</span></button></div>`

await inBoth(async ({ browser, name, ok }) => {
  if (name === "chromium") {
    ok(/still-hidden/.test(minified) && /\.3s|300ms/.test(minified), `minified, the snippet keeps its 300ms delay: ${minified.match(/animation:[^;}]*/g)}`)
    ok(min("[data-pending] [data-show] { animation: 0s 300ms both; }").includes("animation:none"), "as the skill warns, a nameless shorthand minifies to animation: none")
  }
  for (const [label, style] of [["source", full], ["minified", minified]]) {
    const p = await open(browser, { "/": page(style) })
    const vis = () => p.evaluate(() => [...document.querySelectorAll("[data-show]")].map((e) => getComputedStyle(e).visibility).join(","))
    const width = () => p.evaluate(() => document.querySelector("button").getBoundingClientRect().width)
    const w0 = await width()
    ok(await vis() === "visible,hidden", `${label}: at rest, the label shows`)
    await p.evaluate(() => document.querySelector("#b").setAttribute("data-pending", "")); await p.waitForTimeout(100)
    ok(await vis() === "visible,hidden", `${label}: 100ms into the wait, still the label (${await vis()})`)
    await p.waitForTimeout(300)
    ok(await vis() === "hidden,visible", `${label}: after 300ms, the spinner (${await vis()})`)
    ok(Math.abs(await width() - w0) < 0.5, `${label}: the width never changes`)
    await p.context().close()
  }
})
