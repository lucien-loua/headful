// The parts this page uses: each import registers its tags
import "@ui-sdk/web/checkbox"
import "@ui-sdk/web/collapsible"
import "@ui-sdk/web/menu"
import "@ui-sdk/web/popover"
import "@ui-sdk/web/toast"
import "../shared/preferences.js"
import "../shared/touch.js"
import "../shared/states.js"
import { createSwipeActions } from "@ui-sdk/core"
import { toast } from "@ui-sdk/web/toast"

const $ = (selector) => document.querySelector(selector)
const demo = new URLSearchParams(location.search).get("demo")
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const still = matchMedia("(prefers-reduced-motion: reduce)")
const rows = $("#rows"), doneRows = $("#done-rows"), list = $("#list"), title = $("#list-title")
const input = $("#add-title"), status = $("#status"), tiles = [...document.querySelectorAll(".tile")]

// ---------- A pretend server: the lists live in this browser; ?demo= makes it slow, empty or fail to save ----------
const seed = [
  ["today", "Call the printer about the spring catalogue", "Before 11:00"],
  ["today", "Send Hollis the signed quote"],
  ["today", "Water the fig tree"],
  ["today", "Book the van for Saturday", "Ask for the one with a ramp"],
  ["groceries", "Sourdough starter flour"],
  ["groceries", "Lemons", "Six, for the preserve"],
  ["groceries", "Oat milk"],
  ["studio", "Order 40 kraft envelopes"],
  ["studio", "Photograph the new indigo samples", "Morning light, north window"],
  ["studio", "Back up the camera cards"],
  ["lisbon", "Tidewater Day ticket", "Saturday 13 March"],
  ["lisbon", "Passport expires in August: renew"],
  ["lisbon", "Charger and adapter"],
].map(([list, title, note], i) => ({ id: `s${i}`, list, title, note, done: false, flagged: i === 1 }))

const key = `examples:reminders${demo ? `:${demo}` : ""}`
const read = () => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
let items = read() ?? (demo === "empty" ? seed.map((item) => ({ ...item, done: true })) : seed)
const save = () => { try { localStorage.setItem(key, JSON.stringify(items.filter((i) => !i.failed))) } catch {} }

let failedOnce = false
async function send() {
  await wait(400)
  if (demo === "error" && !failedOnce) { failedOnce = true; throw new Error("offline") }
}

// ---------- Which list: the address says ----------
let current = "today"
const listFromAddress = () => {
  const asked = new URLSearchParams(location.search).get("list")
  return tiles.some((t) => t.dataset.list === asked) ? asked : "today"
}
const tileFor = (name) => tiles.find((t) => t.dataset.list === name)

// ---------- Swipe to delete: UI SDK's swipe actions keep the row under the finger, resist past the button, read the
// flick, run Delete on a long swipe and open the actions from the keyboard with the arrows. The page draws the state ----------
const swiped = { open: null, draft: null }
const rowFor = (id) => document.querySelector(`.row[data-id="${id}"]`)
const swipe = createSwipeActions(
  { store: { get: () => swiped, set: (patch) => { Object.assign(swiped, patch); paint() } }, onDestroy: () => {} },
  { key: "open", draft: "draft", onFullSwipe: (id) => { remove(rowFor(id)); return true } },
)
function paint() {
  for (const li of document.querySelectorAll(".row")) {
    const id = li.dataset.id
    const attrs = swipe.contentAttrs(swiped, id)
    li.style.setProperty("--swipe-x", `${swipe.offset(swiped, id)}px`)
    for (const name of ["data-swipe", "data-swiping", "data-full"]) li.toggleAttribute(name, attrs[name] !== undefined)
    li.querySelector(".row-actions").inert = swipe.actionsAttrs(swiped, id, "end").inert !== undefined
  }
}

