// The parts this page uses: each import registers its tags
import "@ui-sdk/web/alert-dialog"
import "@ui-sdk/web/button"
import "@ui-sdk/web/dialog"
import "@ui-sdk/web/field"
import "@ui-sdk/web/input"
import "@ui-sdk/web/menu"
import "@ui-sdk/web/number-input"
import "@ui-sdk/web/popover"
import "@ui-sdk/web/radio"
import "@ui-sdk/web/scroll-area"
import "@ui-sdk/web/toast"
import "../shared/preferences.js"
import "../shared/touch.js"
import "../shared/states.js"
import { toast } from "@ui-sdk/web/toast"
import { carry } from "../shared/carry.js"

const $ = (selector) => document.querySelector(selector)
const demo = new URLSearchParams(location.search).get("demo")
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const euros = new Intl.NumberFormat("en", { style: "currency", currency: "EUR", maximumFractionDigits: 0 })
const plural = new Intl.PluralRules("en")
const tickets = (n) => `${n} ${plural.select(n) === "one" ? "ticket" : "tickets"}`

const order = $("#order"), typeGroup = $("#ticket-type"), quantity = $("#quantity")
const reserveDialog = $("#reserve"), reserveForm = $("#reserve-form"), reserveSend = $("#reserve-send")
const ticket = $("#ticket"), ticketActions = $("#ticket-actions")

// ---------- A pretend server: stock, a reservation kept in this browser, ?demo= for the other states ----------
const types = {
  day: { name: "Day pass", price: 48 },
  dinner: { name: "Day and dinner", price: 85 },
  student: { name: "Student", price: 20 },
}
const stock = {
  almost: { day: 1, dinner: 0, student: 0 },
  soldout: { day: 0, dinner: 0, student: 0 },
}[demo] ?? { day: 120, dinner: 3, student: 0 }
const storageKey = `examples:event-reservation${demo ? `:${demo}` : ""}`
const failedOnce = new Set()
async function request(kind) {
  await wait(demo === "slow" ? 3000 : 700)
  if (demo === "fail" && !failedOnce.has(kind)) { failedOnce.add(kind); throw new Error("offline") }
}
const saved = () => JSON.parse(localStorage.getItem(storageKey) ?? "null")
{ // a reservation made earlier holds its tickets, as the server's stock would
  const mine = saved()
  if (mine && stock[mine.type] >= mine.quantity) stock[mine.type] -= mine.quantity
}

// ---------- Choosing: what is left decides what can be chosen, and how many ----------
const chosen = () => typeGroup.value
const count = () => quantity.value ?? 1

function showStock() {
  for (const label of typeGroup.querySelectorAll("label")) {
    const id = label.dataset.ticket, left = stock[id]
    const radio = label.querySelector("ui-radio")
    radio.disabled = left === 0
    label.toggleAttribute("data-sold-out", left === 0)
    label.querySelector(".price").textContent = left === 0 ? "Sold out" : euros.format(types[id].price)
    const note = label.querySelector(".note")
    note.dataset.base ??= note.textContent
    note.textContent = left > 0 && left <= 5 ? `${note.dataset.base}. Only ${left} left` : note.dataset.base
  }
  const first = Object.keys(types).find((id) => stock[id] > 0)
  if (!first) return false
  if (!chosen() || stock[chosen()] === 0) typeGroup.value = first
  return true
}

function showOrder() {
  const type = types[chosen()]
  const max = Math.min(4, stock[chosen()])
  quantity.max = max
  if (count() > max) quantity.value = max
  const n = count()
  $("#total-label").textContent = `${n} × ${type.name}`
  $("#total").textContent = euros.format(n * type.price)
  $("#reserve-open").textContent = `Reserve ${tickets(n)}`
  $("#limit-note").textContent = max < 4
    ? `Only ${tickets(max)} left of this kind.`
    : "Four tickets at most per reservation, so more people get one."
}
typeGroup.addEventListener("valuechange", () => queueMicrotask(showOrder))
quantity.addEventListener("valuechange", () => queueMicrotask(showOrder))

// ---------- Reserving: the dialog asks for a name and an email, the button waits on the request ----------
order.addEventListener("submit", (event) => {
  event.preventDefault()
  $("#reserve-title").textContent = `Reserve ${count()} × ${types[chosen()].name}`
  $("#reserve-send-label").textContent = `Reserve ${tickets(count())}`
  $("#reserve-error").textContent = ""
  reserveDialog.open = true
})
reserveSend.addEventListener("action", (event) => {
  if (!reserveForm.checkValidity()) return // the submit that follows shows each error and focuses the first
  event.detail.waitUntil(reserve())
})
reserveForm.addEventListener("submit", (event) => event.preventDefault())

