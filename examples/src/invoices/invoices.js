// The parts this page uses: each import registers its tags
import "@ui-sdk/web/alert-dialog"
import "@ui-sdk/web/checkbox"
import "@ui-sdk/web/dialog"
import "@ui-sdk/web/input"
import "@ui-sdk/web/menu"
import "@ui-sdk/web/popover"
import "@ui-sdk/web/scroll-area"
import "@ui-sdk/web/select"
import "@ui-sdk/web/toast"
import "../shared/preferences.js"
import "../shared/touch.js"
import "../shared/states.js"
import { toast } from "@ui-sdk/web/toast"
import { createConfirm } from "@ui-sdk/web/alert-dialog"
import { announce, formatShortcut, matchesShortcut } from "@ui-sdk/core"

// ---------- Data: relative to today, so the sample never goes stale ----------
const DAY = 864e5
const today = new Date(); today.setHours(0, 0, 0, 0)
const at = (days) => new Date(today.getTime() + days * DAY)
const SAMPLE = [
  ["1061", "Atelier Mirabeau", -3, 27, 6400, "draft"],
  ["1060", "Kestrel Labs", -6, 24, 12850, "open"],
  ["1059", "Oaktree Dental Group", -12, 18, 2180.5, "open"],
  ["1058", "Lumen Coffee Roasters", -20, 10, 940, "open"],
  ["1057", "Halden & Co.", -41, -11, 3725, "open"],
  ["1056", "The Riverside Landscaping and Garden Design Collective", -38, -8, 1490, "open"],
  ["1055", "Pine & Pixel", -47, -17, 5200, "open"],
  ["1054", "Marlow Architects", -33, -3, 18400, "paid"],
  ["1053", "Brightwater Clinic", -52, -22, 2760, "paid"],
  ["1052", "Fennel Kitchen", -60, -30, 860, "paid"],
  ["1051", "Studio Okapi", -64, -34, 4300, "paid"],
  ["1050", "Corbel Type Foundry", -75, -45, 7150, "paid"],
  ["1049", "Kestrel Labs", -90, -60, 9900, "paid"],
  ["1048", "Atelier Mirabeau", -92, -62, 3100, "paid"],
].map(([id, client, issued, due, amount, status]) => ({ id, client, issued: at(issued), due: at(due), amount, status, paidOn: status === "paid" ? at(due - 2) : null }))

const demo = new URLSearchParams(location.search).get("demo")
let invoices = []
let failedOnce = false
function fetchInvoices() {
  return new Promise((resolve, reject) => setTimeout(() => {
    if (demo === "error" && !failedOnce) { failedOnce = true; return reject(new Error("offline")) }
    resolve(demo === "empty" ? [] : structuredClone(SAMPLE))
  }, demo === "slow" ? 2600 : 700))
}

// ---------- Formatting ----------
const money = new Intl.NumberFormat(undefined, { style: "currency", currency: "EUR" })
const date = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" })
const plural = new Intl.PluralRules(document.documentElement.lang) // the words are English, so are their plurals
const count = (n, one, other) => `${n} ${plural.select(n) === "one" ? one : other}`
const statusOf = (inv) => (inv.status === "open" && inv.due < today ? "overdue" : inv.status)
const daysLate = (inv) => Math.round((today - inv.due) / DAY)
const label = { draft: "Draft", open: "Open", overdue: "Overdue", paid: "Paid" }
const short = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" })
// The one date a phone row keeps: what the person needs to act on
const whenText = (inv) => statusOf(inv) === "overdue" ? `${count(daysLate(inv), "day", "days")} late` : inv.status === "paid" ? `Paid ${short.format(inv.paidOn)}` : `Due ${short.format(inv.due)}`
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
const fold = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim() // accents, case, spaces

const icon = {
  paid: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></svg>`,
  overdue: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16.2v.3"/></svg>`,
  open: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>`,
  draft: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3.5 3"><circle cx="12" cy="12" r="9"/></svg>`,
  check: `<svg class="icon-check" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17 19 7"/></svg>`,
  more: `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>`,
  send: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z"/></svg>`,
  done: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17 19 7"/></svg>`,
  link: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>`,
  trash: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`,
}

