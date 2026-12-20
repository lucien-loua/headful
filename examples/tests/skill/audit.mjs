// scripts/audit.py, the table-* rules: each one finds its mistake, and says nothing once it's fixed.
// Each case is a small project (its own folder), since some facts count across every file scanned.
import { execFileSync } from "node:child_process"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const audit = join(dirname(fileURLToPath(import.meta.url)), "../../../skills/craft/scripts/audit.py")
let pass = 0, fail = 0
const ok = (c, name) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name) }

function scan(files) {
  const dir = mkdtempSync(join(tmpdir(), "audit-"))
  for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), text) }
  const out = JSON.parse(execFileSync("python3", [audit, dir, "--json"], { encoding: "utf8" }))
  rmSync(dir, { recursive: true })
  return out.findings.filter((f) => f.rule.startsWith("table-")).map((f) => `${f.rule}:${f.level}`)
}

// [what, rule:level it must report, the mistake, the same thing done right]
const cases = [
  ["a table built from divs", "table-div-roles:FIX",
    { "a.html": `<div class="data-table"><div class="row"><div class="cell">Okta</div></div></div>` },
    { "a.html": `<div class="data-table" role="table"><div class="row" role="row"><div class="cell" role="cell">Okta</div></div></div>` }],
  ["role=grid with no keys", "table-grid-keys:REVIEW",
    { "a.html": `<table role="grid"><tr><td>1</td></tr></table><style>table { table-layout: fixed }</style>` },
    { "a.html": `<table role="grid"><tr><td>1</td></tr></table><style>table { table-layout: fixed }</style><script>import { createGridFocus } from "@ui-sdk/core"</script>` }],
  ["a sortable header with no aria-sort", "table-aria-sort:FIX",
    { "a.jsx": `export const T = () => <table className="table-fixed"><thead><tr><th onClick={() => setSort("name")}>Name</th></tr></thead></table>` },
    { "a.jsx": `export const T = () => <table className="table-fixed"><thead><tr><th aria-sort={dir} onClick={() => setSort("name")}>Name</th></tr></thead></table>` }],
  ["aria-sort set by another file's script counts", null,
    null,
    { "a.html": `<table><colgroup><col></colgroup><thead><tr><th><button class="sort">Amount</button></th></tr></thead></table>`, "a.js": `th.setAttribute("aria-sort", "ascending")` }],
  ["a sort button in a header, no aria-sort anywhere", "table-aria-sort:FIX",
    { "a.html": `<table><colgroup><col></colgroup><thead><tr><th><button class="sort">Amount</button></th></tr></thead></table>` },
    null],
  ["a number that isn't end-aligned", "table-numeric:REVIEW",
    { "a.jsx": `export const R = ({ r }) => <table className="table-fixed"><tbody><tr><td>{r.amount.toFixed(2)}</td></tr></tbody></table>` },
    { "a.jsx": `export const R = ({ r }) => <table className="table-fixed tabular-nums"><tbody><tr><td className="text-right">{r.amount.toFixed(2)}</td></tr></tbody></table>` }],
  ["actions shown on hover only (Tailwind)", "table-hover-actions:FIX",
    { "a.jsx": `export const R = () => <table className="table-fixed"><tbody><tr className="group"><td><div className="opacity-0 group-hover:opacity-100"><button>Edit</button></div></td></tr></tbody></table>` },
    { "a.jsx": `export const R = () => <table className="table-fixed"><tbody><tr className="group"><td><div className="[@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"><button>Edit</button></div></td></tr></tbody></table>` }],
  ["actions shown on hover only (CSS)", "table-hover-actions:FIX",
    { "a.css": `.row-actions { opacity: 0; }\ntr:hover .row-actions { opacity: 1; }` },
    { "a.css": `@media (hover: hover) { .row-actions { opacity: 0; } }\ntr:hover .row-actions, tr:focus-within .row-actions { opacity: 1; }` }],
  ["a row that opens on click and holds a button", "table-row-click:FIX",
    { "a.jsx": `export const R = () => <table className="table-fixed"><tbody><tr onClick={() => open(id)}><td><button>Delete</button></td></tr></tbody></table>` },
    { "a.jsx": `const go = (e) => { if (e.target.closest("a, button") || getSelection().toString()) return; open(id) }\nexport const R = () => <table className="table-fixed"><tbody><tr onClick={go}><td><button>Delete</button></td></tr></tbody></table>` }],
  ["a row click guarded by a helper from another file", null,
    null,
    { "row-click.ts": `export const onRowClick = (open) => (event) => { if (!event.target.closest("a, button") && !getSelection().toString()) open() }`,
      "a.jsx": `export const R = () => <table className="table-fixed"><tbody><tr onClick={onRowClick(() => go(id))}><td><a href="/x">Okta</a></td></tr></tbody></table>` }],
  ["a local handler with no guard, and a link in the row", "table-row-click:FIX",
    { "a.jsx": `const handleRowClick = () => navigate(id)\nexport const R = () => <table className="table-fixed"><tbody><tr onClick={handleRowClick}><td><Link to="/x">Okta</Link></td></tr></tbody></table>` },
    null],
  ["a header checkbox in any language, with no mixed state", "table-select-all:FIX",
    { "a.jsx": `export const H = () => <table className="table-fixed"><thead><tr><TableHead className="w-10"><Checkbox aria-label="Tout sélectionner" checked={allOnPage} /></TableHead></tr></thead></table>` },
    { "a.jsx": `export const H = () => <table className="table-fixed"><thead><tr><TableHead className="w-10"><Checkbox aria-label="Tout sélectionner" checked={allOnPage ? true : someOnPage ? "indeterminate" : false} /></TableHead></tr></thead></table>` }],
  ["a disabled header checkbox while the rows load", null,
    null,
    { "a.jsx": `export const S = () => <table className="table-fixed"><thead><tr><TableHead><Checkbox aria-label="Tout sélectionner" disabled /></TableHead></tr></thead></table>` }],
  ["columns given Tailwind widths", null,
    null,
    { "a.jsx": `export function T() { const { data } = useQuery(q); return <table><thead><tr><th className="w-40">Name</th></tr></thead><tbody>{data.map((r) => <tr key={r.id}><td>{r.name}</td></tr>)}</tbody></table> }` }],
  ["a \"select all N\" button is not a checkbox", null,
    null,
    { "a.jsx": `import { Checkbox } from "ui"\nexport const Bar = ({ onSelectAll }) => <table className="table-fixed"><tbody><tr><td><Checkbox aria-label="Select Okta" onClick={(e) => e.shiftKey && range()} /></td></tr></tbody></table>` }],
  ["a Table component that forwards its props", null,
    null,
    { "table.tsx": `export function Table({ className, ...props }) { return <div><table className={cn("w-full", className)} {...props} /></div> }`, "panel.tsx": `export const Panel = ({ children }) => <Table>{children}</Table>` }],
  ["markup inside a test file", null,
    null,
    { "tests/calendar.test.ts": `const html = \`<table class="grid" role="grid"><tr><td>1</td></tr></table>\`` }],
  ["a row click that ends a selection", "table-row-select:REVIEW",
    { "a.jsx": `const go = (e) => { if (e.target.closest("a")) return; open(id) }\nexport const R = () => <table className="table-fixed"><tbody><tr onClick={go}><td>Okta</td></tr></tbody></table>` },
    null],
  ["select-all with no mixed state", "table-select-all:FIX",
    { "a.jsx": `export const H = () => <table className="table-fixed"><thead><tr><th><input type="checkbox" aria-label="Select all" onChange={toggleAll} /></th></tr></thead></table>` },
    { "a.jsx": `export const H = () => <table className="table-fixed"><thead><tr><th><input type="checkbox" aria-label="Select all" ref={(el) => el && (el.indeterminate = some && !all)} onChange={toggleAll} /></th></tr></thead></table>` }],
  ["UI SDK's parent checkbox draws the mixed state", null,
    null,
    { "a.html": `<table><colgroup><col></colgroup><thead><tr><th><ui-checkbox parent aria-label="Select all shown invoices"></ui-checkbox></th></tr></thead></table><script>addEventListener("click", (e) => e.shiftKey)</script>` }],
  ["rows that select with no Shift range", "table-shift-range:REVIEW",
    { "a.html": `<table><colgroup><col></colgroup><tbody><tr><td><input type="checkbox" aria-label="Select Okta"></td></tr></tbody></table>` },
    { "a.html": `<table><colgroup><col></colgroup><tbody><tr><td><input type="checkbox" aria-label="Select Okta"></td></tr></tbody></table>`, "a.js": `box.onclick = (e) => e.shiftKey && range()` }],
  ["a sticky header with no background", "table-sticky:FIX",
    { "a.css": `table { table-layout: fixed; }\nthead { position: sticky; top: 0; z-index: 2; }` },
    { "a.css": `table { table-layout: fixed; }\nthead { position: sticky; top: 0; z-index: 2; }\nth { background: var(--card); }` }],
  ["a sticky column with no layer", "table-sticky:FIX",
    { "a.css": `th, td { background: white; }\n.col-name { position: sticky; inset-inline-start: 44px; }` },
    { "a.css": `th, td { background: white; }\n.col-name { position: sticky; inset-inline-start: 44px; }\n.col-name { z-index: 1; }` }],
  ["collapsed borders under a sticky header", "table-sticky:REVIEW",
    { "a.css": `table { border-collapse: collapse; }\nthead { position: sticky; top: 0; z-index: 2; background: white; }` },
    { "a.css": `table { border-collapse: separate; border-spacing: 0; }\nthead { position: sticky; top: 0; z-index: 2; background: white; }` }],
  ["a row that opens to a guessed max-height", "table-expand-height:FIX",
    { "a.css": `.detail { max-height: 0; overflow: hidden; transition: max-height 300ms; }\n.detail.open { max-height: 500px; }` },
    { "a.css": `.detail { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 300ms; }\n.detail.open { grid-template-rows: 1fr; }` }],
  ["the same with Tailwind", "table-expand-height:FIX",
    { "a.jsx": `export const D = ({ open }) => <table className="table-fixed"><tbody><tr><td><div className={open ? "max-h-96 transition-all" : "max-h-0 transition-all"}>…</div></td></tr></tbody></table>` },
    null],
  ["columns sized by data that loads", "table-widths:FIX",
    { "a.jsx": `export function T() { const { data, isLoading } = useQuery(q); return <table><tbody>{data.map((r) => <tr key={r.id}><td>{r.name}</td></tr>)}</tbody></table> }` },
    { "a.jsx": `export function T() { const { data, isLoading } = useQuery(q); return <table className="table-fixed"><colgroup><col className="w-40" /></colgroup><tbody>{data.map((r) => <tr key={r.id}><td>{r.name}</td></tr>)}</tbody></table> }` }],
  ["a spinner in place of the rows on every refetch", "table-refetch:FIX",
    { "a.jsx": `export function T() { const { data, isFetching } = useQuery(q); return isFetching ? <Spinner /> : <table className="table-fixed"><tbody /></table> }` },
    { "a.jsx": `export function T() { const { data, isPending, isFetching } = useQuery(q); return isPending ? <Skeleton /> : <table className="table-fixed" aria-busy={isFetching}><tbody /></table> }` }],
  ["rows cleared before the request", "table-refetch:FIX",
    { "a.jsx": `async function reload() { setRows([]); const r = await fetch(url); setRows(await r.json()) }\nexport const T = () => <table className="table-fixed"><tbody /></table>` },
    { "a.jsx": `async function reload() { const r = await fetch(url); setRows(await r.json()) }\nexport const T = () => <table className="table-fixed"><tbody /></table>` }],
]

for (const [what, rule, bad, good] of cases) {
  if (bad) { const got = scan(bad); ok(got.includes(rule), `${what}: reports ${rule} (got ${got.join(", ") || "nothing"})`) }
  if (good) { const got = scan(good); ok(got.length === 0, `${what}, done right: reports nothing (got ${got.join(", ")})`) }
}

// The examples are written to these rules: no table finding in them
const examples = JSON.parse(execFileSync("python3", [audit, join(dirname(fileURLToPath(import.meta.url)), "../../src"), "--json"], { encoding: "utf8" }))
const tableHits = examples.findings.filter((f) => f.rule.startsWith("table-"))
ok(tableHits.length === 0, `the examples: no table finding (got ${tableHits.map((f) => `${f.file}:${f.line} ${f.rule}`).join(", ")})`)

console.log(`audit ${pass}/${pass + fail}`)
if (fail) process.exit(1)