// ---------- Rows ----------
const flag = '<svg class="row-flag" role="img" aria-label="Flagged" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M5 3a1 1 0 0 1 2 0v.3c4-2 7 2.200 12 .2a1 1 0 0 1 1.400.9v9.200a1 1 0 0 1-.600.9c-5.600 2.400-8.600-2-12.800 0V21a1 1 0 0 1-2 0Z"/></svg>'
const dots = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="19" cy="12" r="1.800"/></svg>'

function row(item) {
  const li = document.createElement("li")
  li.className = item.done ? "row done-row" : "row"
  li.dataset.id = item.id
  li.innerHTML = `<div class="row-clip"><div class="row-actions" inert><button class="row-delete" type="button">Delete</button></div><div class="row-front">
    <ui-checkbox class="check"${item.done ? " default-checked data-checked" : ""}><ui-checkbox-indicator></ui-checkbox-indicator></ui-checkbox>
    <span class="row-text"><span class="row-title"></span></span>${item.flagged ? flag : ""}
    <ui-menu><ui-menu-trigger><button class="btn icon-btn row-more" data-variant="ghost" type="button">${dots}</button></ui-menu-trigger>
      <ui-menu-content align="end" hidden><ui-menu-item value="flag">${item.flagged ? "Remove flag" : "Flag"}</ui-menu-item><ui-menu-item value="delete" data-variant="danger">Delete</ui-menu-item></ui-menu-content></ui-menu>
  </div></div>`
  // Words people typed go in as text, never as markup
  li.querySelector(".row-title").textContent = item.title
  li.querySelector(".check").setAttribute("aria-label", item.title)
  li.querySelector(".row-more").setAttribute("aria-label", `Actions for ${item.title}`)
  const text = li.querySelector(".row-text")
  if (item.note) text.append(Object.assign(document.createElement("span"), { className: "row-note", textContent: item.note }))
  if (item.failed) {
    text.insertAdjacentHTML("beforeend", '<span class="row-failed" role="alert">Not saved.<button type="button">Retry</button></span>')
    text.querySelector("button").addEventListener("click", () => store(item))
  }
  swipe.bindRow(li, item.id)
  swipe.bindActions(li.querySelector(".row-actions"), item.id, "end")
  li.querySelector(".row-front").addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" && !event.target.closest("ui-checkbox, ui-menu")) swipe.pointerdown(event, item.id, li)
  })
  li.addEventListener("keydown", (event) => { if (!event.target.closest("ui-menu")) swipe.keydown(event, item.id) })
  return li
}

function render() {
  swipe.close()
  const mine = items.filter((i) => i.list === current)
  const open = mine.filter((i) => !i.done), done = mine.filter((i) => i.done)
  rows.removeAttribute("aria-busy")
  rows.replaceChildren(...open.map(row))
  doneRows.replaceChildren(...done.map(row))
  $("#all-done").hidden = open.length > 0
  $("#completed").hidden = done.length === 0
  $("#completed-count").textContent = `Completed (${done.length})`
  counts()
}

function counts() {
  for (const tile of tiles) {
    const left = items.filter((i) => i.list === tile.dataset.list && !i.done).length
    tile.querySelector(".tile-count").textContent = left
    tile.setAttribute("aria-label", `${tile.querySelector(".tile-name").textContent}, ${left} left`)
  }
}

function show(name) {
  clearPending()
  current = name
  const tile = tileFor(name)
  for (const t of tiles) t.toggleAttribute("aria-current", t === tile)
  tile.setAttribute("aria-current", "page")
  list.dataset.tint = tile.dataset.tint
  title.textContent = tile.querySelector(".tile-name").textContent
  input.setAttribute("aria-label", `New reminder in ${title.textContent}`)
  document.title = `Reminders · ${title.textContent}`
  if (loaded) render()
}

// ---------- A row leaves: it folds shut, then the list is drawn again and focus goes to its neighbour ----------
async function leave(li, change) {
  const neighbour = (li.nextElementSibling ?? li.previousElementSibling)?.dataset.id
  li.dataset.leaving = ""
  await wait(still.matches ? 200 : 280)
  const hadFocus = li.contains(document.activeElement) // read late: a menu has given focus back to its button by now
  change()
  save()
  render()
  if (!hadFocus) return
  await new Promise(requestAnimationFrame) // a new ui-checkbox takes focus once UI SDK has written its attributes
  const next = neighbour && rows.querySelector(`[data-id="${neighbour}"] .check`)
  ;(next ?? input).focus()
}