// ---------- State lives in the URL ----------
const params = new URLSearchParams(location.search)
const SORTS = ["client", "issued", "due", "amount"]
const STATUSES = ["draft", "open", "overdue", "paid"]
const view = {
  q: params.get("q") ?? "",
  status: (params.get("status") ?? "").split(",").filter((s) => STATUSES.includes(s)),
  sort: SORTS.includes(params.get("sort")) ? params.get("sort") : "", // "": the order invoices come in, newest issued first
  dir: params.get("dir") === "desc" ? "desc" : "asc",
}
function writeUrl() {
  const url = new URL(location.href)
  const set = (key, value) => (value ? url.searchParams.set(key, value) : url.searchParams.delete(key))
  set("q", view.q.trim())
  set("status", view.status.join(","))
  set("sort", view.sort)
  set("dir", view.sort && view.dir)
  history.replaceState(history.state, "", url) // refining the same place: no new Back step
}

// ---------- Elements ----------
const $ = (s) => document.querySelector(s)
const rows = $("#rows"), search = $("#search"), statusSelect = $("#status"), chips = $("#chips")
const selection = $("#selection"), tools = $("#tools"), bulk = $("#bulk"), resultCount = $("#result-count")
const deleteDialog = $("#delete-dialog"), detail = $("#detail"), sortSelect = $("#sort")
const confirmDelete = createConfirm()

// ---------- Rendering ----------
function visible() {
  const q = fold(view.q)
  const list = invoices.filter((inv) =>
    (!q || fold(`${inv.client} ${inv.id} inv-${inv.id}`).includes(q)) &&
    (!view.status.length || view.status.includes(statusOf(inv))))
  list.sort((a, b) => b.issued - a.issued || b.id.localeCompare(a.id)) // the order they come in
  if (!view.sort) return list
  const sign = view.dir === "asc" ? 1 : -1, key = view.sort
  return list.map((inv, i) => [inv, i]).sort(([a, i], [b, j]) => { // equal values keep that order
    const x = a[key], y = b[key]
    return sign * (typeof x === "string" ? collator.compare(x, y) : x - y) || i - j
  }).map(([inv]) => inv)
}
const collator = new Intl.Collator(undefined, { numeric: true })

function rowHtml(inv) {
  const s = statusOf(inv)
  const late = s === "overdue" ? `<span class="late"><span class="sep"> · </span>${count(daysLate(inv), "day", "days")} late</span>` : ""
  const items = [
    s === "draft" && `<ui-menu-item value="send">${icon.send}Send invoice</ui-menu-item>`,
    (s === "open" || s === "overdue") && `<ui-menu-item value="remind">${icon.send}Send reminder</ui-menu-item>`,
    s !== "paid" && s !== "draft" && `<ui-menu-item value="paid">${icon.done}Mark as paid</ui-menu-item>`,
    `<ui-menu-item value="link">${icon.link}Copy link</ui-menu-item>`,
    `<ui-menu-separator></ui-menu-separator>`,
    `<ui-menu-item value="delete" data-variant="danger">${icon.trash}Delete…</ui-menu-item>`,
  ].filter(Boolean).join("")
  return `<tr data-id="${inv.id}">
    <td class="col-check"><ui-checkbox value="${inv.id}" aria-label="Select invoice ${inv.id}, ${escape(inv.client)}"><ui-checkbox-indicator>${icon.check}</ui-checkbox-indicator></ui-checkbox></td>
    <td class="client"><a class="client-open" href="${invoiceHref(inv.id)}" data-open-invoice="${inv.id}">${escape(inv.client)}</a><span class="row-meta"><span class="meta-number">INV-${inv.id}</span><span class="sep meta-status">&nbsp;· </span><span class="meta-status"><span class="status" data-status="${s}">${label[s]}</span></span><span class="sep meta-due">&nbsp;· </span><span class="meta-due">${whenText(inv)}</span></span></td>
    <td class="col-number tabular">INV-${inv.id}</td>
    <td class="col-issued tabular"><time datetime="${inv.issued.toISOString().slice(0, 10)}">${date.format(inv.issued)}</time></td>
    <td class="col-due tabular"><time datetime="${inv.due.toISOString().slice(0, 10)}">${date.format(inv.due)}</time>${late}</td>
    <td class="col-status"><span class="status" data-status="${s}">${icon[s]}${label[s]}</span></td>
    <td class="num">${money.format(inv.amount)}</td>
    <td class="col-menu"><ui-menu><ui-menu-trigger><button class="btn icon-btn" data-variant="ghost" data-size="sm" type="button" aria-label="Actions for invoice ${inv.id}">${icon.more}</button></ui-menu-trigger><ui-menu-content align="end" hidden>${items}</ui-menu-content></ui-menu></td>
  </tr>`
}

