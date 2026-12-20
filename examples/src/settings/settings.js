// The parts this page uses: each import registers its tags
import "@ui-sdk/web/alert-dialog"
import "@ui-sdk/web/button"
import "@ui-sdk/web/field"
import "@ui-sdk/web/input"
import "@ui-sdk/web/menu"
import "@ui-sdk/web/popover"
import "@ui-sdk/web/radio"
import "@ui-sdk/web/segmented-control"
import "@ui-sdk/web/select"
import "@ui-sdk/web/switch"
import "@ui-sdk/web/tabs"
import "@ui-sdk/web/textarea"
import "@ui-sdk/web/toast"
import { density } from "../shared/preferences.js"
import "../shared/touch.js"
import "../shared/states.js"
import { toast } from "@ui-sdk/web/toast"
import { announce, matchesShortcut } from "@ui-sdk/core"

const $ = (selector) => document.querySelector(selector)
const demo = new URLSearchParams(location.search).get("demo")
const main = $("#main"), tabs = $("#tabs"), form = $("#profile-form"), fields = $("#profile-fields")
const status = $("#form-status"), discard = $("#discard"), save = $("#save")
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// ---------- A pretend server: every request takes a moment; ?demo= makes them slow or fail ----------
const server = {
  profile: { name: "Hollis Reed", title: "Studio manager", email: "hollis@northwind.studio", timezone: "Europe/Paris", signature: "Thank you for working with Northwind." },
  notifications: { paid: true, overdue: true, viewed: false, weekly: true, reminders: "3" },
  deletion: demo === "deleting" ? addDays(14) : null,
}
const failedOnce = new Set()
async function request(kind, ms = 900) {
  await wait(ms)
  if ((demo === "fail" && kind !== "load") || (demo === "error" && kind === "load")) {
    if (!failedOnce.has(kind)) { failedOnce.add(kind); throw new Error("offline") }
  }
}
function addDays(days) { return new Date(Date.now() + days * 86400000) }
const longDate = new Intl.DateTimeFormat("en", { month: "long", day: "numeric" })

// ---------- The tabs: the URL holds the one on screen; the arrow keys follow the layout ----------
const wide = matchMedia("(min-width: 768px)")
wide.addEventListener("change", () => tabs.setAttribute("orientation", wide.matches ? "vertical" : "horizontal"))
tabs.addEventListener("valuechange", (event) => {
  const url = new URL(location.href)
  if (event.detail.value === "profile") url.searchParams.delete("tab")
  else url.searchParams.set("tab", event.detail.value)
  history.replaceState(null, "", url)
})

// ---------- Loading ----------
let saved = null // what the server holds, to compare the form with
async function load() {
  $("#load-error").hidden = true
  form.hidden = false
  main.setAttribute("aria-busy", "true")
  try {
    await request("load", demo === "slow" ? 2600 : 700)
  } catch {
    main.removeAttribute("aria-busy")
    form.hidden = true
    $("#load-error").hidden = false
    return
  }
  saved = { ...server.profile }
  fillProfile(saved)
  for (const toggle of document.querySelectorAll("ui-switch[name]")) toggle.checked = server.notifications[toggle.getAttribute("name")]
  $("ui-radio-group[name='reminders']").value = server.notifications.reminders
  showDeletion()
  fields.disabled = false
  main.removeAttribute("aria-busy")
  syncDirty()
}
$("#retry-load").addEventListener("click", async () => { await load(); if (!form.hidden) form.elements.name.focus() })

// ---------- Profile: compare with what is saved, keep it through a failure ----------
function fillProfile(values) {
  for (const [name, value] of Object.entries(values)) {
    if (name === "timezone") $("ui-select[name='timezone']").value = value
    else { form.elements[name].value = value; form.elements[name].defaultValue = value }
  }
  countSignature()
}
const current = () => ({ ...Object.fromEntries(["name", "title", "email", "signature"].map((name) => [name, form.elements[name].value])), timezone: $("ui-select[name='timezone']").value })
const isDirty = () => saved !== null && Object.entries(current()).some(([key, value]) => value !== saved[key])
function syncDirty() {
  const dirty = isDirty()
  discard.hidden = !dirty
  if (status.dataset.tone !== "error") status.textContent = dirty ? "Unsaved changes" : ""
}
function countSignature() {
  const { value, maxLength } = form.elements.signature
  $("#signature-count").textContent = `${value.length} of ${maxLength}`
}
form.addEventListener("input", () => { countSignature(); syncDirty() })
$("ui-select[name='timezone']").addEventListener("valuechange", () => queueMicrotask(syncDirty))
form.addEventListener("reset", (event) => {
  event.preventDefault() // back to what is saved, not to what the page first held
  fillProfile(saved)
  status.removeAttribute("data-tone")
  syncDirty()
  announce("Changes discarded")
  form.elements.name.focus()
})
addEventListener("beforeunload", (event) => { if (isDirty()) event.preventDefault() })

