# Data: Tables, Search and Filters

Screens people use to find one thing among many, then act on it.

## Tables

- Text aligns to the start, numbers to the end with `tabular-nums`, and each header aligns with its column.
- The first column identifies the row: a name people know, not an internal id.
- Dividers or zebra stripes, not both, and rarely vertical lines. Spacing already makes the columns.
- Sticky header past one screen ([below](#a-header-that-stays)). Sticky first column when it scrolls sideways.
- Put units in the header ("Weight, kg") and the same number of decimals all the way down.
- An empty cell is an em dash in the muted colour, with words for screen readers: `<span class="none"><span aria-hidden="true">—</span><span class="visually-hidden">No value</span></span>`. Never blank, "null", "N/A", or 0 for a value nobody knows. Zero is a value; missing is not.
- Keep one row height. When text is long, truncate it and show it in full in the detail view.

### Columns that hold still

Columns sized by their content move when the rows arrive, again at each sort, and on every page, and the skeleton has other edges than the rows that replace it. Size them from the header instead: `table-layout: fixed`, a `<col>` per column with its width, and no width on the one column that takes what is left, usually the name. Give text columns their width in `rem`, so they grow with the text size people set. Give each `<col>` the class of its column, so a column that leaves at a narrower width ([Narrow tables](#narrow-tables)) takes its width with it. Text that doesn't fit ends in an ellipsis.

```html
<table class="data">
  <colgroup><col class="col-select" style="width: 44px"><col class="col-name"><col class="col-due" style="width: 7.5rem"><col class="col-amount" style="width: 8.75rem"></colgroup>
  <thead>…</thead>
  <tbody>…</tbody>
</table>
```

```css
.data { table-layout: fixed; width: 100%; border-collapse: separate; border-spacing: 0; }
.data .cut { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
```

`separate` borders, because collapsed ones stay behind when cells stick. The ellipsis goes on a span inside the cell, not on the cell, which would clip the focus ring of a checkbox or a button in it.

### A header that stays

A sticky header sticks to the nearest box that scrolls. `overflow-x: auto` on the table's wrapper makes the wrapper that box, even when nothing overflows, so the header leaves with the page. `overflow: clip`, for rounded corners, doesn't; `hidden` does. Let the wrapper scroll sideways only while the table is wider than it (at 400% zoom, with very long names): the header then scrolls away, and the columns that name the row stick instead.

```js
const wide = new ResizeObserver(() => wrap.toggleAttribute("data-wide", table.offsetWidth > wrap.clientWidth))
wide.observe(wrap)
wide.observe(table)
```

Make the whole `<thead>` sticky, not each `<th>`: one layer above the pinned cells (`z-index: 1` in [Narrow tables](#narrow-tables)) and anything positioned in the rows. Its cells paint an opaque background, or the rows show through. Neither the header nor the pinned column has a shadow at rest: it appears over the first 12px once rows pass under it, tied to the scroll, with no script. The scroll drives two registered numbers, which the shadows read, so they add to the cells' own lines instead of replacing them:

```css
.table-wrap[data-wide] { overflow-x: auto; overscroll-behavior-x: contain; }
.data thead { position: sticky; top: var(--top-bar, 0px); z-index: 2; } /* the height of the page's own sticky bar, if any */
.data th { background: var(--card); box-shadow: inset 0 -1px var(--border); }
:where(.data th) { position: relative; } /* no weight, so a pinned column's sticky still applies */

@property --stuck { syntax: "<number>"; inherits: true; initial-value: 0; }
@property --scrolled { syntax: "<number>"; inherits: true; initial-value: 0; }
@supports (animation-timeline: view()) {
  .data { view-timeline: --rows block; view-timeline-inset: var(--top-bar, 0px) 0px; animation: stuck linear both; animation-timeline: --rows; animation-range: exit-crossing 0px exit-crossing 12px; }
  .table-wrap[data-wide] .data { animation: none; } /* the header no longer sticks to the page */
  .table-wrap[data-wide] { animation: scrolled linear both; animation-timeline: scroll(self inline); animation-range: 0px 12px; }
}
@keyframes stuck { to { --stuck: 1; } }
@keyframes scrolled { to { --scrolled: 1; } }
.data th::after {
  content: ""; position: absolute; inset-inline: 0; top: 100%; height: 12px; pointer-events: none; opacity: var(--stuck);
  background: linear-gradient(color-mix(in oklch, var(--foreground) 6%, transparent), transparent);
}
.data .col-name { /* the last pinned column */
  --edge: inset -1px 0 color-mix(in oklch, var(--border) calc(var(--scrolled) * 100%), transparent), 10px 0 12px -10px rgb(0 0 0 / calc(var(--scrolled) * 12%));
  box-shadow: var(--edge);
}
.data th.col-name { box-shadow: inset 0 -1px var(--border), var(--edge); }
```

### Sorting

A `<button>` in the header, and `aria-sort` on the `<th>` of the sorted column only. Each press takes one step: ascending, descending, then the order the rows came in. Sort numbers and dates by their value, not their text, and text with `Intl.Collator` and `numeric: true`, so "Item 10" comes after "Item 9". Equal values keep their order, and empty ones go last both ways:

```js
const NEXT = { none: "ascending", ascending: "descending", descending: "none" }
const collator = new Intl.Collator(undefined, { numeric: true })

function sortRows(rows, { key, dir }, get) {
  if (dir === "none") return rows.slice()
  const sign = dir === "descending" ? -1 : 1
  return rows.map((row, i) => [row, i]).sort(([a, i], [b, j]) => {
    const x = get(a, key), y = get(b, key)
    if (x == null || y == null) return (x == null) - (y == null) || i - j
    return sign * (typeof x === "number" ? x - y : collator.compare(x, y)) || i - j
  }).map(([row]) => row)
}
```

`get` returns a number for amounts and dates (`Date.parse(row.due)`), the text otherwise, and `null` when there is no value. The sort is state, not the order of the rows on the page: keep `{ key, dir }` with the page's other state and in the URL, and apply it to every response (a refresh, a poll, the next page) before rendering, or the server's order comes back under an arrow that says otherwise. Sorted on the server, it goes in the request.

**One arrow that turns.** Each header has one arrow, on the side away from the column's alignment: after the label in a column of text, before it in a column of numbers, so the label never moves. It fades in pointing up for ascending, turns half a turn for descending, and fades out for none, turning back only once it is hidden. An unsorted header shows it faintly on hover, so the column says it can sort; still under the pointer after the third press, it turns back up as it dims to that hint, which is what the next press will do:

```css
.sort { display: inline-flex; align-items: center; gap: 4px; }
.num .sort { flex-direction: row-reverse; }
.sort .arrow { opacity: 0; transition: opacity 160ms var(--ease-out), rotate 0s 160ms; }
@media (hover: hover) { th:not([aria-sort]) .sort:hover .arrow { opacity: 0.4; transition: opacity 160ms var(--ease-out), rotate 200ms cubic-bezier(0.65, 0, 0.25, 1); } }
th[aria-sort] .arrow { opacity: 1; transition: opacity 160ms var(--ease-out), rotate 200ms cubic-bezier(0.65, 0, 0.25, 1); }
th[aria-sort="descending"] .arrow { rotate: 180deg; }
```

The arrow is drawn pointing up. Say the new order with `announce()`: "Sorted by Amount, descending".

**The rows slide to their new places.** A sort that reorders forty rows in one frame leaves nobody able to follow a row. Measure, reorder, then play the difference ([animations.md](animations.md#moving-between-layouts)), by row id so rows rendered again from data still match, on the rows that are on screen before and after: 280ms, all landing together, the row that travels furthest drawn on top. A row that wasn't on screen fades in where it lands instead of streaking across the table; a row that ends off screen doesn't animate.

```js
function glide(tbody, reorder) {
  const seen = (box) => box.bottom > 0 && box.top < innerHeight
  const before = new Map([...tbody.rows].map((row) => [row.dataset.id, row.getBoundingClientRect()])) // by id: rows rendered again still match
  reorder()
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
  for (const row of tbody.rows) {
    const now = row.getBoundingClientRect(), was = before.get(row.dataset.id)
    if (!seen(now)) continue
    if (!was || !seen(was)) {
      row.animate({ opacity: [0, 1] }, { duration: 200, delay: 80, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" })
      continue
    }
    const dy = was.top - now.top
    if (!dy) continue
    row.style.zIndex = Math.round(Math.abs(dy))
    row.animate({ translate: [`0 ${dy}px`, "0 0"] }, { duration: 280, easing: "cubic-bezier(0.65, 0, 0.25, 1)" })
      .finished.then(() => row.style.zIndex = "", () => {})
  }
}
```

```css
.data tbody { isolation: isolate; } /* the rows' layers stay under the sticky header (z-index: 0 does it in Chromium only) */
.data tbody tr { position: relative; } /* so z-index applies; the cells' opaque backgrounds hide the rows they pass */
```

### Refreshing without losing the rows

The header is there from the first frame. The first load shows skeleton rows in the real columns ([states.md](states.md#skeletons)). After that, a sort, a filter, a page, a poll or a retry keeps the rows on screen: `aria-busy="true"` on the table at once, a 2px line under the header after 300ms that stays at least 500ms (`delayedPending` in [states.md](states.md#loading)), then the new rows in place by key, with the selection, the open rows and the focus found again by key. A table swapped for a spinner loses all of that, and the scroll position with it. With React Query, `placeholderData: keepPreviousData`; `isFetching` is never a reason to unmount the table.

```js
const setLoading = delayedPending((on) => table.toggleAttribute("data-loading", on))
async function refresh(load) {
  table.setAttribute("aria-busy", "true")
  setLoading(true)
  try { render(await load()) }
  catch { showError("Couldn't refresh. Showing the last loaded rows.") } // the old rows stay
  finally { table.removeAttribute("aria-busy"); setLoading(false) }
}
```

```css
.data[data-loading] th::before { content: ""; position: absolute; inset-inline: 0; bottom: -1px; height: 2px; background: var(--primary); animation: busy 1s ease-in-out infinite alternate; }
@keyframes busy { from { opacity: 0.3; } }
@media (prefers-reduced-motion: reduce) { .data[data-loading] th::before { animation: none; } }
```

Nothing to show, or a failure, is one row under the header, inside the table's frame: a cell spanning every column that says why and offers the next step ("No invoices match "zoom". Clear filters"), about five rows tall, or the reason and Retry. A failed refresh puts that row above the rows it couldn't replace.

### Editing cell by cell

A table people edit cell by cell (a budget, prices, permissions) is a grid: one Tab stop, the arrows move from cell to cell, Home and End go to the row's ends, with Ctrl or ⌘ to the grid's corners, Page Up and Page Down by a screen of rows. Enter or F2 edits the cell, or steps into its controls; Escape steps back. That is UI SDK's `createGridFocus` and `createInlineEdit` ([ui-sdk.md](ui-sdk.md)): put `role="grid"` on the table only with them, never without the keys. A list people read, select and open keeps the row gestures [below](#the-gestures-people-already-know).

**The editor moves nothing.** It is laid over the cell, with the cell's font and alignment, and the value stays under it, hidden, so the column, the row and the rows below hold still. Its text starts where the value's did: the inset plus the editor's padding equals the cell's padding (4 + 8 = 12).

```css
.data td.editing { position: relative; }
.data td.editing > .value { visibility: hidden; }
.data td.editing > input {
  position: absolute; inset: 4px; margin: 0; padding: 0 8px; border: 0; border-radius: 6px;
  font: inherit; letter-spacing: inherit; text-align: inherit; color: inherit; background: var(--card);
  box-shadow: inset 0 0 0 2px var(--ring); outline: 2px solid transparent; /* forced colors draw the outline */
}
```

Save at once and put the old value back if it fails, with the reason ([states.md](states.md#optimistic-updates)).

**One ring that follows the cell.** Focus moved by the keys shows as one ring drawn over the table, which slides to the next cell in 120ms rather than blinking from one cell to the other. It appears only after a key press, follows the cell when the table scrolls, and gives way to the cells' own outlines in forced colours:

```html
<div class="table-card"><div class="table-wrap"><table class="data" role="grid">…</table></div><div class="ring" aria-hidden="true"></div></div>
```

```js
function followFocus(card, table, wrap) {
  const ring = card.querySelector(".ring")
  const place = (cell, glide) => {
    const c = card.getBoundingClientRect(), r = cell.getBoundingClientRect()
    ring.style.transition = glide ? "" : "none"
    Object.assign(ring.style, { translate: `${r.left - c.left}px ${r.top - c.top}px`, width: `${r.width}px`, height: `${r.height}px` })
  }
  table.addEventListener("focusin", (e) => {
    const cell = e.target.closest("td, th")
    if (cell) place(cell, card.hasAttribute("data-ring"))
    card.toggleAttribute("data-ring", e.target.matches(":focus-visible"))
  })
  table.addEventListener("focusout", (e) => { if (!table.contains(e.relatedTarget)) card.removeAttribute("data-ring") })
  wrap.addEventListener("scroll", () => { const cell = document.activeElement?.closest("td, th"); if (cell && table.contains(cell)) place(cell, false) })
}
```

```css
.table-card { position: relative; }
.ring {
  position: absolute; top: 0; left: 0; z-index: 3; pointer-events: none; opacity: 0;
  border-radius: 6px; box-shadow: inset 0 0 0 2px var(--ring); background: color-mix(in oklch, var(--ring) 7%, transparent);
  transition: translate 120ms cubic-bezier(0.2, 0, 0, 1), width 120ms cubic-bezier(0.2, 0, 0, 1), height 120ms cubic-bezier(0.2, 0, 0, 1), opacity 120ms;
}
.table-card[data-ring] .ring { opacity: 1; }
.data :is(td, th):focus { outline: 2px solid transparent; outline-offset: -2px; }
@media (forced-colors: active) { .ring { display: none; } .data :is(td, th):focus-visible { outline-color: Highlight; } }
@media (prefers-reduced-motion: reduce) { .ring { transition: none; } }
```

### Density

Compact 32px rows, default 36, comfortable 48, with the same text and padding: density changes the row, not the type. Registered, the row height eases in 240ms instead of snapping, and the row being read (the one with focus, or the first under the header) holds its place on screen while the rows above it change height. Remember the choice per table with `createPreference` ([navigation.md](navigation.md)).

```css
@property --row { syntax: "<length>"; inherits: true; initial-value: 36px; }
.data { --row: 36px; transition: --row 240ms cubic-bezier(0.65, 0, 0.25, 1); }
.data[data-density="compact"] { --row: 32px; }
.data[data-density="comfortable"] { --row: 48px; }
.data td { box-sizing: border-box; height: var(--row); } /* the row's line inside its height */
@media (prefers-reduced-motion: reduce) { .data { transition: none; } }
```

```js
function setDensity(table, name) {
  const below = table.tHead.getBoundingClientRect().bottom
  const row = document.activeElement?.closest("tbody tr") ?? [...table.tBodies[0].rows].find((r) => r.getBoundingClientRect().bottom > below)
  const top = row?.getBoundingClientRect().top
  table.dataset.density = name
  getComputedStyle(table).getPropertyValue("--row") // starts the transition now
  const hold = () => {
    if (!row) return
    scrollBy(0, row.getBoundingClientRect().top - top)
    if (table.getAnimations().some((a) => a.transitionProperty === "--row")) requestAnimationFrame(hold) // only the density's own transition
  }
  hold()
}
```

### Resizing columns

The divider at the end of a header takes the pointer over 8px, centred on its 1px line, which darkens on hover and thickens while it is dragged. While the pointer is down, a guide runs down the whole table at the column's edge. Columns stop at 64px and 640px. A double-click fits the widest value of the column, its header included, and the arrow keys move the divider by 8px. Widths are saved per table and back before the first paint. A press on the divider is never a sort.

Only the columns with a width get a divider. The one that takes what is left follows them: it narrows when another column widens, down to its own minimum, and past that the table grows wider than its frame and scrolls sideways ([A header that stays](#a-header-that-stays)). With `width: 100%`, a width given to that column would be spread over the others instead.

```html
<th class="col-amount num"><button class="sort">…</button><span class="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize Amount" aria-valuemin="64" aria-valuemax="640"></span></th>
```

```js
function resizable(table, { min = 64, max = 640, rest = 192, save } = {}) {
  const cols = [...table.querySelectorAll("col")]
  const shown = () => cols.filter((col) => getComputedStyle(col).display !== "none") // a column that left at this width takes nothing
  const room = () => table.style.minWidth = `${shown().reduce((sum, col) => sum + (parseFloat(col.style.width) || rest), 0)}px` // the others, plus the name's minimum
  const natural = (i) => Math.max(...[...table.rows].map((row) => { // the widest value: only what holds it, never hidden text
    const cell = row.cells[i], style = getComputedStyle(cell), text = document.createRange()
    const parts = [...cell.querySelectorAll(".cut, .sort, .value")].map((part) => { text.selectNodeContents(part); return text.getBoundingClientRect().width })
    return parts.length ? Math.max(...parts) + parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd) : 0
  }))
  new ResizeObserver(room).observe(table.parentElement)
  for (const handle of table.querySelectorAll(".resize")) {
    const th = handle.closest("th"), col = cols[th.cellIndex]
    const set = (width) => {
      const w = Math.round(Math.min(max, Math.max(min, width)))
      col.style.width = `${w}px`
      handle.setAttribute("aria-valuenow", w)
      room()
    }
    let start = null
    handle.addEventListener("pointerdown", (e) => {
      e.preventDefault()
      handle.setPointerCapture(e.pointerId)
      start = { x: e.clientX, width: th.offsetWidth }
      table.style.setProperty("--table-height", `${table.offsetHeight}px`)
      handle.toggleAttribute("data-dragging", true)
    })
    handle.addEventListener("pointermove", (e) => { if (start) set(start.width + (e.clientX - start.x) * (getComputedStyle(table).direction === "rtl" ? -1 : 1)) })
    handle.addEventListener("lostpointercapture", () => { start = null; handle.removeAttribute("data-dragging"); save?.() })
    handle.addEventListener("click", (e) => e.stopPropagation())
    handle.addEventListener("dblclick", () => { set(Math.ceil(natural(th.cellIndex))); save?.() })
    handle.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: -8, ArrowRight: 8 }[e.key]
      if (!step) return
      e.preventDefault()
      set(th.offsetWidth + step * (getComputedStyle(table).direction === "rtl" ? -1 : 1))
      save?.()
    })
  }
}
```

```css
.data .resize { position: absolute; inset-block: 0; inset-inline-end: -4px; width: 8px; z-index: 1; cursor: col-resize; touch-action: none; }
.data .resize::after { content: ""; position: absolute; inset-inline-start: 3.5px; top: 25%; bottom: 25%; width: 1px; background: var(--border); transition: background-color 120ms; }
.data th:hover > .resize::after { background: var(--muted-foreground); }
.data .resize:is(:hover, :focus-visible, [data-dragging])::after { inset-inline-start: 2.5px; width: 3px; top: 0; bottom: 0; background: var(--ring); }
.data .resize[data-dragging]::before { content: ""; position: absolute; inset-inline-start: 3px; top: 0; width: 2px; height: var(--table-height); background: var(--ring); pointer-events: none; }
.data:has(.resize[data-dragging]) { cursor: col-resize; user-select: none; }
```

### Narrow tables

A table that fits at 1280px and on a phone can still break at 768px, the width nobody checked: it scrolls sideways and the column that names each row slides out of view. Let it lose columns as it narrows, in steps, by importance, and give each column that leaves somewhere to go:

| The column | Goes |
| --- | --- |
| People scan the list by it (number, due date, status) | Onto a second line under the name |
| People only check it on one row (issue date, address) | Into the row's detail, opened from the name |
| It was sortable | Into a Sort control in the toolbar, shown when its header leaves |

```css
.table-card { container: rows / inline-size; } /* the table's width, not the window's: it may sit in a panel */
.second-line { display: none; }
@container rows (max-width: 959px) { .col-issued { display: none; } }
@container rows (max-width: 839px) { .col-number { display: none; } .second-line { display: block; } }
@container rows (max-width: 639px) {
  .col-due, .col-status { display: none; }
  .col-name { min-width: 0; } /* the name wraps instead of pushing */
  th, td { padding-inline: 8px; }
}
```

- **Set each step by measuring.** Narrow the window until the table scrolls (`wrap.scrollWidth > wrap.clientWidth`), and drop the next column just above that width. Then check 1280, 1024, 768, 375 and 320px: at each, nothing scrolls sideways.
- **The second line holds what the person acts on**: "INV-1057 · Overdue · 11 days late", "Paid 14 Dec". Its date is the one that matters for that status, not every date.
- **The detail has an address** (`?invoice=1057`), so Back closes it and a link opens it. On a phone it is a sheet: UI SDK's `Dialog` with `presentation="auto"`.
- **The Sort control and the headers are one state.** Sorting from either updates the other, and the URL.
- **If it still has to scroll** (400% zoom, very long names), the columns that identify the row stay put. Sticky cells need an opaque background, or what scrolls shows through them; change the row's colour through a variable, so hover and selection stay opaque too. A sticky column after another one needs that one's width fixed, or the gap between them shows the scrolling cells:

```css
.table-wrap[data-wide] { overflow-x: auto; overscroll-behavior-x: contain; } /* set while the table is wider: A header that stays */
tr { --row-bg: var(--card); }
th, td { background: var(--row-bg); }
tbody tr:hover { --row-bg: color-mix(in oklch, var(--card), var(--foreground) 4%); }
.col-select, .col-name { position: sticky; z-index: 1; } /* header cells too, inside the sticky thead's layer */
.col-select { inset-inline-start: 0; box-sizing: border-box; width: 44px; min-width: 44px; max-width: 44px; } /* padding inside the 44px */
.col-name { inset-inline-start: 44px; }
```

## Rows as Links

Put one real link in the row, on the name, and stretch it over the rest. Ctrl-click, middle click and "copy link" then all work:

```css
.row { position: relative; }
.row a.main::after { content: ""; position: absolute; inset: 0; }
.row button { position: relative; z-index: 1; } /* other actions stay clickable */
```

With a real `<tr>`, check Safari: older versions ignore `position: relative` on rows.

A sticky cell stops the stretched link at its own edges: `position: sticky` makes the cell the box the `::after` fills. When the name column sticks ([Narrow tables](#narrow-tables)), keep the real link on the name and give the row one delegated click instead:

```js
rows.addEventListener("click", (event) => {
  const row = event.target.closest("tr[data-id]")
  if (!row || event.target.closest("a, button, input, ui-checkbox, ui-menu")) return // each control keeps its own click
  if (event.metaKey || event.ctrlKey) return toggleRow(row.dataset.id)   // the file-manager gestures, below
  if (event.shiftKey) return extendTo(row.dataset.id)
  if (!getSelection().isCollapsed && row.contains(getSelection().anchorNode)) return // they were selecting text to copy
  openRow(row.dataset.id)
})
```

On the link itself, Cmd-click and middle click stay the browser's: a new tab. Make the whole selection cell toggle its box, so a click just beside it doesn't open the row.

## Selecting Many

- UI SDK's `CheckboxGroup` with a `parent` checkbox in the header (see "Table" in its checkbox docs): checked, unchecked or mixed, wired with `aria-controls`. Pass `all-values` so the header is right on the first render.
- When something is selected, show the count and the actions where the toolbar was, so nothing moves.
- "Select all 1,240 results" is separate from "all 25 on this page". Confusing the two is how people delete too much.
- The result says how many worked: "23 archived, 2 failed", with a way to see the two.

### The gestures people already know

Mail clients and file managers taught everyone the same moves. Give a list that people select in all of them, from the mouse and the keys:

| Gesture | Does |
| --- | --- |
| Click the row | Opens it |
| ⌘-click (Ctrl elsewhere) the row | Adds it to the selection, or takes it out |
| Shift-click a row or a box | Selects the range from the anchor |
| ↑ ↓, or K J | Moves focus to the next row, in the same column (box, name or menu) |
| Shift with those | Extends the range as focus moves |
| X or Space | Selects or unselects the row with focus |
| ⌘A (Ctrl A) | Selects every row shown, or clears them once all are |
| Escape | Clears the selection |

One anchor serves the mouse and the keys. It is the last row toggled, or the row focus moved to without Shift. A range keeps what was selected when the anchor was set, so extending again from it replaces the range and it can shrink as well as grow. This is UI SDK's `createSelection` model (use it when you build the list as a part of your own):

```js
let anchor = null, base = []
const selected = () => selection.value ?? []
const shownIds = () => [...rows.querySelectorAll("tr[data-id]")].map((row) => row.dataset.id)
function setAnchor(id) { anchor = id; base = selected() }
function toggleRow(id) {
  setSelection(selected().includes(id) ? selected().filter((v) => v !== id) : [...selected(), id])
  setAnchor(id)
}
function extendTo(id) {
  const ids = shownIds()
  if (!ids.includes(anchor)) return toggleRow(id)
  const [from, to] = [ids.indexOf(anchor), ids.indexOf(id)].sort((a, b) => a - b)
  setSelection([...new Set([...base, ...ids.slice(from, to + 1)])])
}
```

`setSelection` sets the group's value and updates the bulk bar: a value set from script fires no `valuechange` ([ui-sdk.md](ui-sdk.md#traps)).

- Shift-click selects text by default: `preventDefault()` on `mousedown` with Shift inside a row.
- Arrows scroll the page until a row has focus, and a focused menu button keeps Down to open its menu.
- Space on a box is the box's own: don't toggle it twice. On the name link, Space would scroll the page: prevent it.
- ⌘A selects rows only when focus is in the table or on nothing. Elsewhere it still selects text.
- Say the new count with `announce()` when focus isn't on a box. A box already says its own state.
- Focus moved by the keys must land clear of a sticky bar: `scroll-margin-block` on the row's controls.

## Search

The parts come from UI SDK ([ui-sdk.md](ui-sdk.md)): `Command` for a field over a list of results that stays open, `Combobox` when picking a value that closes the list, `Autocomplete` for suggestions under free text. Each takes `useAsyncOptions` (`createAsyncOptions` from `@ui-sdk/core/async-options` for web components), which waits for typing to pause, cancels the replaced request and keeps the previous results on screen while the next ones load. That is the whole of the race between "ca" and "cat". Don't rewrite it with a watcher and a timer.

```vue
<script setup lang="ts">
import { useAsyncOptions } from "@ui-sdk/vue/async-options"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList, CommandStatus } from "@ui-sdk/vue/command"

const orders = useAsyncOptions<Order>(async (query, { signal }) => {
  const res = await fetch(`/api/orders?q=${encodeURIComponent(query)}`, { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`) // a 500 is a failure, not an empty list
  return res.json()
}, { debounce: 200, immediate: true })
const { state } = orders
</script>

<template>
  <label for="order-search">Search orders</label>
  <Command :filter="false" :status="state.status" @query-change="orders.setQuery" @action="open">
    <CommandInput id="order-search" placeholder="Number or customer" />
    <CommandStatus class="visually-hidden" v-slot="{ state: s }">
      {{ s.status === "error" ? "Couldn't load orders" : s.loading ? "Searching" : `${s.count} orders` }}
    </CommandStatus>
    <CommandEmpty v-slot="{ state: s }">
      <template v-if="s.empty && !s.loading && state.status !== 'error'">
        <template v-if="s.query">No order matches “{{ s.query }}”. <button @click="clear">Clear search</button></template>
        <template v-else>No orders yet. <a href="/orders/new">Create the first one</a></template>
      </template>
    </CommandEmpty>
    <p v-if="state.status === 'error'">Couldn't load orders. <button @click="orders.reload()">Try again</button></p>
    <CommandList>
      <CommandItem v-for="o in state.items" :key="o.id" :value="o.id" :label="o.number">…</CommandItem>
    </CommandList>
  </Command>
</template>
```

The same parts exist in every framework package, with the same names (`<ui-command-input>` for web components). With no dependency allowed, abort the previous `fetch` with an `AbortController`, ignore the answer when its signal was aborted, and treat `!res.ok` as an error.

- `:filter="false"` leaves matching and order to the server. For local data, leave the filter on and skip the loader: it filters with no delay.
- `CommandStatus` is the live region: it announces the count, and the list gets `aria-busy` while loading. `status` is already `"loading"` during the debounce, so a visible "Searching" would flicker on every pause in typing: keep the status for screen readers, and dim the old rows only past 300ms:

```css
[data-slot="command-list"] { transition: opacity 150ms var(--ease-out); }
[data-slot="command"][data-loading] [data-slot="command-list"] { opacity: 0.6; transition-delay: 300ms; }
```

- `clear` sets the query back through a `createCommandController()` passed as `controller`, then focuses the field. The visible `<label>` wires up through the input's `id`; `aria-label` alone is for fields whose purpose is obvious from an icon and a placeholder in a toolbar.
- An error keeps the previous items (`state.error`, `status === "error"`); `reload()` retries the same query.
- No result: repeat the query and offer a way out ("Clear search", "Search all projects"). That text is not the empty state for "no orders yet".
- Forgive accents, case, extra spaces and small typos, on the server or in a `filter` function.
- Results that open a page: run it from `@action` (Enter or a click). Keep a real link in the item when people will want to open it in a new tab.

## Filters

- Show the active ones as removable chips, with "Clear all". A hidden filter is a bug report waiting to happen.
- Show how many results each option would give, and don't let people choose a dead end without warning.
- Apply at once when it is fast. Use an Apply button when it is slow, or on a phone where the panel covers the results.
- Keep them in the URL ([navigation.md](navigation.md)).

## Long Lists

| Pattern | Good for |
| --- | --- |
| Pages (UI SDK `Pagination`, with `get-href` so each page is a link) | Looking for something, coming back to it, sharing the position |
| "Load more" | Browsing, with a footer still reachable |
| Endless scrolling | Feeds only. Restore the position on Back |

`useAsyncOptions` loads pages too: the loader gets `page` and returns `{ items, hasMore }`, and `@load-more` on Command or Combobox asks for the next one. Past a few hundred rows, render only the visible ones. Set `aria-rowcount`, and remember that the browser's own find no longer sees the rest, so offer a search.

## Numbers, Dates and Charts

- `Intl.NumberFormat` and `Intl.DateTimeFormat`, with the user's locale. 03/04 is two different days.
- "5 minutes ago" for recent events, with the exact time on hover and in `<time datetime>`. Switch to a date after about a week.
- Round for reading (1.2M), and keep the exact value one step away.
- A number needs a comparison: "up 12% on last month". Colour it by good or bad, not by up or down.
- Charts: bars for comparing, lines for time, and bars always start at zero. Label the lines directly rather than in a legend, and offer the data as a table.