function stateRow(title, text, actions) {
  return `<tr><td class="state-cell" colspan="8"><h2>${title}</h2><p>${text}</p><div class="actions">${actions}</div></td></tr>`
}

function render() {
  if (!loaded) return
  const list = visible()
  const shown = new Set(list.map((inv) => inv.id))
  const kept = (selection.value ?? []).filter((id) => shown.has(id)) // a hidden row can't stay selected
  selection.setAttribute("all-values", list.map((inv) => inv.id).join(","))

  if (!invoices.length) {
    rows.innerHTML = stateRow("No invoices yet", "Invoices you create show up here, with their status and when they're due.", `<a class="btn" href="?">Load the sample invoices</a>`)
  } else if (!list.length) {
    const what = view.q.trim() ? `No invoice matches “${escape(view.q.trim())}”` : "No invoice has this status"
    const filters = view.status.length ? ` with the status ${view.status.map((s) => label[s]).join(" or ")}` : ""
    rows.innerHTML = stateRow(`${what}${view.q.trim() ? filters : ""}`, "Check the spelling, or search all statuses.",
      (view.q.trim() ? `<button class="btn" type="button" data-clear="search">Clear search</button>` : "") +
      (view.status.length ? `<button class="btn" type="button" data-clear="status">Show all statuses</button>` : ""))
  } else {
    rows.innerHTML = list.map(rowHtml).join("")
  }
  queueMicrotask(() => setSelection(kept))

  if (sortSelect.value !== sortValue()) sortSelect.value = sortValue()
  for (const th of document.querySelectorAll("th[data-sort]")) {
    if (th.dataset.sort === view.sort) th.setAttribute("aria-sort", view.dir === "asc" ? "ascending" : "descending")
    else th.removeAttribute("aria-sort")
  }

  const filtered = view.q.trim() || view.status.length
  resultCount.textContent = !invoices.length ? "" : filtered ? `${count(list.length, "invoice", "invoices")} of ${invoices.length}` : count(list.length, "invoice", "invoices")
  $("#shown-total").textContent = list.length ? money.format(list.reduce((total, inv) => total + inv.amount, 0)) : ""

  for (const s of STATUSES) document.querySelector(`[data-count="${s}"]`).textContent = invoices.filter((inv) => statusOf(inv) === s).length
  chips.innerHTML = view.status.map((s) => `<span class="chip">${label[s]}<button type="button" data-remove="${s}" aria-label="Remove filter ${label[s]}"><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></span>`).join("")
    + (view.status.length > 1 ? `<button class="btn" data-variant="ghost" data-size="sm" type="button" data-clear="status">Clear all</button>` : "")
  renderTotals()
}

function renderTotals() {
  const sum = (list) => list.reduce((total, inv) => total + inv.amount, 0)
  const open = invoices.filter((inv) => ["open", "overdue"].includes(statusOf(inv)))
  const late = invoices.filter((inv) => statusOf(inv) === "overdue")
  const paid = invoices.filter((inv) => inv.status === "paid" && inv.paidOn >= at(-30))
  const put = (id, value) => { const el = $(id); el.textContent = value; el.classList.remove("skeleton") }
  put("#total-open", money.format(sum(open))); put("#total-open-note", count(open.length, "invoice", "invoices"))
  put("#total-late", money.format(sum(late))); put("#total-late-note", late.length ? `${count(late.length, "invoice", "invoices")}, the oldest ${count(Math.max(...late.map(daysLate)), "day", "days")} late` : "Nothing overdue")
  put("#total-paid", money.format(sum(paid))); put("#total-paid-note", count(paid.length, "invoice", "invoices"))
}

const skeletonHtml = rows.innerHTML // the skeleton in the HTML, reused on a retry

// Nothing for the first 300ms; once shown, at least 500ms, so a skeleton never flashes
function delayedPending(show, { delay = 300, minVisible = 500 } = {}) {
  let visibleNow = false, shownAt = 0, timer
  return (pending) => {
    clearTimeout(timer)
    if (pending === visibleNow) return Promise.resolve()
    const wait = pending ? delay : Math.max(0, minVisible - (performance.now() - shownAt))
    return new Promise((resolve) => { timer = setTimeout(() => { visibleNow = pending; if (pending) shownAt = performance.now(); show(pending); resolve() }, wait) })
  }
}
const setLoading = delayedPending((on) => { rows.dataset.skeleton = on ? "shown" : "hidden" })

