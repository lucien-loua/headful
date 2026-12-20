// Runs the browser suites against the built examples, then the skill's snippet tests, in Chromium and WebKit.
//   bun run test                 build, then every suite
//   node tests/run.mjs event     only the suites named (after a build)
//   node tests/run.mjs skill     only the skill's snippet tests (no build or server needed)
//   CLASSIC=1 bun run test       also with classic scrollbars, in a real (off-screen) Chromium window
// A suite fails when it exits with an error or prints a line starting with FAIL.

import { spawn } from "node:child_process"
import { existsSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const url = "http://localhost:8771/"

// name: what it checks. `engines` runs the file once per engine, passed as its first argument
const suites = {
  home: "the gallery: previews in the current theme, columns, one edge, keyboard",
  "same-top-bar": "the top bar has the same edges on every page and width",
  theming: "theme menu, saved choice, dark before UI SDK loads",
  "shadcn-tokens": "a pasted shadcn theme restyles the page in both modes",
  invoices: { about: "table, filters in the address, selection, narrow layouts, states", engines: true },
  "invoice-detail": { about: "the invoice dialog: address, title, focus, Escape", engines: true },
  shortcuts: "keyboard shortcuts and their help",
  totals: "the totals above the table",
  "dialog-height": "dialogs fit the window as it shrinks",
  "scroll-fade": "edge fades and scrollbars inside dialogs",
  groups: "grouped lists: lines between rows, label contrast",
  settings: "profile form, switches that save at once, deletion, states",
  corners: "what sits in a card's corner",
  "row-controls": "switches and radios in their row's corner, the deletion banner",
  stories: "list to article and back, Back during the opening, states",
  stepper: "the ticket quantity: one control, no press, hit area",
  event: "choosing, reserving, the ticket, cancelling, sold out, failures",
  reminders: { about: "lists, ticking, swipe to delete, adding, states", engines: true },
  wallet: { about: "a card out of the stack and back, freeze, top-up, states", engines: true },
  music: { about: "library to album, the mini player, the sheet and its bar, states", engines: true },
  // The skill's snippets, read from its markdown and run as written (tests/skill/)
  "skill/corners": "surfaces.md: card corners, footers, descriptions, row controls, banners",
  "skill/layout": "layout-and-theme.md: spacing, one container, groups, what the page hides",
  "skill/stepper": "forms-and-keyboard.md: a stepper is one control",
  "skill/select": "controls.md: a list of one choice opens over its field",
  "skill/pending": "states.md: the delayed spinner, before and after minifying",
  "skill/tables": "data.md: narrow tables; surfaces.md: icons in buttons",
  "skill/table": "data.md: widths, a header that stays, sorting, refreshing, editing, density, resizing",
  "skill/selection": "data.md: the delegated row click and the file-manager gestures",
  "skill/dialog": "overlays.md: a dialog fits the window; scrollbars.md: edge fades, corners",
  "skill/presentation": "overlays.md: a popup becomes a sheet on a phone",
  "skill/continuity": "continuity.md: a card that becomes a page, the picture in flight",
  "skill/images": "performance.md: the height attribute and height: auto",
  "skill/upgrade": "ui-sdk.md: before the parts upgrade, with UI SDK held back",
  "skill/theme": "layout-and-theme.md: dark before UI SDK, switching with transitions off",
  "skill/hairlines": "surfaces.md: one device pixel per line at 1x, 2x and 3x, what Chromium rounds, a field's edge and its states",
  "skill/audit": "scripts/audit.py: each table rule finds its mistake and is quiet once fixed",
}
const isSkill = (name) => name.startsWith("skill/")

const wanted = process.argv.slice(2).flatMap((name) => (name === "skill" ? Object.keys(suites).filter(isSkill) : [name]))
for (const name of wanted) if (!(name in suites)) { console.error(`No suite named ${name}. Suites: ${Object.keys(suites).join(", ")}, or skill for all of tests/skill/`); process.exit(2) }
const pages = wanted.length ? wanted.some((name) => !isSkill(name)) : true // the skill's tests serve their own pages
if (pages && !existsSync(join(root, "dist/index.html"))) { console.error("No build in dist/: run bun run build first, or bun run test."); process.exit(2) }
mkdirSync(join(root, "tests/shots"), { recursive: true })

const reachable = () => fetch(url).then((r) => r.ok, () => false)
let server = null
if (pages && await reachable()) console.log(`Using the server already on ${url}`)
else if (pages) {
  server = spawn(join(root, "node_modules/.bin/vite"), ["preview", "--port", "8771", "--strictPort"], { cwd: root, stdio: "ignore" })
  for (let i = 0; i < 50 && !(await reachable()); i++) await new Promise((r) => setTimeout(r, 200))
  if (!(await reachable())) { server.kill(); console.error(`vite preview didn't start on ${url}`); process.exit(2) }
}

function run(file, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [join(root, "tests", file), ...args], { cwd: root })
    let out = ""
    child.stdout.on("data", (d) => (out += d))
    child.stderr.on("data", (d) => (out += d))
    child.on("close", (code) => resolve({ code, out }))
  })
}

const failed = []
for (const [name, spec] of Object.entries(suites)) {
  if (wanted.length && !wanted.includes(name)) continue
  const runs = spec.engines ? [["chromium"], ["webkit"]] : [[]]
  for (const args of runs) {
    const label = [name, ...args].join(" ")
    const { code, out } = await run(`${name}.mjs`, args)
    const lines = out.trim().split("\n")
    const fails = lines.filter((l) => l.startsWith("FAIL"))
    const scores = lines.filter((l) => /\d+\/\d+$/.test(l)).map((l) => l.trim())
    const ok = code === 0 && fails.length === 0
    console.log(`${ok ? "pass" : "FAIL"}  ${label.padEnd(26)} ${scores.join("  ")}`)
    if (!ok) {
      failed.push(label)
      for (const l of (fails.length ? fails : lines.slice(-8))) console.log(`      ${l}`)
    }
  }
}

server?.kill()
console.log(failed.length ? `\n${failed.length} failed: ${failed.join(", ")}` : "\nEvery suite passed.")
process.exit(failed.length ? 1 : 0)