async function reserve() {
  const data = new FormData(reserveForm)
  $("#reserve-error").textContent = ""
  try {
    await request("reserve")
  } catch {
    $("#reserve-error").textContent = "Couldn’t reserve: the connection dropped. Your details are still here, try again."
    return
  }
  const reservation = {
    code: makeCode(), name: data.get("name").trim(), email: data.get("email").trim(),
    type: chosen(), quantity: count(),
  }
  localStorage.setItem(storageKey, JSON.stringify(reservation))
  stock[reservation.type] -= reservation.quantity
  const row = typeGroup.querySelector(`label[data-ticket="${reservation.type}"]`)
  reserveDialog.open = false
  await closed(reserveDialog)
  reserveForm.reset()
  // The chosen row becomes the ticket
  await carry([["ticket", () => row, () => ticket]], () => render(reservation))
  $("#ticket-title").focus()
  toast(`Reserved. Your ${reservation.quantity > 1 ? "tickets are" : "ticket is"} on the way to ${reservation.email}`)
}

// ---------- The ticket ----------
function render(reservation) {
  const any = showStock()
  order.hidden = !!reservation || !any
  $("#sold-out").hidden = !!reservation || any
  ticket.hidden = ticketActions.hidden = !reservation
  if (!reservation) return any && showOrder() // sold out: nothing to total
  const type = types[reservation.type]
  $("#ticket-name").textContent = reservation.name
  $("#ticket-type-out").textContent = `${reservation.quantity} × ${type.name}`
  $("#ticket-due").textContent = euros.format(reservation.quantity * type.price)
  $("#ticket-code").textContent = reservation.code
  $("#barcode").innerHTML = barcode(reservation.code)
  $("#cancel-text").textContent = `${tickets(reservation.quantity)} go back on sale for someone else. You can reserve again while some are left.`
}

// Cancelling: the button waits on the request; a failure keeps the dialog open with the reason
const cancelDialog = $("#cancel")
// The action event fires on the Close part that carries `action`, not on the dialog: events don't bubble
cancelDialog.querySelector("ui-alert-dialog-close[action]").addEventListener("action", (event) => {
  $("#cancel-error").textContent = ""
  const cancelling = request("cancel").catch((error) => {
    $("#cancel-error").textContent = "Couldn’t cancel: the connection dropped. Your tickets are still reserved, try again."
    throw error // keeps the dialog open
  })
  event.detail.waitUntil(cancelling)
  cancelling.then(cancelled, () => {}) // once it has closed
})
async function cancelled() {
  const reservation = saved()
  localStorage.removeItem(storageKey)
  stock[reservation.type] += reservation.quantity
  await closed(cancelDialog)
  const row = () => typeGroup.querySelector(`label[data-ticket="${reservation.type}"]`)
  typeGroup.value = reservation.type
  await carry([["ticket", () => ticket, row]], () => render(null))
  $("#reserve-open").focus()
  toast(`${tickets(reservation.quantity)} cancelled`)
}

// ---------- The waiting list ----------
$("#waitlist-send").addEventListener("action", (event) => {
  const form = $("#waitlist")
  if (!form.checkValidity()) return
  event.detail.waitUntil((async () => {
    await request("waitlist").catch(() => request("waitlist")) // one quiet retry before saying anything
    const email = new FormData(form).get("email").trim()
    form.hidden = true
    $("#waitlist-done").textContent = `Done. We’ll write to ${email} if a ticket comes back on sale.`
  })())
})
$("#waitlist").addEventListener("submit", (event) => event.preventDefault())

// ---------- Add to calendar: a file every calendar opens ----------
function downloadEvent() {
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Examples//Tidewater Day//EN", "BEGIN:VEVENT",
    "UID:tidewater-day-2027@example.com", "DTSTAMP:20261201T000000Z",
    "DTSTART:20270313T093000Z", "DTEND:20270313T180000Z", // Lisbon is on UTC in March
    "SUMMARY:Tidewater Day", "LOCATION:Armazém 7\\, Lisbon",
    "DESCRIPTION:One day of talks about software that stays out of the way.", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n")
  const link = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([ics], { type: "text/calendar" })), download: "tidewater-day.ics",
  })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
$("#calendar").addEventListener("click", downloadEvent)
$("#ticket-calendar").addEventListener("click", downloadEvent)

// ---------- Helpers ----------
function closed(dialog) {
  return new Promise((resolve) => {
    const done = () => { dialog.removeEventListener("openchangecomplete", done); resolve() }
    dialog.addEventListener("openchangecomplete", done)
    setTimeout(done, 600) // in case it was already closed
  })
}
function makeCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // no 0/O or 1/I to misread at the door
  return "TWD-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => letters[n % letters.length]).join("")
}
// A decorative barcode drawn from the code: the code itself is written under it
function barcode(code) {
  let x = 0, bars = ""
  for (const char of code + code) {
    const n = char.charCodeAt(0)
    for (const width of [1 + (n % 3), 1 + ((n >> 2) % 2), 1 + ((n >> 3) % 3)]) {
      bars += `<rect x="${x}" width="${width}" height="40"/>`
      x += width + 1 + ((n >> 1) % 2)
    }
  }
  return bars.replace(/<rect x="(\d+)"/g, (_, at) => `<rect x="${(at * 120 / x).toFixed(2)}"`).replace(/width="(\d)"/g, (_, w) => `width="${(w * 120 / x).toFixed(2)}"`)
}

// ---------- First paint ----------
await customElements.whenDefined("ui-radio-group")
await customElements.whenDefined("ui-number-input")
render(saved())
