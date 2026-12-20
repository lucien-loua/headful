// The parts this page uses: each import registers its tags
import "@ui-sdk/web/menu"
import "@ui-sdk/web/popover"
import "@ui-sdk/web/switch"
import "@ui-sdk/web/toast"
import "../shared/preferences.js"
import "../shared/touch.js"
import "../shared/states.js"
import { toast } from "@ui-sdk/web/toast"

const $ = (selector) => document.querySelector(selector)
const demo = new URLSearchParams(location.search).get("demo")
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const euros = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" })
const stack = $("#stack"), detail = $("#detail"), intro = $("#intro"), history_ = $("#history")
const freeze = $("#freeze"), topUp = $("#top-up"), status = $("#status")
const links = [...stack.querySelectorAll(".pay-card")]

// ---------- A pretend bank: what each card holds, kept in this browser; ?demo= makes requests slow or fail ----------
const cards = {
  meridian: { label: "Balance", balance: 2408.6, days: [
    ["Today", [["Harbour Bakery", "08:12", -6.4], ["Print & Press", "07:40", -48]]],
    ["Yesterday", [["Northwind Studio", "Salary", 1850], ["Lumen Hardware", "17:05", -23.9]]],
    ["This week", [["Saturday market", "Sat", -31.5], ["Ferry kiosk", "Fri", -4]]],
  ] },
  harbour: { label: "Credit left", balance: 14.2, days: [
    ["Today", [["Line 2 · Old Harbour", "08:01", -1.8]]],
    ["Yesterday", [["Line 2 · Lighthouse", "18:22", -1.8], ["Line 7 · Market", "08:14", -1.8]]],
    ["This week", [["Top-up", "Mon", 20]]],
  ] },
  kiln: { label: "Stamps", stamps: 7, days: [
    ["This week", [["Flat white", "Thu", -3.8], ["Filter and a bun", "Tue", -6.2]]],
  ] },
  tidewater: { label: "Saturday 13 March 2027", title: "Day pass", days: [
    ["Before the day", [["Day pass", "Booked in January", -48]]],
  ] },
}
if (demo === "empty") for (const card of Object.values(cards)) Object.assign(card, { days: [], balance: card.balance && 0, stamps: card.stamps && 0 })

const key = `examples:wallet${demo ? `:${demo}` : ""}`
const saved = (() => { try { return JSON.parse(localStorage.getItem(key)) ?? {} } catch { return {} } })()
const mine = { frozen: !!saved.frozen, added: saved.added ?? 0 }
const keep = () => { try { localStorage.setItem(key, JSON.stringify(mine)) } catch {} }

const failedOnce = new Set()
async function request(kind, ms = 600) {
  await wait(demo === "slow" ? 2500 : ms)
  if (demo === "error" && !failedOnce.has(kind)) { failedOnce.add(kind); throw new Error("offline") }
}

// ---------- What the chosen card holds ----------
let shown = null
let loading = 0

const balanceOf = (id) => cards[id].balance + (id === "harbour" ? mine.added : 0)
function showFigures(id) {
  const card = cards[id]
  $("#balance-label").textContent = card.label
  $("#balance").textContent = card.title ?? (card.stamps !== undefined ? `${card.stamps} of 10` : euros.format(balanceOf(id)))
  links.find((a) => a.dataset.card === "harbour").querySelector(".pay-figure").textContent = euros.format(balanceOf("harbour"))
}
function showFrozen() {
  links.find((a) => a.dataset.card === "meridian").toggleAttribute("data-frozen", mine.frozen)
}

