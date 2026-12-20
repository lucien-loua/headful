// The parts this page uses: each import registers its tags
import "@ui-sdk/web/menu"
import "@ui-sdk/web/popover"
import "@ui-sdk/web/segmented-control"
import "../shared/preferences.js"
import "../shared/touch.js"
import "../shared/states.js"
import { bodies } from "./data.js"
import { carry, still } from "../shared/carry.js"

const $ = (selector) => document.querySelector(selector)
const demo = new URLSearchParams(location.search).get("demo")
const list = $(".stories"), story = $("#story"), text = $("#story-text"), topics = $("#topics")
const cards = [...document.querySelectorAll(".card-link")]
// One way back, in the bar, as on iOS: to the examples from the list, to the list from a story
const homeLink = $(".topbar-home:not(.story-back)"), backLink = $(".topbar .story-back"), barTitle = $("#bar-title")
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
history.scrollRestoration = "manual" // the list comes back where it was, from the state below

// ---------- A pretend server: the text of a story takes a moment; ?demo= makes it slow or fail ----------
const failedOnce = new Set()
async function fetchBody(slug) {
  await wait(demo === "slow" ? 2500 : 400)
  if (demo === "error" && !failedOnce.has(slug)) { failedOnce.add(slug); throw new Error("offline") }
  return bodies[slug]
}

const pieces = (card) => [
  ["picture", () => card.querySelector(".picture"), () => story.querySelector(".picture")], // the frame flies, its hairline with it
  ["title", () => card.querySelector("h3"), () => story.querySelector("h1")],
  ["late", () => null, () => story.querySelector(".story-text")],
]
const reversed = (shared) => shared.map(([name, before, after]) => [name, after, before])

// ---------- One story ----------
let from = null // the card the story came out of; null when the address was opened directly
let loading = 0

function fill(card) {
  const slug = card.dataset.story
  story.querySelector("img").src = card.querySelector("img").src
  story.querySelector(".topic").textContent = card.querySelector(".topic").textContent
  story.querySelector("h1").textContent = card.querySelector("h3").textContent
  story.querySelector(".meta").textContent = `By ${card.querySelector(".author").textContent} · ${card.querySelector(".minutes").textContent} min read`
  document.title = `${card.querySelector("h3").textContent} · Slow Weekend`
  loadBody(slug)
}

async function loadBody(slug) {
  const ticket = ++loading // a story opened after this one wins
  text.setAttribute("aria-busy", "true")
  text.innerHTML = Array.from({ length: 8 }, () => '<div class="line"></div>').join("")
  try {
    const paragraphs = await fetchBody(slug)
    if (ticket !== loading) return
    text.replaceChildren(...paragraphs.map((words) => Object.assign(document.createElement("p"), { textContent: words })))
  } catch {
    if (ticket !== loading) return
    text.innerHTML = `<div class="story-error" role="alert"><p>Couldn’t load the rest of this story. Check your connection, then try again.</p><button class="btn" type="button">Try again</button></div>`
    text.querySelector("button").addEventListener("click", () => loadBody(slug).then(() => story.querySelector("h1").focus({ preventScroll: true })))
  } finally {
    if (ticket === loading) text.removeAttribute("aria-busy")
  }
}

// The address decides what shows. Each change reads it when it runs, not when it was asked for: when Back
// cuts an opening short, the browser still runs the opening's change, and it must not undo the way back.
let shown = null // the story on screen, null for the list
function render() {
  const card = cardFor(new URLSearchParams(location.search).get("story"))
  const slug = card?.dataset.story ?? null
  if (slug === shown) return
  shown = slug
  if (card) {
    fill(card)
    list.hidden = true
    story.hidden = false
    homeLink.hidden = true
    backLink.hidden = false
    barTitle.textContent = card.querySelector("h3").textContent
    scrollTo(0, 0)
    story.querySelector("h1").focus({ preventScroll: true })
  } else {
    loading++ // a text still on its way is no longer wanted
    story.hidden = true
    list.hidden = false
    backLink.hidden = true
    homeLink.hidden = false
    barTitle.textContent = "Slow Weekend"
    document.title = "Stories · Slow Weekend"
    scrollTo(0, history.state?.scrolled ?? 0)
    from?.focus({ preventScroll: true })
  }
}

function openStory(card) {
  from = card
  return carry(pieces(card), render)
}
function closeStory() {
  return carry(from ? reversed(pieces(from)) : [], render)
}

// A plain click opens in place; a new tab or window stays one
$("#cards").addEventListener("click", (event) => {
  const card = event.target.closest(".card-link")
  if (!card || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  history.replaceState({ ...history.state, scrolled: scrollY }, "") // where the list was, for the way back
  history.pushState({ story: card.dataset.story }, "", withParam("story", card.dataset.story))
  openStory(card)
})
// The back link takes the browser's own road when the story was opened from the list
backLink.addEventListener("click", (event) => {
  if (!from || event.metaKey || event.ctrlKey || event.shiftKey) return
  event.preventDefault()
  history.back()
})
addEventListener("popstate", (event) => {
  const slug = event.state?.story
  if (slug) openStory(cardFor(slug))
  else closeStory()
})

// ---------- Topics: the URL keeps the one on show ----------
function showTopic(topic) {
  for (const li of document.querySelectorAll(".cards > li")) li.hidden = topic !== "all" && li.dataset.topic !== topic
}
topics.addEventListener("valuechange", (event) => {
  const topic = event.detail.value
  history.replaceState(history.state, "", withParam("topic", topic === "all" ? null : topic))
  if (!document.startViewTransition || still.matches) return showTopic(topic)
  // Each card moves as itself: the ones that stay slide over, the others fade
  const items = [...document.querySelectorAll(".cards > li")]
  items.forEach((li, i) => { li.style.viewTransitionName = `card-${i}` })
  document.documentElement.classList.add("filtering")
  const transition = document.startViewTransition(() => showTopic(topic))
  transition.finished.finally(() => {
    items.forEach((li) => { li.style.viewTransitionName = "" })
    document.documentElement.classList.remove("filtering")
  })
})

// ---------- Helpers ----------
function cardFor(slug) { return cards.find((card) => card.dataset.story === slug) }
function withParam(name, value) {
  const url = new URL(location.href)
  if (value == null) url.searchParams.delete(name)
  else url.searchParams.set(name, value)
  return url
}

// ---------- First paint: the address decides ----------
const params = new URLSearchParams(location.search)
const topic = params.get("topic")
if (["places", "craft", "food"].includes(topic)) { topics.value = topic; showTopic(topic) }
if (demo === "empty") {
  $("#cards").hidden = true
  topics.hidden = true
  $("#empty").hidden = false
}
render() // a story's own address opens it with no list behind: its back link is then an ordinary link
