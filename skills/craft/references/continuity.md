# Nothing Vanishes to Come Back Elsewhere

Press a small player: the bar disappears and a full-screen one slams in, and the eye has to find the cover and the buttons all over again. With continuity, the cover grows to the middle while the title and the buttons slide to their new places. What was pressed becomes what opens, and closing goes back the same way.

The examples use the browser's view transitions, plain CSS and small functions, with no library. Where the browser has no view transitions, or with reduced motion, the change is simply instant.

**Contents**
- [Where It Pays](#where-it-pays)
- [Three Rules](#three-rules)
- [Carry an Element Across](#carry-an-element-across)
- [A Card That Becomes a Page](#a-card-that-becomes-a-page)
- [The Other Patterns](#the-other-patterns)
- [A Tab Pill That Stretches](#a-tab-pill-that-stretches)
- [Between Two Pages](#between-two-pages)
- [Traps](#traps)
- [Check](#check)

## Where It Pays

Not on every route. Start with the paths people take often and where something clearly exists on both sides: list to detail, search, a player. A settings page that replaces another shares nothing: switch at once.

| Pattern | What carries over |
| --- | --- |
| List to page | The row's title becomes the heading; the old heading tucks into the back button |
| Card | The thumbnail grows into the main picture, the card into the page |
| Player | Cover, title and buttons go from the bar to the full player |
| Search | The field rises to the top; matching rows move up, the others fade |
| Chart | The bars of the small chart become the bars of the detailed one |
| Menu | It opens out of its button ([ui-sdk.md](ui-sdk.md#motion-recipes)); a new item arrives on top and pushes the others down |
| Tabs | The pill stretches towards the new tab, then settles |

## Three Rules

1. **Find what exists on both sides**: a title, a cover, a button, the bars of a chart. Move those from their old place to the new one instead of fading one screen into the other.
2. **What is new waits.** Lyrics, a scrubber, the body of the article appear once the shared pieces are past halfway, or everything moves at once and nothing can be followed.
3. **Back is the same path, the other way.** Close button, Escape, the browser's Back, a pull down: all four retrace the opening, so people land where they left.

Start fast and settle slowly (`cubic-bezier(0.32, 0.72, 0, 1)`): about 450ms on a phone, 320ms on a desktop, where the eye has further to go but the hand doesn't wait.

## Carry an Element Across

A view transition photographs the page, makes the change, then moves every named element from its old picture to its new one. The names are only there during the transition: the same name on two visible elements cancels it.

```js
const still = matchMedia("(prefers-reduced-motion: reduce)")
let named = []
let running

// shared: [name, the element before, the element after] for each piece. Both are functions, read at the right moment.
async function carry(shared, change) {
  if (!document.startViewTransition || still.matches) return change()
  const clear = () => named.splice(0).forEach((el) => { el.style.viewTransitionName = "" })
  const give = (el, name) => {
    if (!el) return // missing on one side: it fades
    el.style.viewTransitionName = name
    named.push(el)
  }
  clear() // a transition still running ends here, at its final state
  for (const [name, before] of shared) give(before(), name)
  const transition = (running = document.startViewTransition(async () => {
    clear()
    await change() // the DOM must be updated when this ends: await nextTick() in Vue, flushSync in React
    for (const [name, , after] of shared) give(after(), name)
  }))
  transition.ready.catch(() => {}) // rejects when the next transition cuts this one short
  await transition.finished
  if (running === transition) clear()
}
```

```css
::view-transition-group(*) { animation-duration: 450ms; animation-timing-function: cubic-bezier(0.32, 0.72, 0, 1); }
@media (hover: hover) and (pointer: fine) { ::view-transition-group(*) { animation-duration: 320ms; } }
::view-transition-old(root), ::view-transition-new(root) { animation-duration: 200ms; }

/* Pictures of two shapes: fill the moving box, and cut what sticks out of it, which the browser does not do by itself */
::view-transition-old(picture), ::view-transition-new(picture) { height: 100%; object-fit: cover; overflow: clip; }
/* Text travels at its real size, never stretched */
::view-transition-old(title), ::view-transition-new(title) { height: 100%; object-fit: none; object-position: left top; }

/* What is only on one side: in after halfway, out at once */
::view-transition-new(late):only-child { animation: late-in 200ms 180ms both; }
::view-transition-old(late):only-child { animation: late-in 100ms reverse both; }
@keyframes late-in { from { opacity: 0; translate: 0 8px; } }
```

Give the text elements `width: fit-content`, so that the box that travels is the text and not its whole line.

A rounded picture travels as a square photograph: give its corners back, on the moving box and on both pictures, since Safari only rounds the pictures. And when the two sides crop the same picture differently (4:3 in a card, 2:1 in a page), the default cross-fade adds the two crops together, and whatever sits at a different place in each, a sun or a face, shows twice. Keep the new picture solid underneath and fade the old one out early, while it is still small:

```css
::view-transition-group(picture) { border-radius: 14px; overflow: clip; }   /* the picture's own radius */
::view-transition-old(picture), ::view-transition-new(picture) { border-radius: 14px; }
::view-transition-new(picture) { animation: none; }
::view-transition-old(picture) { z-index: 1; animation: picture-out 140ms ease both; mix-blend-mode: normal; }
@keyframes picture-out { to { opacity: 0; } }
```

Check both in a frame caught about 100ms into the move, in Chrome and in Safari: the corners stay round and nothing shows twice.

## A Card That Becomes a Page

```html
<main class="stories">
  <a class="card" href="/stories/harbour"><img src="/harbour-small.jpg" width="400" height="300" alt=""><h3>The harbour at five</h3></a>
  <!-- … -->
</main>
<article class="story" hidden>
  <a class="story-back" href="/stories">Stories</a>
  <img width="1600" height="700" alt="">
  <h1 tabindex="-1"></h1>
  <p class="story-text"></p>
</article>
```

```js
const list = document.querySelector(".stories")
const story = document.querySelector(".story")
const cards = [...list.querySelectorAll(".card")]
let from = null // the card the story came out of
let shown = null // the card whose story is on screen

const pieces = (card) => [
  ["picture", () => card.querySelector("img"), () => story.querySelector("img")],
  ["title", () => card.querySelector("h3"), () => story.querySelector("h1")],
  ["late", () => null, () => story.querySelector(".story-text")],
]
const reversed = (shared) => shared.map(([name, before, after]) => [name, after, before])

// The address decides, read when the change runs: Back can cut an opening short, and the browser
// still runs the opening's change afterwards, which must not undo the way back.
function render() {
  const card = cards.find((c) => c.href === location.href) ?? null
  if (card === shown) return
  shown = card
  list.hidden = !!card
  story.hidden = !card
  if (card) {
    fill(story, card) // its picture, title and text
    scrollTo(0, 0)
    story.querySelector("h1").focus({ preventScroll: true })
  } else {
    scrollTo(0, history.state?.scrolled ?? 0)
    from?.focus({ preventScroll: true })
  }
}
const openStory = (card) => { from = card; return carry(pieces(card), render) }
const closeStory = () => carry(from ? reversed(pieces(from)) : [], render)

list.addEventListener("click", (event) => {
  const card = event.target.closest(".card")
  if (!card || event.metaKey || event.ctrlKey || event.shiftKey) return // a new tab stays a new tab
  event.preventDefault()
  history.replaceState({ scrolled: scrollY }, "") // where the list was, for the way back
  history.pushState({ story: true }, "", card.href)
  openStory(card)
})
story.querySelector(".story-back").addEventListener("click", (event) => {
  if (!from) return // came straight to this address: an ordinary link
  event.preventDefault()
  history.back() // the same road as the browser's own button
})
addEventListener("popstate", () => {
  const card = cards.find((c) => c.href === location.href)
  if (card) openStory(card)
  else closeStory()
})
render() // a story's own address opens it directly
```

**Pulling down to close**: move the page with the finger (`story.style.transform`, [advanced.md](advanced.md#dragging)), and at release call `history.back()` without putting it back first. The photograph is taken where the finger left it, so the way back starts there. `closeStory` clears the transform.

## The Other Patterns

The same `carry()`, with other pieces:

```js
// Player: the bar and the full player share three pieces, the rest is late
const player = [
  ["picture", () => mini.querySelector("img"), () => full.querySelector("img")],
  ["title", () => mini.querySelector(".track"), () => full.querySelector(".track")],
  ["play", () => mini.querySelector(".play"), () => full.querySelector(".play")],
  ["late", () => null, () => full.querySelector(".lyrics")],
]

// Chart: one piece per bar, when both charts show the same values
const chart = values.map((_, i) => [`bar-${i}`, () => small.children[i], () => large.children[i]])
```

- **Heading to back button**: `["title", …]` for the row and the new heading, and a second piece from the old heading to the label of the back button.
- **Bars** are plain fills, so stretching them is fine. Add `::view-transition-old(*)` and `::view-transition-new(*)` rules with `height: 100%` for them, and stop at about 20 bars: past that, let the new chart grow from its axis.
- **A new item on top of a list**: `flip()` in [animations.md](animations.md#moving-between-layouts) moves the others down while it fades in.
- **Results as people type**: name each row once (`view-transition-name: row-42`) and wrap the filtering in `startViewTransition()`: the rows that match move up, the others fade, and the next key cuts the motion short. Only for a short list (20 rows), in 150ms. In a tool used all day, filter with no motion at all.

## A Tab Pill That Stretches

The edge in front leaves first and the one behind catches up, so the pill is longer on the way. Two registered lengths, each with its own pace, drawn with `clip-path` so that no layout runs. UI SDK's `TabsIndicator` gives the place and the direction:

```css
@property --pill-start { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --pill-end { syntax: "<length>"; inherits: false; initial-value: 0px; }

[data-slot="tabs-list"] { position: relative; display: flex; isolation: isolate; }
[data-slot="tabs-indicator"] {
  --pill-start: var(--active-tab-left);
  --pill-end: calc(var(--active-tab-left) + var(--active-tab-width));
  position: absolute; inset: 0; z-index: -1; background: var(--popover);
  clip-path: inset(0 calc(100% - var(--pill-end)) 0 var(--pill-start) round 8px);
}
[data-slot="tabs-indicator"][data-activation-direction="right"] { transition: --pill-end 180ms var(--ease-out), --pill-start 320ms var(--ease-out); }
[data-slot="tabs-indicator"][data-activation-direction="left"] { transition: --pill-start 180ms var(--ease-out), --pill-end 320ms var(--ease-out); }
@media (prefers-reduced-motion: reduce) { [data-slot="tabs-indicator"][data-activation-direction] { transition: none; } }
```

## Between Two Pages

On a site made of separate pages, the browser does the same between two documents, with no script to run the change. Both pages opt in and use the same names:

```css
@view-transition { navigation: auto; }
.story > img { view-transition-name: picture; }
.story > h1 { view-transition-name: title; width: fit-content; }
```

In the list, name only the card concerned, when leaving for its page and when coming back from it. A classic script in the `<head>`, so that it listens before the first frame:

```js
function nameCard(url, viewTransition) {
  const card = viewTransition && url && document.querySelector(`.card[href="${new URL(url).pathname}"]`)
  if (!card) return
  const pieces = { picture: card.querySelector("img"), title: card.querySelector("h3") }
  for (const name in pieces) pieces[name].style.viewTransitionName = name
  viewTransition.finished.finally(() => { for (const name in pieces) pieces[name].style.viewTransitionName = "" })
}
addEventListener("pageswap", (event) => nameCard(event.activation?.entry.url, event.viewTransition))
addEventListener("pagereveal", (event) => nameCard(window.navigation?.activation?.from?.url, event.viewTransition))
```

## Traps

- **Two visible elements with one name**: the transition is dropped and the change is instant. That is why `carry()` removes the names before giving them again.
- **A slow change freezes the page**: the old picture stays up until the function ends. Fetch before, or open with what the list already knows (title, small picture) and let the rest load in place.
- **It can't be caught halfway.** While it plays, the page under it receives no click, even with `pointer-events: none` on the overlay; the keyboard and the browser's Back still work, and jump to the end of the move. So keep it short, and for something people drag, move the element itself.
- **Focus moves with the view**, inside the change: the new heading when opening, the card when coming back.
- **Back in the middle of an opening.** The new transition cuts the first one short, but the browser still runs the first one's change, sometimes after the second's. A change that does a fixed thing ("show the story") then undoes the way back; one that reads the address and draws what it says ends right whatever the order.

## Check

- Follow one shared piece with your eyes, slowed down to 10% in DevTools (Animations panel): it never disappears, doubles or stretches its text.
- Open and close with the button, the browser's Back and Forward, and Escape if it is an overlay: the same path each time, and the list at the same scroll position.
- Press Back in the middle, or Enter on two cards in a row: the page ends in the right state, with no name left behind.
- Reduced motion: the same screens, at once.