// The button waits on the save itself (UI SDK's waitUntil); the form only checks the fields first
save.addEventListener("action", (event) => {
  if (!form.checkValidity()) return // the submit that follows shows each error and focuses the first
  event.detail.waitUntil(saveProfile())
})
form.addEventListener("submit", (event) => event.preventDefault())
async function saveProfile() {
  const next = current()
  status.removeAttribute("data-tone")
  status.textContent = "Saving…"
  try {
    await request("profile")
  } catch {
    status.dataset.tone = "error"
    status.textContent = "Couldn't save. Your changes are still here: try again."
    return
  }
  saved = next
  for (const name of ["name", "title", "email", "signature"]) form.elements[name].defaultValue = next[name]
  status.textContent = ""
  syncDirty()
  toast("Profile saved")
}
document.addEventListener("keydown", (event) => {
  if (!matchesShortcut(event, "mod+s")) return
  event.preventDefault() // never the browser's Save Page
  if (tabs.value === "profile" && !fields.disabled) save.querySelector("button").click()
})

// ---------- Notifications: optimistic, and put back with a retry when the save fails ----------
const labelOf = (control) => control.closest("label").querySelector(".row-text").firstChild.textContent.trim()
for (const toggle of document.querySelectorAll("ui-switch[name]")) {
  toggle.addEventListener("checkedchange", (event) => {
    if (event.detail.reason === "imperative") return // our own revert
    persist(toggle, event.detail.value, `“${labelOf(toggle)}” turned ${event.detail.value ? "on" : "off"}`)
  })
}
const reminders = $("ui-radio-group[name='reminders']")
reminders.addEventListener("valuechange", (event) => {
  if (event.detail.reason === "imperative") return
  const previous = server.notifications.reminders
  persistValue(() => (server.notifications.reminders = event.detail.value), () => (reminders.value = previous), "Reminder setting", () => reminders.value = event.detail.value)
})
async function persist(toggle, value, message) {
  const key = toggle.getAttribute("name")
  toggle.setAttribute("aria-busy", "true")
  try {
    await request(`notify-${key}`, 600)
    server.notifications[key] = value
    announce(message)
  } catch {
    toggle.checked = !value
    toast(`Couldn't turn “${labelOf(toggle)}” ${value ? "on" : "off"}`, { action: { label: "Try again", onAction: () => { toggle.checked = value; persist(toggle, value, message) } } })
  } finally {
    toggle.removeAttribute("aria-busy")
  }
}
async function persistValue(commit, revert, name, again) {
  reminders.setAttribute("aria-busy", "true")
  try {
    await request("notify-reminders", 600)
    commit()
    announce(`${name} saved`)
  } catch {
    revert()
    toast(`Couldn't change the ${name.toLowerCase()}`, { action: { label: "Try again", onAction: () => { again(); persistValue(commit, revert, name, again) } } })
  } finally {
    reminders.removeAttribute("aria-busy")
  }
}

// ---------- Appearance: the theme is wired by preferences.js; density is a UI SDK preference too ----------
const densityControl = $("#density")
densityControl.addEventListener("valuechange", (event) => density.set(event.detail.value, { reason: "press", event }))
function showDensity() { const value = document.documentElement.dataset.density ?? "comfortable"; if (densityControl.value !== value) densityControl.value = value }

// ---------- The account: deleting waits in the dialog, and can be taken back for 14 days ----------
const deleteDialog = $("#delete-account")
const confirmClose = deleteDialog.querySelector("ui-alert-dialog-close[action]")
confirmClose.addEventListener("action", (event) => {
  $("#delete-error").textContent = ""
  const deleting = request("delete", 1200).then(() => { server.deletion = addDays(14) })
  deleting.catch(() => { $("#delete-error").textContent = "Couldn't schedule the deletion. Nothing changed: try again." })
  event.detail.waitUntil(deleting)
})
deleteDialog.addEventListener("openchange", (event) => {
  if (event.detail.value) { $("#delete-error").textContent = ""; return }
  if (server.deletion && $("#deletion-banner").hidden) requestAnimationFrame(() => { showDeletion(); $("#keep-account").focus() })
})
function showDeletion() {
  const scheduled = server.deletion !== null
  $("#deletion-banner").hidden = !scheduled
  $("#delete-trigger").disabled = scheduled
  if (scheduled) {
    $("#deletion-text").textContent = `Northwind Studio will be deleted on ${longDate.format(server.deletion)}, with its invoices and files.`
    $("#account-note").textContent = `Scheduled for deletion on ${longDate.format(server.deletion)}.`
  } else {
    $("#account-note").textContent = "Deletes the studio, its 14 invoices and every file, for everyone in it. You have 14 days to change your mind."
  }
}
$("#keep-account").addEventListener("click", async (event) => {
  const button = event.currentTarget
  button.setAttribute("aria-busy", "true")
  await request("keep", 600).catch(() => {})
  button.removeAttribute("aria-busy")
  server.deletion = null
  showDeletion()
  $("#delete-trigger").focus()
  toast("Your account stays")
})

await Promise.all(["ui-tabs", "ui-field", "ui-switch", "ui-radio-group", "ui-select", "ui-button", "ui-alert-dialog", "ui-toast-region"].map((tag) => customElements.whenDefined(tag)))
density.subscribe(showDensity) // subscribing reads the saved choice back; another tab's choice arrives here too
showDensity()
load()