let loaded = false

// The HTML skeleton shows 300ms after the first paint; once shown, it stays 500ms
function firstSkeletonDone() {
  const shown = rows.getAnimations().find((a) => a.animationName === "still-hidden")
  const shownAt = shown?.startTime == null ? 0 : shown.startTime + 300
  const now = document.timeline.currentTime
  return new Promise((resolve) => setTimeout(resolve, now < shownAt ? 0 : shownAt + 500 - now))
}
async function load(request = fetchInvoices()) {
  const first = rows.dataset.skeleton === "first"
  if (!first) {
    rows.innerHTML = skeletonHtml
    rows.dataset.skeleton = "hidden"
    rows.setAttribute("aria-busy", "true")
    resultCount.textContent = "Loading invoices"
    setLoading(true)
  }
  try {
    invoices = await request
    loaded = true
    if (first) await firstSkeletonDone()
    else await setLoading(false)
    rows.removeAttribute("aria-busy")
    rows.dataset.skeleton = "done"
    render()
    const deepLink = new URL(location.href).searchParams.get("invoice")
    if (deepLink) openDetail(deepLink, { push: false })
  } catch {
    if (first) await firstSkeletonDone()
    else await setLoading(false)
    rows.removeAttribute("aria-busy")
    rows.dataset.skeleton = "done"
    rows.innerHTML = stateRow("Couldn't load invoices", "Check your connection, then try again. Nothing you did was lost.", `<button class="btn" type="button" id="retry">Try again</button>`)
    resultCount.textContent = "Couldn't load invoices"
    $("#retry").addEventListener("click", () => load().then(() => $("#table").focus()))
  }
}

// ---------- Search, filters, sort ----------
search.value = view.q
search.addEventListener("input", () => { view.q = search.value; writeUrl(); render() })
search.addEventListener("keydown", (event) => { if (event.key === "Escape" && search.value) { event.preventDefault(); clearSearch() } })
function clearSearch() { search.value = ""; view.q = ""; writeUrl(); render(); search.focus() }
$(".search-clear").addEventListener("click", clearSearch)

function setStatus(next) {
  view.status = STATUSES.filter((s) => next.includes(s))
  if (JSON.stringify(statusSelect.value ?? []) !== JSON.stringify(view.status)) statusSelect.value = view.status
  writeUrl(); render()
}
statusSelect.setAttribute("default-value", view.status.join(","))
statusSelect.addEventListener("valuechange", (event) => setStatus(event.detail.value ?? []))

document.addEventListener("click", (event) => {
  const remove = event.target.closest("[data-remove]")
  if (remove) {
    const neighbour = remove.closest(".chip").nextElementSibling?.querySelector("button") ?? statusSelect.querySelector("button")
    setStatus(view.status.filter((s) => s !== remove.dataset.remove))
    ;(chips.querySelector("button") ?? neighbour ?? statusSelect.querySelector("button")).focus()
  }
  const clear = event.target.closest("[data-clear]")
  if (clear?.dataset.clear === "search") clearSearch()
  if (clear?.dataset.clear === "status") { setStatus([]); statusSelect.querySelector("button").focus() }
})

// The select and the headers are one state. "Issued, newest first" is the order invoices come in, so it is no sort at all
const sortValue = () => (view.sort ? `${view.sort}:${view.dir}` : "issued:desc")
sortSelect.setAttribute("default-value", sortValue())
sortSelect.addEventListener("valuechange", (event) => {
  const value = event.detail.value ?? "issued:desc"
  if (value === sortValue()) return
  const [sort, dir] = value === "issued:desc" ? ["", "asc"] : value.split(":")
  resort(sort, dir)
})
// Each press takes one step: ascending, descending, then the order they came in
const NEXT = { none: "asc", asc: "desc", desc: "none" }
for (const th of document.querySelectorAll("th[data-sort]")) {
  th.querySelector("button").addEventListener("click", () => {
    const key = th.dataset.sort, next = NEXT[view.sort === key ? view.dir : "none"]
    resort(next === "none" ? "" : key, next === "none" ? "asc" : next)
  })
}
function resort(sort, dir) {
  Object.assign(view, { sort, dir }); writeUrl()
  glide(rows, render)
  const name = sort && document.querySelector(`th[data-sort="${sort}"] .sort`).textContent.trim()
  announce(sort ? `Sorted by ${name}, ${dir === "asc" ? "ascending" : "descending"}` : "Not sorted: newest invoices first")
}