async function loadHistory(id) {
  const ticket = ++loading // a card chosen after this one wins
  history_.setAttribute("aria-busy", "true")
  history_.innerHTML = `<ul class="group card history-loading">${"<li><span></span><span></span></li>".repeat(3)}</ul>`
  try {
    await request("history", 400)
    if (ticket !== loading) return
    const days = cards[id].days
    history_.innerHTML = days.length ? days.map(([day, entries], i) => `<section aria-labelledby="day-${i}"><h3 class="group-label" id="day-${i}">${day}</h3><ul class="group card">${entries.map(([what, when, sum]) =>
      `<li><span class="entry-what"><b>${what}</b><small>${when}</small></span><span class="entry-sum"${sum > 0 ? " data-in" : ""}>${sum > 0 ? "+" : ""}${euros.format(Math.abs(sum))}</span></li>`).join("")}</ul></section>`).join("")
      : '<p class="card nothing">Nothing paid with this card yet.</p>'
  } catch {
    if (ticket !== loading) return
    history_.innerHTML = '<div class="card history-error" role="alert"><p>Couldn’t load the history. Check your connection, then try again.</p><button class="btn" type="button">Try again</button></div>'
    history_.querySelector("button").addEventListener("click", () => { loadHistory(id); $("#detail-title").focus({ preventScroll: true }) })
  } finally {
    if (ticket === loading) history_.removeAttribute("aria-busy")
  }
}