// ---------- Ticking: the row waits a moment, so a slip can be unticked, then goes to Completed ----------
const pending = new Map()
function clearPending() {
  for (const [id, timer] of pending) {
    clearTimeout(timer)
    const item = items.find((i) => i.id === id)
    if (item) item.done = !item.done // what was ticked stays ticked when the list changes
  }
  if (pending.size) save()
  pending.clear()
}

function onCheck(event) {
  const li = event.target.closest(".row")
  if (!li) return
  const item = items.find((i) => i.id === li.dataset.id)
  const checked = event.detail.value ?? event.target.checked
  clearTimeout(pending.get(item.id))
  pending.delete(item.id)
  if (checked === item.done) return // unticked in time
  pending.set(item.id, setTimeout(() => {
    pending.delete(item.id)
    leave(li, () => { item.done = checked })
    status.textContent = `${item.title}: ${checked ? "completed" : "back in the list"}`
  }, 1200))
}
rows.addEventListener("checkedchange", onCheck, { capture: true })
doneRows.addEventListener("checkedchange", onCheck, { capture: true })

// ---------- Deleting, with a way back ----------
function remove(li) {
  const item = items.find((i) => i.id === li.dataset.id)
  clearTimeout(pending.get(item.id))
  pending.delete(item.id)
  let at
  leave(li, () => {
    at = items.indexOf(item)
    items.splice(at, 1)
  }).then(() => {
    toast(`Deleted “${item.title}”`, { duration: 8000, action: { label: "Undo", onAction: () => { items.splice(at, 0, item); save(); render() } } })
  })
}

// UI SDK events don't bubble: one listener for every row menu, in the capture phase
function onAction(event) {
  const li = event.target.closest(".row")
  const value = event.detail.value
  if (value === "delete") remove(li)
  if (value === "flag") {
    const item = items.find((i) => i.id === li.dataset.id)
    item.flagged = !item.flagged
    save()
    const scope = li.parentElement
    render()
    requestAnimationFrame(() => scope.querySelector(`[data-id="${item.id}"] .row-more`)?.focus())
  }
}
for (const ul of [rows, doneRows]) {
  ul.addEventListener("action", onAction, { capture: true })
  ul.addEventListener("click", (event) => { if (event.target.closest(".row-delete")) remove(event.target.closest(".row")) })
}

// ---------- Adding ----------
async function store(item) {
  item.failed = false
  if (item.list === current) render()
  try {
    await send()
    save()
  } catch {
    item.failed = true
    if (item.list === current) render()
  }
}
$("#add").addEventListener("submit", (event) => {
  event.preventDefault()
  const words = input.value.trim()
  if (!words || !loaded) return input.focus()
  const item = { id: `n${Date.now()}`, list: current, title: words, done: false, flagged: false }
  items.push(item)
  input.value = ""
  input.focus()
  store(item)
  const li = rows.querySelector(`[data-id="${item.id}"]`)
  li.dataset.entering = ""
  li.offsetHeight // the folded state is painted once, so it can open
  delete li.dataset.entering
  status.textContent = `Added ${words}`
})

// ---------- Moving between lists ----------
$("#tiles").addEventListener("click", (event) => {
  const tile = event.target.closest(".tile")
  if (!tile || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (tile.dataset.list === current) return
  const url = new URL(location.href)
  url.searchParams.set("list", tile.dataset.list)
  history.pushState(null, "", url)
  show(tile.dataset.list)
})
addEventListener("popstate", () => show(listFromAddress()))
addEventListener("pagehide", clearPending)

// ---------- First load ----------
let loaded = false
show(listFromAddress())
await wait(demo === "slow" ? 2500 : 150)
loaded = true
render()
