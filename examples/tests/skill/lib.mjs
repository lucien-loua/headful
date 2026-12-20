// Shared by the skill's snippet tests: each one reads a snippet from the skill's markdown, as written,
// builds a page around it and checks in Chromium and WebKit that it does what the prose says.
// Pages are served on http://skill.test/ by Playwright itself: no file is written and no server runs.

import { chromium, webkit } from "playwright"
import { readFileSync, existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join, extname } from "node:path"

const here = dirname(fileURLToPath(import.meta.url))
export const examples = join(here, "../..")
export const skill = join(examples, "../skills/craft")
export const origin = "http://skill.test"

/** The text of a file in the skill, such as "references/surfaces.md" or "SKILL.md". */
export const read = (file) => readFileSync(join(skill, file), "utf8")

/** The part of `text` from `start` up to `end` (or to the end). Throws when a marker is missing, so a
    renamed heading fails the test instead of testing nothing. */
export function section(text, start, end) {
  const i = text.indexOf(start)
  if (i < 0) throw new Error(`Not in the skill any more: ${start}`)
  const j = end ? text.indexOf(end, i + start.length) : text.length
  if (j < 0) throw new Error(`Not in the skill any more: ${end}`)
  return text.slice(i, j)
}

/** Every fenced block of `lang` in `text`, with a list item's two-space indent removed. */
export function blocks(text, lang) {
  return [...text.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) =>
    m[1].split("\n").map((l) => (l.startsWith("  ") ? l.slice(2) : l)).join("\n"))
}

/** The first block of `lang` after `anchor` in `file`. */
export function snippet(file, anchor, lang = "css") {
  const found = blocks(section(read(file), anchor), lang)[0]
  if (!found) throw new Error(`No ${lang} block after: ${anchor}`)
  return found
}

const types = { ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".html": "text/html", ".json": "application/json" }
const files = {
  "/ui-sdk/web/": join(examples, "node_modules/@ui-sdk/web/browser/"),
  "/ui-sdk/core/": join(examples, "node_modules/@ui-sdk/core/dist/"),
  "/pictures/": join(examples, "public/pictures/"),
}

/** Serves `pages` ({ "/path": html }) on skill.test in this context, with UI SDK and the examples' pictures. */
export async function serve(context, pages) {
  await context.route(`${origin}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path in pages) return route.fulfill({ contentType: "text/html", body: pages[path] })
    for (const [prefix, dir] of Object.entries(files)) {
      if (!path.startsWith(prefix)) continue
      const file = join(dir, path.slice(prefix.length))
      if (existsSync(file)) return route.fulfill({ contentType: types[extname(file)] ?? "application/octet-stream", body: readFileSync(file) })
    }
    // A page that pushes an address of its own (a story's URL) still loads the same page on reload
    if (pages["*"]) return route.fulfill({ contentType: "text/html", body: pages["*"] })
    return route.fulfill({ status: 404, body: "" })
  })
}

// Classic scrollbars need a real window: Chromium headed, off screen
const classic = { headless: false, args: ["--disable-features=OverlayScrollbar", "--window-position=-2400,0"] }

/** Runs `fn({ browser, name, ok })` in Chromium then WebKit, prints each engine's count and FAIL lines.
    With `classic: true` and CLASSIC=1 in the environment, also in Chromium with classic scrollbars. */
export async function inBoth(fn, { engines = ["chromium", "webkit"], classic: withClassic = false } = {}) {
  const types = { chromium, webkit, "chromium classic": chromium }
  if (withClassic && process.env.CLASSIC) engines = [...engines, "chromium classic"]
  for (const name of engines) {
    const browser = await types[name].launch(name.endsWith("classic") ? classic : {})
    let pass = 0, fail = 0
    const ok = (condition, message) => { condition ? pass++ : fail++; if (!condition) console.log("FAIL", name, message) }
    try { await fn({ browser, name, ok }) }
    catch (error) { fail++; console.log("FAIL", name, "threw:", error.message.split("\n")[0]) }
    console.log(name, `${pass}/${pass + fail}`)
    await browser.close()
  }
}

/** A new page in its own context, serving `pages`, already at `path`. */
export async function open(browser, pages, path = "/", options = {}) {
  const context = await browser.newContext(options)
  await serve(context, pages)
  const page = await context.newPage()
  page.errors = []
  page.on("pageerror", (e) => page.errors.push(e.message))
  await page.goto(origin + path)
  return page
}