// The rows slide to their new places: measured by id, as render() draws them again; 280ms, all landing together
function glide(tbody, reorder) {
  const seen = (box) => box.bottom > 0 && box.top < innerHeight
  const before = new Map([...tbody.rows].map((row) => [row.dataset.id, row.getBoundingClientRect()]))
  reorder()
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
  for (const row of tbody.rows) {
    if (!row.dataset.id) continue
    const now = row.getBoundingClientRect(), was = before.get(row.dataset.id)
    if (!seen(now)) continue
    if (!was || !seen(was)) { // came from off screen: fades in where it lands
      row.animate({ opacity: [0, 1] }, { duration: 200, delay: 80, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" })
      continue
    }
    const dy = was.top - now.top
    if (!dy) continue
    row.style.zIndex = Math.round(Math.abs(dy)) // the one travelling furthest on top
    row.animate({ translate: [`0 ${dy}px`, "0 0"] }, { duration: 280, easing: "cubic-bezier(0.65, 0, 0.25, 1)" })
      .finished.then(() => row.style.zIndex = "", () => {})
  }
}

// The wrapper scrolls sideways only while the table is wider than it: a scrolling frame would stop the header sticking
{
  const wrap = $(".table-wrap"), table = $("#table")
  const wide = new ResizeObserver(() => wrap.toggleAttribute("data-wide", table.offsetWidth > wrap.clientWidth))
  wide.observe(wrap)
  wide.observe(table)
}

// ---------- Selection: count and actions where the toolbar was ----------
// A value set by script fires no valuechange, so every change goes through here
function setSelection(value) { selection.value = value; syncBulk(value) }
selection.addEventListener("valuechange", (event) => syncBulk(event.detail.value))
function syncBulk(value) {
  const n = value.length
  bulk.hidden = n === 0
  tools.hidden = n > 0
  tools.inert = n > 0
  bulk.inert = n === 0
  $("#bulk-count").textContent = `${n} selected`
}
// ---------- One selection model for the mouse and the keys, as in a file manager ----------
// A range runs from the anchor: the last row toggled, or the row focus moved to without Shift.
// It keeps what was selected when the anchor was set, so it can grow and shrink.
let anchor = null, base = []
const selected = () => selection.value ?? []
const shownIds = () => [...rows.querySelectorAll("tr[data-id]")].map((row) => row.dataset.id)
function setAnchor(id) { anchor = id; base = selected() }
function toggleRow(id) {
  const value = selected()
  setSelection(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  setAnchor(id)
}
function extendTo(id) {
  const ids = shownIds()
  if (!ids.includes(anchor)) return toggleRow(id)
  const [from, to] = [ids.indexOf(anchor), ids.indexOf(id)].sort((a, b) => a - b)
  setSelection([...new Set([...base, ...ids.slice(from, to + 1)])])
}
function toggleAllShown() {
  const ids = shownIds()
  const all = ids.length > 0 && ids.every((id) => selected().includes(id))
  setSelection(all ? selected().filter((id) => !ids.includes(id)) : [...new Set([...selected(), ...ids])])
}
rows.addEventListener("click", (event) => { // a box toggles itself; Shift-click on it selects the range
  const box = event.target.closest("ui-checkbox")
  if (!box) return
  const id = box.getAttribute("value")
  queueMicrotask(() => (event.shiftKey ? extendTo(id) : setAnchor(id)))
})
rows.addEventListener("mousedown", (event) => { // Shift-click picks rows, not a run of text
  if (event.shiftKey && event.target.closest("tr[data-id]") && !event.target.closest("input")) event.preventDefault()
})
$("#bulk-clear").addEventListener("click", () => { setSelection([]); $('[parent]').focus() })
$("#bulk-paid").addEventListener("click", () => {
  const chosen = invoices.filter((inv) => (selection.value ?? []).includes(inv.id))
  const payable = chosen.filter((inv) => inv.status === "open")
  const before = payable.map((inv) => [inv, inv.status])
  for (const inv of payable) Object.assign(inv, { status: "paid", paidOn: today })
  setSelection([])
  render()
  $('[parent]').focus()
  const skipped = chosen.length - payable.length
  const title = payable.length
    ? `${count(payable.length, "invoice", "invoices")} marked as paid${skipped ? `, ${skipped} skipped (draft or already paid)` : ""}`
    : "Nothing to mark: drafts and paid invoices were skipped"
  toast(title, payable.length ? { duration: 8000, action: { label: "Undo", onAction: () => { for (const [inv, status] of before) Object.assign(inv, { status, paidOn: null }); render() } } } : {})
})

// ---------- Row actions ----------
deleteDialog.controller = confirmDelete.controller
deleteDialog.addEventListener("payloadchange", (event) => {
  const inv = event.detail.value
  if (inv) deleteDialog.querySelector("ui-alert-dialog-title").textContent = `Delete invoice INV-${inv.id}?`
})

// UI SDK events don't bubble: one listener for every row menu, in the capture phase
rows.addEventListener("action", (event) => {
  const tr = event.target.closest("tr[data-id]")
  const inv = invoices.find((i) => i.id === tr?.dataset.id)
  if (inv) act(inv, event.detail.value, "ui-menu-trigger button")
}, { capture: true })

const closed = (dialog) => Promise.race([ // a dialog hands focus back once it has closed: wait for it
  new Promise((done) => dialog.addEventListener("openchangecomplete", done, { once: true })),
  new Promise((done) => setTimeout(done, 400)),
])

// focusIn: the control in the row that gets focus back after the row is drawn again
async function act(inv, value, focusIn) {
  const refocus = () => rows.querySelector(`tr[data-id="${inv.id}"] ${focusIn}`)?.focus()
  if (value === "paid") {
    Object.assign(inv, { status: "paid", paidOn: today })
    render()
    refocus()
    toast(`Invoice INV-${inv.id} marked as paid`, { duration: 8000, action: { label: "Undo", onAction: () => { Object.assign(inv, { status: "open", paidOn: null }); render() } } })
  }
  if (value === "remind" || value === "send") {
    const sending = new Promise((resolve) => setTimeout(resolve, 1200))
    toast.promise(sending, {
      loading: value === "send" ? `Sending invoice INV-${inv.id}…` : `Sending a reminder to ${inv.client}…`,
      success: value === "send" ? `Invoice INV-${inv.id} sent to ${inv.client}` : `Reminder sent to ${inv.client}`,
      error: { title: "Couldn't send it", description: "Check your connection and try again." },
    })
    if (value === "send") sending.then(() => { inv.status = "open"; render() })
  }
  if (value === "link") {
    const url = `${location.origin}${location.pathname}?invoice=${inv.id}`
    try { await navigator.clipboard.writeText(url); toast("Link copied") } catch { toast("Couldn't copy the link", { description: url }) }
  }
  if (value === "delete") {
    const tr = rows.querySelector(`tr[data-id="${inv.id}"]`)
    if (!(await confirmDelete(inv))) return refocus()
    const neighbour = (tr.nextElementSibling ?? tr.previousElementSibling)?.dataset.id
    await closed(deleteDialog) // then move focus: the row it would go back to is gone
    invoices = invoices.filter((i) => i !== inv)
    render()
    const next = neighbour && rows.querySelector(`tr[data-id="${neighbour}"] ui-menu-trigger button`)
    ;(next ?? $("#table")).focus()
    announce(`Invoice INV-${inv.id} deleted`)
  }
}

// ---------- The detail: its own address, so Back closes it and a link opens it ----------
function fillDetail(inv) {
  const s = statusOf(inv)
  detail.querySelector("ui-dialog-title").textContent = `Invoice INV-${inv.id}`
  detail.querySelector("ui-dialog-description").textContent = inv.client
  $("#detail-list").innerHTML = `
    <div><dt>Status</dt><dd><span class="status" data-status="${s}">${icon[s]}${label[s]}</span></dd></div>
    <div><dt>Issued</dt><dd>${date.format(inv.issued)}</dd></div>
    <div><dt>Due</dt><dd>${date.format(inv.due)}${s === "overdue" ? `<br><span class="late">${count(daysLate(inv), "day", "days")} late</span>` : ""}</dd></div>
    ${inv.paidOn ? `<div><dt>Paid</dt><dd>${date.format(inv.paidOn)}</dd></div>` : ""}
    <div><dt>Amount</dt><dd class="amount">${money.format(inv.amount)}</dd></div>`
  const actions = [
    s === "draft" && ["send", "Send invoice", "primary"],
    (s === "open" || s === "overdue") && ["remind", "Send reminder", ""],
    (s === "open" || s === "overdue") && ["paid", "Mark as paid", "primary"],
  ].filter(Boolean)
  $("#detail-actions").innerHTML = actions.map(([value, text, variant]) => `<button class="btn" ${variant ? `data-variant="${variant}"` : ""} type="button" data-act="${value}">${text}</button>`).join("")
  $("#detail-actions").hidden = !actions.length
}
function invoiceHref(id) {
  const url = new URL(location.href)
  url.searchParams.set("invoice", id)
  return url.search
}

function openDetail(id, { push = true } = {}) {
  const inv = invoices.find((i) => i.id === id)
  if (!inv) return
  fillDetail(inv)
  detail.dataset.invoice = id
  if (push) {
    history.pushState({ invoice: id }, "", invoiceHref(id)) // a new place: Back closes it
  }
  document.title = `Invoice INV-${id} · Invoices`
  // Back to the name that opened it. Safari doesn't focus a clicked button, so "where focus was" isn't enough
  detail.querySelector("ui-dialog-content").finalFocus = rows.querySelector(`[data-open-invoice="${id}"]`)
  detail.open = true
}
// Closing from script fires no openchange: every close that isn't the person's own goes through here
function closeDetail() {
  if (history.state?.invoice) return history.back() // popstate closes it
  dropInvoiceParam()
  detail.open = false
}
function dropInvoiceParam() {
  document.title = "Invoices · Examples"
  const url = new URL(location.href)
  url.searchParams.delete("invoice")
  history.replaceState(history.state, "", url)
}
detail.addEventListener("openchange", (event) => {
  if (event.detail.value) return
  if (history.state?.invoice) history.back() // closed by its button, Escape or a swipe: the same road as Back
  else dropInvoiceParam()
})
addEventListener("popstate", () => {
  const id = new URL(location.href).searchParams.get("invoice")
  if (id) openDetail(id, { push: false })
  else if (detail.open) { dropInvoiceParam(); detail.open = false }
})
// The whole row opens the invoice. The name is the real link, so Tab, Cmd-click, middle click and Copy link work on it;
// a stretched ::after can't do it here, because the sticky name cell would stop it at its own edges.
// Elsewhere on the row, Cmd or Ctrl-click adds the row to the selection and Shift-click selects a range.
rows.addEventListener("click", (event) => {
  const row = event.target.closest("tr[data-id]")
  if (!row) return
  if (event.target.closest("[data-open-invoice]")) {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey) { event.preventDefault(); openDetail(row.dataset.id) }
    return
  }
  if (event.target.closest(".col-check")) { if (!event.target.closest("ui-checkbox")) row.querySelector("ui-checkbox").click(); return } // the whole cell selects
  if (event.target.closest("a, button, input, .col-menu")) return
  if (event.metaKey || event.ctrlKey) return toggleRow(row.dataset.id)
  if (event.shiftKey) return extendTo(row.dataset.id)
  if (!getSelection().isCollapsed && row.contains(getSelection().anchorNode)) return // they were selecting text to copy
  openDetail(row.dataset.id)
})
rows.addEventListener("auxclick", (event) => {
  const row = event.target.closest("tr[data-id]")
  if (event.button === 1 && row && !event.target.closest("a, button, .col-check, .col-menu")) window.open(row.querySelector("[data-open-invoice]").href, "_blank")
})
$("#detail-actions").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-act]")
  const inv = invoices.find((i) => i.id === detail.dataset.invoice)
  if (!button || !inv) return
  closeDetail()
  await closed(detail)
  act(inv, button.dataset.act, ".client-open")
})


