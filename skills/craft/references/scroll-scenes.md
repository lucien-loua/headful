# Scroll Scenes

Cards that stack, a deck that flies apart, a row that slides sideways, covers that turn, a picture that opens to the whole screen: scrolling drives every frame. For landing pages, launches and portfolios. Not for an app, a form or a page people come back to every day.

Plain CSS does all of it: a scroll timeline, no library, no scroll listener, off the main thread where the browser can. One small function at the end keeps the keyboard in step.

**Contents**
- [The Rule: Scroll Is the Clock](#the-rule-scroll-is-the-clock)
- [Start From the Plain Page](#start-from-the-plain-page)
- [Stacked Cards](#stacked-cards)
- [Card Deck](#card-deck)
- [Pinned Gallery](#pinned-gallery)
- [Cover Flow](#cover-flow)
- [Picture That Opens](#picture-that-opens)
- [Keep the Keyboard in Step](#keep-the-keyboard-in-step)
- [Traps](#traps)
- [Check](#check)

## The Rule: Scroll Is the Clock

The position of the page decides the frame. Stop halfway and the scene stops halfway; scroll back and it plays in reverse. So:

- Nothing is fired by reaching a point. A one-off entrance is a different thing ([animations.md](animations.md)).
- Never touch the wheel: no smooth-scroll library, no forced snapping, no `preventDefault()` on `wheel`. People keep the speed and the distance their device gives them.
- No easing on the timeline itself (`linear`), or the scene seems to lag behind the finger. A curve inside the path, like the arc of a thrown card, is fine.

**One per page.** Put ordinary sections before and after it, so readers find their bearings. Two in a row feel like a page that won't let go.

| Scene | For | How much |
| --- | --- | --- |
| [Stacked cards](#stacked-cards) | A few big arguments, one screen each | 3 to 5 |
| [Card deck](#card-deck) | Short points read in order | 3 to 6 |
| [Pinned gallery](#pinned-gallery) | A row of work wider than the screen | 5 to 10 |
| [Cover flow](#cover-flow) | Pictures of one shape: albums, books, case studies | 5 to 9 |
| [Picture that opens](#picture-that-opens) | The start of a new chapter | 1 |

## Start From the Plain Page

Write the section as an ordinary one first: readable, in order, with nothing hidden. The scene is added on top, only where the browser can run it, the screen is tall enough and the person hasn't asked for less motion:

```css
@supports (animation-timeline: view()) {
  @media screen and (min-height: 600px) and (prefers-reduced-motion: no-preference) {
    .run { view-timeline: --run block; }                                    /* the tall section: its length is the length of the scene */
    .stage { position: sticky; top: 0; height: 100svh; overflow: clip; }    /* what stays on screen meanwhile */
  }
}
```

Everyone else (older browsers, a phone on its side, text zoomed to 400%, print) gets the plain page, which is why no content may live only in the scene. Every scene below repeats this condition.

Each item carries its place, and the section the count: `style="--n: 4"` on the section, `style="--i: 0"` on the first item. The ranges use them:

- `contain 0%` to `contain 100%` is the time the stage stays pinned.
- Item `i` is in front at `i / (n - 1)` of that time.

## Stacked Cards

Each card slides over the last one; those underneath shrink, dim and keep a strip in view at the top, which shows how far along you are. All stick at the same height and the animation lifts the covered ones, so the whole pile leaves together at the end.

```html
<section class="stack" style="--n: 4">
  <article class="stack-card" style="--i: 0"><h3>Plan</h3><p>One board for the whole team.</p><a href="/plan">See planning</a></article>
  <article class="stack-card" style="--i: 1"><h3>Build</h3><p>Every change linked to its task.</p><a href="/build">See building</a></article>
  <article class="stack-card" style="--i: 2"><h3>Review</h3><p>Comments where the work is.</p><a href="/review">See reviews</a></article>
  <article class="stack-card" style="--i: 3"><h3>Ship</h3><p>One button, and a way back.</p><a href="/ship">See shipping</a></article>
</section>
```

```css
.stack-card { padding: 32px; border-radius: 24px; background: var(--surface); }
.stack-card + .stack-card { margin-block-start: 24px; } /* above, not below: a margin below makes the covered cards leave early */

@supports (animation-timeline: view()) {
  @media screen and (min-height: 600px) and (prefers-reduced-motion: no-preference) {
    .stack {
      --strip: 14px;                                             /* what stays visible of each covered card */
      --top: calc(24px + (var(--n) - 1) * var(--strip));
      --height: min(34rem, 100svh - var(--top) - 24px);
      --step: calc(var(--height) + 24px);                        /* the card and its margin */
      view-timeline: --stack block;
    }
    .stack-card {
      --under: calc(var(--n) - 1 - var(--i));                    /* how many end up on top of it */
      position: sticky; top: var(--top);
      box-sizing: border-box; height: var(--height);
      transform-origin: 50% 0;
      animation: covered linear both;
      animation-timeline: --stack;
      animation-range:
        exit-crossing calc(var(--i) * var(--step) - var(--top))
        exit-crossing calc((var(--n) - 1) * var(--step) - var(--top));
    }
    .stack-card:last-child { animation: none; }
  }
}
@keyframes covered {
  to {
    translate: 0 calc(var(--under) * var(--strip) * -1);
    scale: calc(1 - var(--under) * 0.04);
    filter: brightness(calc(1 - var(--under) * 0.06));
  }
}
```

The card has a fixed height, so its text must fit at 375px wide. If it doesn't, cut the text or drop the scene.

## Card Deck

The top card is thrown off along an arc, left then right, while the next one rises into focus. Two animations make the arc: sideways at a constant speed, and up then down on a curve.

```html
<section class="run deck" style="--n: 4">
  <div class="stage deck-stage">
    <article class="deck-card" style="--i: 0; --side: -1"><h3>Faster search</h3><p>Results while you type.</p><a href="/search">Read more</a></article>
    <article class="deck-card" style="--i: 1; --side: 1"><h3>Shared views</h3><p>Save a filter for the team.</p><a href="/views">Read more</a></article>
    <article class="deck-card" style="--i: 2; --side: -1"><h3>Dark mode</h3><p>Follows your system.</p><a href="/dark">Read more</a></article>
    <article class="deck-card" style="--i: 3; --side: 1"><h3>Offline</h3><p>Keeps working on a train.</p><a href="/offline">Read more</a></article>
  </div>
</section>
```

```css
.deck-stage { display: grid; gap: 16px; }
.deck-card { padding: 32px; border-radius: 24px; background: var(--surface); }

@supports (animation-timeline: view()) {
  @media screen and (min-height: 600px) and (prefers-reduced-motion: no-preference) {
    .deck { height: calc(100svh + (var(--n) - 1) * 70svh); }     /* 70svh of scrolling per card */
    .deck-stage { place-items: center; }
    .deck-card {
      grid-area: 1 / 1; box-sizing: border-box;
      width: min(26rem, 100% - 48px); height: min(30rem, 70svh);
      z-index: calc(var(--n) - var(--i));
      --part: calc(100% / (var(--n) - 1));
      animation: deck-rise linear both, deck-x linear both, deck-y linear both;
      animation-timeline: --run;
      animation-range:
        contain calc((var(--i) - 1) * var(--part)) contain calc(var(--i) * var(--part)),
        contain calc(var(--i) * var(--part)) contain calc((var(--i) + 1) * var(--part)),
        contain calc(var(--i) * var(--part)) contain calc((var(--i) + 1) * var(--part));
    }
    .deck-card:first-child { animation-name: none, deck-x, deck-y; }
    .deck-card:last-child { animation-name: deck-rise, none, none; }
  }
}
@keyframes deck-rise { from { scale: 0.9; filter: brightness(0.85); } }
@keyframes deck-x { to { transform: translateX(calc(var(--side) * (50vw + 100%))) rotate(calc(var(--side) * 24deg)); } }
@keyframes deck-y {
  0% { translate: 0 0; animation-timing-function: cubic-bezier(0.33, 0.67, 0.67, 1); }    /* up, slowing */
  40% { translate: 0 -12svh; animation-timing-function: cubic-bezier(0.33, 0, 0.67, 0.33); } /* down, gathering speed */
  100% { translate: 0 15svh; }
}
```

## Pinned Gallery

The page holds still while the row slides: one pixel of scrolling moves it by one pixel. The section is exactly as much taller than the screen as the row is wider, so nothing has to be measured by a script.

```html
<section class="gallery" style="--n: 6">
  <div class="run gallery-run">
    <div class="stage gallery-stage">
      <ul class="gallery-row">
        <li><a href="/work/1"><img src="/work/1.jpg" width="800" height="600" alt="Harbour museum, entrance hall"></a></li>
        <li><a href="/work/2"><img src="/work/2.jpg" width="800" height="600" alt="Timber school at dusk"></a></li>
        <!-- … one per work -->
      </ul>
      <div class="gallery-progress" aria-hidden="true"><span></span></div>
    </div>
  </div>
</section>
```

```css
.gallery { container-type: inline-size; }
.gallery-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr)); gap: 24px; margin: 0; padding: 0; list-style: none; }
.gallery-row img { display: block; width: 100%; height: auto; border-radius: 16px; }
.gallery-progress { display: none; }

@property --at { syntax: "<integer>"; inherits: false; initial-value: 1; }

@supports (animation-timeline: view()) {
  @media screen and (min-height: 600px) and (prefers-reduced-motion: no-preference) {
    .gallery {
      --item: min(36rem, 80vw, 80svh);
      --edge: 24px;
      --row: calc(var(--n) * var(--item) + (var(--n) - 1) * 24px + 2 * var(--edge));
      --way: 1;
    }
    .gallery:dir(rtl) { --way: -1; }
    .gallery-run { --extra: max(0px, var(--row) - 100cqi); height: calc(100svh + var(--extra)); }
    .gallery-stage { display: grid; align-content: center; }
    .gallery-row {
      display: flex; width: max-content; padding-inline: var(--edge);
      animation: gallery-slide linear both;
      animation-timeline: --run;
      animation-range: contain;
    }
    .gallery-row > li { flex: none; width: var(--item); }

    .gallery-progress { display: flex; align-items: center; gap: 12px; margin: 24px var(--edge) 0; font-variant-numeric: tabular-nums; }
    .gallery-progress span { flex: 1; height: 2px; background: currentColor; transform-origin: 0 50%; }
    .gallery:dir(rtl) .gallery-progress span { transform-origin: 100% 50%; }
    .gallery-progress::before { direction: ltr; counter-reset: at round(var(--at)) count var(--n); content: counter(at) " / " counter(count); } /* round(): WebKit animates the integer through fractions */
    .gallery-progress span, .gallery-progress::before { animation: gallery-bar linear both; animation-timeline: --run; animation-range: contain; }
    .gallery-progress::before { animation-name: gallery-count; }
  }
}
@keyframes gallery-slide { to { translate: calc(var(--extra) * var(--way) * -1) 0; } }
@keyframes gallery-bar { from { scale: 0 1; } }
@keyframes gallery-count { to { --at: var(--n); } }
```

Ten wide pictures cost ten screens of scrolling. Past that, use an ordinary carousel people swipe.

## Cover Flow

The pinned gallery again, with depth: the middle cover faces you, its neighbours turn towards it, step back and dim. It needs pictures of one shape.

```html
<section class="run covers" style="--n: 5">
  <div class="stage covers-stage">
    <ul class="covers-row">
      <li class="cover" style="--i: 0"><a href="/albums/1"><img src="/albums/1.jpg" width="600" height="600" alt="Low Tide, by Mara Lind"></a></li>
      <li class="cover" style="--i: 1"><a href="/albums/2"><img src="/albums/2.jpg" width="600" height="600" alt="Night Bus, by Oto"></a></li>
      <!-- … one per cover -->
    </ul>
  </div>
</section>
```

```css
.covers-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(12rem, 100%), 1fr)); gap: 24px; margin: 0; padding: 0; list-style: none; }
.cover img { display: block; width: 100%; height: auto; border-radius: 12px; }

@supports (animation-timeline: view()) {
  @media screen and (min-height: 600px) and (prefers-reduced-motion: no-preference) {
    .covers { --size: min(22rem, 60vw, 60svh); --gap: calc(var(--size) * 0.62); height: calc(100svh + (var(--n) - 1) * 45svh); }
    .covers-stage { display: grid; place-items: center; perspective: 1200px; }
    .covers-row {
      display: grid; grid-template-columns: none; gap: 0; width: var(--size);
      transform-style: preserve-3d; pointer-events: none;        /* or its flat plane takes the clicks meant for the covers */
      animation: covers-slide linear both;
      animation-timeline: --run;
      animation-range: contain;
    }
    .cover {
      --part: calc(100% / (var(--n) - 1));
      grid-area: 1 / 1; pointer-events: auto;
      translate: calc(var(--i) * var(--gap)) 0;
      animation: cover-turn linear both;
      animation-timeline: --run;
      animation-range: contain calc((var(--i) - 1) * var(--part)) contain calc((var(--i) + 1) * var(--part));
    }
  }
}
@keyframes covers-slide { to { translate: calc((var(--n) - 1) * var(--gap) * -1) 0; } }
@keyframes cover-turn {
  0% { transform: translateZ(-220px) rotateY(-48deg); filter: brightness(0.6); }  /* on the right, turned to the middle */
  50% { transform: none; filter: none; }
  100% { transform: translateZ(-220px) rotateY(48deg); filter: brightness(0.6); }
}
```

## Picture That Opens

A small picture grows until it fills the screen, while the headline and the picture inside its frame move at their own speeds. Open a clip instead of scaling a small image: the picture is full size from the start, so it stays sharp and its corners don't stretch.

```html
<section class="run open">
  <div class="stage open-stage">
    <h2 class="open-title">A new kind of studio</h2>
    <div class="open-frame"><img src="/studio.jpg" width="1600" height="1000" alt="The studio at dawn, desks facing the sea"></div>
    <p class="open-caption">Opening in May.</p>
  </div>
</section>
```

```css
.open-frame img { display: block; width: 100%; height: auto; }

@supports (animation-timeline: view()) {
  @media screen and (min-height: 600px) and (prefers-reduced-motion: no-preference) {
    .open { height: 260svh; }
    .open-stage { display: grid; place-items: center; }
    .open-stage > * { grid-area: 1 / 1; }
    .open-title { z-index: 1; margin: 0; }
    .open-caption { z-index: 1; place-self: end center; margin: 0 0 48px; padding: 8px 16px; border-radius: 999px; background: var(--surface); }
    .open-frame { width: 100%; height: 100%; }
    .open-frame img { height: 100%; object-fit: cover; }
    .open-stage :is(.open-frame, img, .open-title, .open-caption) {
      animation: open-frame linear both;
      animation-timeline: --run;
      animation-range: contain 0% contain 70%;      /* the last third holds the full picture */
    }
    .open-stage img { animation-name: open-image; }
    .open-stage .open-title { animation-name: open-title; }
    .open-stage .open-caption { animation-name: open-caption; animation-range: contain 60% contain 80%; }
  }
}
@keyframes open-frame { from { clip-path: inset(32% 34% round 24px); } to { clip-path: inset(0% 0% round 0px); } }
@keyframes open-image { from { scale: 1.25; } }                               /* slower than its frame: depth */
@keyframes open-title { from { translate: 0 -18svh; } to { translate: 0 -75svh; } } /* starts across the edge of the picture, leaves faster */
@keyframes open-caption { from { opacity: 0; translate: 0 24px; } }
```

The headline crosses the picture on its way out: check its contrast on the picture too.

## Keep the Keyboard in Step

A link in a covered card, or in a picture off to the side, can still take focus, and the browser thinks it is in view: the stage is. Scroll to the moment its item is in front:

```js
// positionOf: how far into the section item i is in front. The default fits every pinned scene.
function followFocus(section, items, positionOf = (i, n) => (i / (n - 1)) * (section.offsetHeight - innerHeight)) {
  const scene = matchMedia("screen and (min-height: 600px) and (prefers-reduced-motion: no-preference)")
  if (!CSS.supports("animation-timeline: view()")) return
  section.addEventListener("focusin", (event) => {
    if (!scene.matches || !event.target.matches(":focus-visible")) return // a click is already on what it wants
    const i = items.findIndex((item) => item.contains(event.target))
    if (i < 0) return
    scrollTo({ top: section.getBoundingClientRect().top + scrollY + positionOf(i, items.length), behavior: "instant" })
  })
}

followFocus(document.querySelector(".deck"), [...document.querySelectorAll(".deck-card")])
followFocus(document.querySelector(".gallery-run"), [...document.querySelectorAll(".gallery-row > li")])
followFocus(document.querySelector(".covers"), [...document.querySelectorAll(".cover")])

const cards = [...document.querySelectorAll(".stack-card")]
followFocus(document.querySelector(".stack"), cards, (i) => i * (cards[0].offsetHeight + 24) - parseFloat(getComputedStyle(cards[0]).top))
```

Screen readers read the items in order, all of them, whatever the scene shows. Leave it so: no `aria-hidden` on covered cards.

## Traps

- **`overflow: hidden` on an ancestor stops everything.** It makes that ancestor the scroller: nothing sticks, and the timeline follows a box that never scrolls. Use `overflow: clip`.
- **`animation-timeline` goes after `animation`.** The shorthand resets it, and the scene plays once on load instead.
- **`100svh`, not `100dvh`.** The dynamic unit changes as a phone's address bar slides away, so the section would resize in the middle of the scene.
- **Animate `translate`, `scale`, `rotate`, `transform`, `opacity`, `filter`, `clip-path`.** A width, a top or a margin runs layout at every frame.
- **Big pictures**: size them for the screen, and load them before the scene arrives (no `loading="lazy"` inside it), or the first pass shows gaps.
- **No scroll timeline in the browser** means the plain page. Don't rebuild the scene with a scroll listener for those few.

## Check

- Stop anywhere: nothing goes on moving. Scroll back up: the same frames, in reverse.
- Flick fast, drag the scroll bar, press End and Home: the scene is always at the right place, never half done.
- Tab through every link: each one ends up in front, with its ring in view.
- Reduced motion, a window 500px tall, print, a browser without scroll timelines: an ordinary section with everything in it.
- 375px wide: nothing cut, and no sideways scrolling on the page.
