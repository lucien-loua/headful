// The parts this page uses: each import registers its tags
import "@ui-sdk/web/drawer"
import "@ui-sdk/web/menu"
import "@ui-sdk/web/popover"
import "@ui-sdk/web/slider"
import "@ui-sdk/web/toast"
import "../shared/preferences.js"
import "../shared/touch.js"
import "../shared/states.js"
import { toast } from "@ui-sdk/web/toast"
import { carry } from "../shared/carry.js"

const $ = (selector) => document.querySelector(selector)
const demo = new URLSearchParams(location.search).get("demo")
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// ---------- The library. There is no sound: a clock stands in for the audio, and the interface is what's on show ----------
const album = (id, title, artist, year, color, tracks) => ({ id, title, artist, year, color, cover: `/pictures/${id}.svg`, tracks: tracks.map(([name, seconds]) => ({ name, seconds })) })
const albums = [
  album("harbour", "Five in the Morning", "Lena Ortiz", 2026, "#4f6f9c", [["Nets", 214], ["The first boat", 187], ["Ice and salt", 243], ["Gulls", 158], ["Sold before seven", 201]]),
  album("kiln", "Three Days of Fire", "Weil & the Potters", 2025, "#a8482f", [["Pine", 196], ["Draught", 232], ["White heat", 268], ["Cooling", 301]]),
  album("indigo", "Blue in a Breath", "Kofi Mensah", 2026, "#5b63b4", [["Vat", 176], ["Dip", 204], ["Air", 189], ["Second dip", 222], ["Rinse", 145]]),
  album("ferry", "Last Ferry", "Ilha Verde", 2024, "#3f8a79", [["Gangway", 133], ["The goat", 208], ["Crossing", 312], ["Lights ashore", 240]]),
  album("bread", "Before the Sun", "Ana Prado", 2025, "#b88428", [["Starter", 165], ["Four loaves", 219], ["One lamp", 197], ["Queue at seven", 183]]),
  album("market", "Midnight Grill", "Mei Lin Quartet", 2026, "#453a74", [["Accordion", 228], ["Forty grills", 194], ["The sauce", 256], ["Closing time", 289]]),
]
const byId = (id) => albums.find((a) => a.id === id)
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`

// ---------- The player ----------
const mini = $("#mini"), seek = $("#seek"), status = $("#status")
const now = { album: null, queue: [], at: 0, position: 0, playing: false }
const track = () => now.album.tracks[now.queue[now.at]]
let ticking = 0, last = 0, seeking = false, failed = false

function setPlaying(playing) {
  now.playing = playing
  document.body.toggleAttribute("data-playing", playing)
  for (const button of [$("#play"), $("#mini-play")]) {
    button.toggleAttribute("data-on", playing)
    button.setAttribute("aria-label", playing ? "Pause" : "Play")
  }
  clearInterval(ticking)
  if (!playing) return
  last = performance.now()
  ticking = setInterval(() => {
    const time = performance.now()
    now.position += (time - last) / 1000
    last = time
    if (now.position >= track().seconds) skip(1)
    else showPosition()
  }, 250)
}

function showPosition() {
  const length = track().seconds, position = Math.min(now.position, length)
  if (seeking) return // held: the bar and the times are the finger's
  seek.value = Math.floor(position)
  $("#elapsed").textContent = clock(position)
  $("#remaining").textContent = `−${clock(length - Math.floor(position))}`
}

function showTrack() {
  const { album } = now, { name } = track()
  for (const id of ["#mini-cover", "#now-cover"]) $(id).src = album.cover
  $("#mini-title").textContent = name
  $("#now-title").textContent = name
  $("#mini-artist").textContent = album.artist
  $("#now-artist").textContent = album.artist
  $("#player").style.setProperty("--album", album.color)
  seeking = false
  seek.max = track().seconds
  for (const input of seek.querySelectorAll("input")) input.setAttribute("aria-valuetext", clock(now.position))
  showPosition()
  markCurrent()
  status.textContent = `${name}, ${album.artist}`
}

async function start(album, index, queue) {
  now.album = album
  now.queue = queue ?? album.tracks.map((_, i) => i)
  now.at = Math.max(0, now.queue.indexOf(index))
  now.position = 0
  mini.hidden = false
  showTrack()
  if (demo === "error" && !failed) {
    failed = true
    setPlaying(false)
    toast.error(`Couldn’t play “${track().name}”`, { duration: 8000, action: { label: "Try again", onAction: () => setPlaying(true) } })
    return
  }
  setPlaying(true)
}
const toggle = () => now.album && setPlaying(!now.playing)
function skip(step) {
  if (!now.album) return
  // Back, a few seconds in, starts the track again, as players do
  if (step < 0 && now.position > 3) now.position = 0
  else {
    const next = now.at + step
    if (next >= now.queue.length) { now.position = 0; setPlaying(false); return showPosition() }
    now.at = Math.max(0, next)
    now.position = 0
  }
  showTrack()
}

for (const id of ["#play", "#mini-play"]) $(id).addEventListener("click", toggle)
for (const id of ["#next", "#mini-next"]) $(id).addEventListener("click", () => skip(1))
$("#prev").addEventListener("click", () => skip(-1))
// While the bar is held, the clock leaves it alone and the times follow the finger
seek.addEventListener("valuechange", (event) => {
  seeking = true
  $("#elapsed").textContent = clock(event.detail.value)
  $("#remaining").textContent = `−${clock(track().seconds - event.detail.value)}`
})
seek.addEventListener("valuecommit", (event) => {
  seeking = false
  now.position = event.detail.value
  last = performance.now()
  showPosition()
})
// Space plays and pauses, where it isn't already some control's key
addEventListener("keydown", (event) => {
  if (event.code !== "Space" || event.repeat || event.defaultPrevented || !now.album) return
  if (event.target.closest("button, a, input, textarea, [role='slider'], [role^='menuitem']")) return
  event.preventDefault()
  toggle()
})

// ---------- Library and album: the address says which ----------
const library = $("#library"), page = $("#album"), back = $(".album-back"), home = $(".home-link"), barTitle = $("#bar-title")
let shown = null // the album on screen
let loaded = false

function markCurrent() {
  if (!shown) return
  const current = now.album === shown ? now.queue[now.at] : -1
  for (const [i, button] of [...page.querySelectorAll(".track")].entries()) {
    const on = i === current
    button.toggleAttribute("aria-current", on)
    if (on) button.setAttribute("aria-current", "true")
    button.querySelector(".track-number").innerHTML = on ? '<span class="levels" aria-hidden="true"><i></i><i></i><i></i></span>' : i + 1
  }
}

function fillAlbum(a) {
  $("#album-cover").src = a.cover
  $("#album-title").textContent = a.title
  $("#album-artist").textContent = a.artist
  $("#album-facts").textContent = `${a.year} · ${a.tracks.length} songs, ${Math.round(a.tracks.reduce((sum, t) => sum + t.seconds, 0) / 60)} minutes`
  $("#tracks").innerHTML = a.tracks.map((t, i) => `<li><button class="track" type="button" data-index="${i}"><span class="track-number">${i + 1}</span><span class="track-title">${t.name}</span><span class="track-time">${clock(t.seconds)}</span></button></li>`).join("")
}

const albumInAddress = () => (loaded && byId(new URLSearchParams(location.search).get("album"))) || null
function render({ focus = true } = {}) {
  const a = albumInAddress()
  if (a === shown) return
  const before = shown
  shown = a
  if (a) fillAlbum(a)
  library.hidden = !!a
  page.hidden = !a
  back.hidden = !a
  home.hidden = !!a
  barTitle.textContent = a ? a.title : "Music"
  document.title = a ? `${a.title} · Music` : "Music"
  // The bar's title follows whichever heading is on screen
  $("#main").toggleAttribute("data-page-title", !a)
  page.toggleAttribute("data-page-title", !!a)
  markCurrent()
  scrollTo(0, a ? 0 : history.state?.scrolled ?? 0)
  if (focus) (a ? $("#album-title") : $(`.album-link[data-album="${before.id}"]`))?.focus({ preventScroll: true })
}

// The cover travels between the grid and the album's page
const coverInGrid = (id) => () => $(`.album-link[data-album="${id}"] .cover`)
function move() {
  const next = albumInAddress()
  if (next === shown) return
  const id = (next ?? shown).id
  const big = () => $("#album-cover")
  carry([["cover", next ? coverInGrid(id) : big, next ? big : coverInGrid(id)]], render)
}

const plain = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
let opened = false
$("#albums").addEventListener("click", (event) => {
  const link = event.target.closest(".album-link")
  if (!link || !plain(event)) return
  event.preventDefault()
  history.replaceState({ scrolled: scrollY }, "")
  const url = new URL(location.href)
  url.searchParams.set("album", link.dataset.album)
  history.pushState(null, "", url)
  opened = true
  move()
})
back.addEventListener("click", (event) => {
  if (!opened || !plain(event)) return
  event.preventDefault()
  opened = false
  history.back()
})
addEventListener("popstate", move)

$("#tracks").addEventListener("click", (event) => {
  const button = event.target.closest(".track")
  if (!button) return
  const index = Number(button.dataset.index)
  if (now.album === shown && now.queue[now.at] === index) toggle()
  else start(shown, index)
})
$("#album-play").addEventListener("click", () => start(shown, 0))
$("#album-shuffle").addEventListener("click", () => {
  const queue = shown.tracks.map((_, i) => i)
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[queue[i], queue[j]] = [queue[j], queue[i]]
  }
  start(shown, queue[0], queue)
})

// ---------- First load ----------
await wait(demo === "slow" ? 2500 : 150)
loaded = true
const grid = $("#albums")
grid.removeAttribute("aria-busy")
grid.innerHTML = demo === "empty" ? "" : albums.map((a) => `<li><a class="album-link" href="?album=${a.id}" data-album="${a.id}"><img class="cover" src="${a.cover}" width="400" height="400" alt=""><b>${a.title}</b><span>${a.artist}</span></a></li>`).join("")
$("#empty").hidden = demo !== "empty"
render({ focus: false })