// ---------- Keys: the moves people know from mail and file managers ----------
// One table runs the keys and writes the help, so the help can't drift from what the keys do
const SHORTCUTS = [
  { group: "Rows", keys: ["j", "arrowdown"], label: "Next invoice", repeat: true, run: () => moveRow(1) },
  { group: "Rows", keys: ["k", "arrowup"], label: "Previous invoice", repeat: true, run: () => moveRow(-1) },
  { group: "Rows", keys: ["enter"], label: "Open the invoice" }, // the name's own link does it
  { group: "Selection", keys: ["x", "space"], label: "Select or unselect", inRow: true, run: (row) => { toggleRow(row.dataset.id); announceSelection() } },
  { group: "Selection", keys: ["shift+arrowdown", "shift+j"], label: "Extend the selection down", repeat: true, run: () => moveRow(1, true) },
  { group: "Selection", keys: ["shift+arrowup", "shift+k"], label: "Extend the selection up", repeat: true, run: () => moveRow(-1, true) },
  { group: "Selection", keys: ["mod+a"], label: "Select every invoice shown", inTable: true, run: () => { toggleAllShown(); announceSelection() } },
  { group: "Selection", keys: ["escape"], label: "Clear the selection", when: () => selected().length > 0, run: () => { setSelection([]); announce("Selection cleared") } },
  { group: "Selection", hint: [`${formatShortcut("mod")}-click`], label: "Add a row to the selection" },
  { group: "Selection", hint: ["Shift-click"], label: "Select a range of rows" },
  { group: "Page", keys: ["/"], label: "Search", run: () => search.focus() },
  { group: "Page", keys: ["?"], label: "Show these shortcuts", run: () => openShortcuts() },
]
const keyText = (key) => (key === "escape" ? "Esc" : key === "space" ? "Space" : formatShortcut(key))