// A sample entry code: squares drawn from a fixed sequence, with the three corners such codes have. It encodes nothing
function drawCode() {
  let seed = 7
  const corner = (x, y) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)
  let squares = ""
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    seed = (seed * 48271) % 2147483647
    if (!corner(x, y) && seed % 2) squares += `M${x} ${y}h1v1h-1z`
  }
  for (const [x, y] of [[0, 0], [14, 0], [0, 14]]) squares += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`
  $("#code").innerHTML = `<path d="${squares}"/>`
}

// ---------- Moving the cards: CSS says where each one belongs, and this springs it there from where it is on screen,
// mid-flight included, so pressing again turns it round instead of jumping ----------
const still = matchMedia("(prefers-reduced-motion: reduce)")
const items = links.map((a) => a.parentElement)
const spring = getComputedStyle(document.documentElement).getPropertyValue("--spring")
function arrange(change) {
  const from = items.map((li) => li.getBoundingClientRect()) // includes a spring still running
  for (const li of items) li.getAnimations().forEach((animation) => animation.cancel())
  change()
  if (still.matches) return
  let order = 0
  items.forEach((li, i) => {
    const to = li.getBoundingClientRect(), size = to.width / li.offsetWidth // the scale it rests at, which the animation is under
    const x = (from[i].left - to.left) / size, y = (from[i].top - to.top) / size
    if (Math.abs(x) < 1 && Math.abs(y) < 1) return
    li.animate(
      [{ transform: `translate(${x}px, ${y}px) scale(${from[i].width / to.width})` }, { transform: "none" }],
      // the chosen card leads, the others follow one after the other
      { duration: 550, easing: spring, fill: "backwards", delay: li.hasAttribute("data-chosen") ? 0 : 25 * order++ },
    )
  })
}
new ResizeObserver(() => stack.style.setProperty("--w", `${stack.clientWidth}px`)).observe(stack)

// ---------- The address decides which card is out ----------
const cardInAddress = () => {
  const asked = new URLSearchParams(location.search).get("card")
  return asked && asked in cards ? asked : null
}
function render({ focus = true } = {}) {
  const id = cardInAddress()
  if (id === shown) return
  const before = shown
  shown = id
  const rearrange = () => {
    stack.style.setProperty("--w", `${stack.clientWidth}px`)
    stack.toggleAttribute("data-open", !!id)
    let k = 0
    for (const link of links) {
      const chosen = link.dataset.card === id
      link.parentElement.toggleAttribute("data-chosen", chosen)
      link.parentElement.style.setProperty("--k", id && !chosen ? k++ : 0)
      if (chosen) link.setAttribute("aria-current", "true")
      else link.removeAttribute("aria-current")
    }
    detail.hidden = !id
    intro.hidden = !!id
    if (id && focus) scrollTo(0, 0) // the card rises to the top of the window, not to somewhere scrolled past
  }
  if (focus) arrange(rearrange)
  else rearrange() // the first paint: nothing travels
  if (before && id && !still.matches) detail.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }) // one card's detail for another
  if (!id) {
    loading++
    document.title = "Wallet"
    status.textContent = "All cards"
    if (focus) links.find((a) => a.dataset.card === before)?.focus({ preventScroll: true })
    return
  }
  const name = links.find((a) => a.dataset.card === id).querySelector(".pay-name").textContent
  $("#detail-title").textContent = name
  document.title = `${name} · Wallet`
  status.textContent = ""
  showFigures(id)
  topUp.hidden = id !== "harbour"
  $("#freeze-group").hidden = id !== "meridian"
  $("#stamps").hidden = id !== "kiln"
  $("#code").toggleAttribute("hidden", id !== "tidewater")
  if (id === "kiln") $("#stamps").innerHTML = Array.from({ length: 10 }, (_, i) => `<li${i < cards.kiln.stamps ? " data-full" : ""}></li>`).join("")
  loadHistory(id)
  if (focus) $("#detail-title").focus({ preventScroll: true })
}

let opened = false // whether Back goes to the stack
function go(id) {
  const url = new URL(location.href)
  if (id) url.searchParams.set("card", id)
  else url.searchParams.delete("card")
  // From one card to another the entry is replaced: Back goes to the stack, not through every card looked at
  if (shown && id) history.replaceState(null, "", url)
  else {
    history.pushState(null, "", url)
    opened = !!id
  }
  render()
}
function close() {
  if (opened) { opened = false; history.back() }
  else go(null)
}
const plain = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
stack.addEventListener("click", (event) => {
  const link = event.target.closest(".pay-card")
  if (!link || !plain(event)) return
  event.preventDefault()
  if (link.dataset.card === shown) close() // the card on top goes back; any other comes out
  else go(link.dataset.card)
})
$("#done").addEventListener("click", (event) => {
  if (!plain(event)) return
  event.preventDefault()
  close()
})
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !event.defaultPrevented && shown && !document.querySelector("[data-slot$='-content']:not([hidden])")) close()
})
addEventListener("popstate", () => render())

// ---------- Freeze: the switch moves at once, and comes back if the bank says no ----------
freeze.checked = mine.frozen
freeze.addEventListener("checkedchange", async (event) => {
  const wanted = event.detail.value
  mine.frozen = wanted
  showFrozen()
  freeze.setAttribute("aria-busy", "true")
  try {
    await request("freeze")
    keep()
    status.textContent = wanted ? "Card frozen" : "Card active again"
  } catch {
    mine.frozen = !wanted
    freeze.checked = !wanted
    showFrozen()
    toast.error(wanted ? "Couldn’t freeze the card. It is still active." : "Couldn’t unfreeze the card. It is still frozen.")
  } finally {
    freeze.removeAttribute("aria-busy")
  }
})

topUp.addEventListener("click", async () => {
  if (topUp.getAttribute("aria-busy") === "true") return
  topUp.setAttribute("aria-busy", "true")
  try {
    await request("top-up")
    mine.added += 10
    keep()
    showFigures(shown ?? "harbour")
    status.textContent = `€10 added. ${euros.format(balanceOf("harbour"))} left`
  } catch {
    toast.error("Couldn’t add the €10. You weren’t charged.")
  } finally {
    topUp.removeAttribute("aria-busy")
  }
})

// ---------- First paint ----------
drawCode()
showFrozen()
links.find((a) => a.dataset.card === "harbour").querySelector(".pay-figure").textContent = euros.format(balanceOf("harbour"))
if (demo === "empty") {
  for (const [id, figure] of [["meridian", euros.format(0)], ["harbour", euros.format(balanceOf("harbour"))], ["kiln", "0 of 10"]]) links.find((a) => a.dataset.card === id).querySelector(".pay-figure").textContent = figure
}
render({ focus: false })