function currentRow() { return document.activeElement?.closest?.("#rows tr[data-id]") ?? null }
function moveRow(step, extend = false) {
  const list = [...rows.querySelectorAll("tr[data-id]")]
  if (!list.length) return
  const from = currentRow()
  const to = list[from ? Math.min(list.length - 1, Math.max(0, list.indexOf(from) + step)) : step > 0 ? 0 : list.length - 1]
  // Focus stays in its column: the box, the name or the menu
  const column = document.activeElement.closest("ui-checkbox") ? "ui-checkbox" : document.activeElement.closest(".col-menu") ? ".col-menu .btn" : "[data-open-invoice]"
  to.querySelector(column).focus()
  if (extend) { if (anchor === null || !from) setAnchor(from?.dataset.id ?? to.dataset.id); extendTo(to.dataset.id); announceSelection() }
  else setAnchor(to.dataset.id) // the next Shift range starts where focus is
}
function announceSelection() {
  if (!document.activeElement.closest("ui-checkbox")) announce(`${selected().length} selected`) // a box says it itself
}

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing) return
  if (event.target.closest("input, textarea, select, [contenteditable]")) return // typing; the search field handles its own Escape
  if (document.querySelector(":is(ui-dialog-content, ui-alert-dialog-content, ui-menu-content, ui-select-content, ui-popover-content):not([hidden])")) return // an open menu or dialog has the keys
  const row = event.target.closest("#rows tr[data-id]")
  for (const shortcut of SHORTCUTS) {
    const key = shortcut.run && shortcut.keys.find((k) => matchesShortcut(event, k))
    if (!key) continue
    if (event.repeat && !shortcut.repeat) return
    if (shortcut.inRow && !row) continue
    if (shortcut.inTable && !(row || event.target === document.body || event.target.closest("#table"))) continue // elsewhere, Cmd-A selects text
    if (shortcut.when && !shortcut.when()) continue
    if (key.includes("arrow") && !row) continue // arrows scroll the page until a row has focus
    if (key.includes("arrow") && event.target.closest("ui-menu-trigger")) continue // and open a row's menu from its button
    if (key === "space" && event.target.closest("ui-checkbox")) return // the box toggles itself
    event.preventDefault()
    shortcut.run(row)
    return
  }
})

const shortcutsDialog = $("#shortcuts")
$("#shortcut-list").innerHTML = Object.entries(Object.groupBy(SHORTCUTS, (s) => s.group)).map(([group, list]) => `<section>
  <h3 class="group-label">${group}</h3>
  <dl class="group">${list.map((s) => `<div><dt>${s.label}</dt><dd>${(s.hint ?? s.keys.map(keyText)).map((k) => `<kbd class="kbd">${k}</kbd>`).join(" or ")}</dd></div>`).join("")}</dl>
</section>`).join("")
function openShortcuts() {
  shortcutsDialog.querySelector("ui-dialog-content").finalFocus = document.activeElement === document.body ? $("#shortcuts-open") : document.activeElement
  shortcutsDialog.open = true
}
$("#shortcuts-open").addEventListener("click", openShortcuts)

// The request starts now; the rows wait for the parts they set values on
const firstRequest = fetchInvoices()
firstRequest.catch(() => {})
await Promise.all(["ui-checkbox-group", "ui-select", "ui-menu", "ui-dialog", "ui-alert-dialog", "ui-toast-region"].map((tag) => customElements.whenDefined(tag)))
load(firstRequest)
