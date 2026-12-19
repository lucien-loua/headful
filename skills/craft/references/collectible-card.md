# A Card That Catches the Light

Turn a foil card in your hand and colour runs across it. On a screen the pointer stands in for the wrist: it places one light, and everything follows from that light: the tilt, the foil, the glare, the lit rim. For things that stand for a person or an achievement: a membership card, a ticket, a badge, a collectible.

Plain CSS for the look, one small function for the light. No library, no canvas, no images needed.

**Contents**
- [When](#when)
- [One Light, Two Numbers](#one-light-two-numbers)
- [The Layers](#the-layers)
- [Six Finishes](#six-finishes)
- [Moving the Light](#moving-the-light)
- [Tilt With the Phone](#tilt-with-the-phone)
- [Check](#check)

## When

- **One per screen.** If every card shimmers, none of them is special. In a list, show flat cards and keep the effect for the one that is open.
- **Match the finish to how often people see it.** A card on a profile page, seen daily: `pearl` or `etched`, and a tilt of 6° at most. A tier reached, a rare reward: `rainbow` or `sparkle`, with the full 12°.
- **It is never the only place for the information.** The member number or the seat exists as text people can copy elsewhere on the page.

## One Light, Two Numbers

`--x` and `--y` say where the light is, from -1 (left, top) to 1 (right, bottom). The script writes only these; CSS works out the rest, so the layers can't drift apart.

```html
<div class="holo" data-finish="pearl">
  <div class="holo-card">
    <div class="holo-face holo-front">
      <div class="holo-art" aria-hidden="true"></div>
      <div class="holo-foil" aria-hidden="true"></div>
      <div class="holo-glare" aria-hidden="true"></div>
      <div class="holo-text"><p>Founding member</p><h3>Inès Moreau</h3><p>No. 0042</p></div>
    </div>
    <div class="holo-face holo-back" inert>
      <div class="holo-glare" aria-hidden="true"></div>
      <div class="holo-text"><p>Member since March 2024</p><p>Show this card at the door.</p></div>
    </div>
  </div>
  <button class="holo-flip" type="button" hidden>Show the back</button>
</div>
```

```css
@property --x { syntax: "<number>"; inherits: true; initial-value: 0; }
@property --y { syntax: "<number>"; inherits: true; initial-value: 0; }
@property --turn { syntax: "<angle>"; inherits: true; initial-value: 0deg; }

.holo {
  --max: 12deg; --thick: 10px; --holo-radius: 20px;
  --light: calc(50% + var(--x) * 50%) calc(50% + var(--y) * 50%);
  position: relative; width: min(18rem, 100%); aspect-ratio: 5 / 7;
  perspective: 1000px;
  touch-action: pan-y; /* a sideways drag tilts the card, a vertical one still scrolls the page */
}
.holo-card {
  position: absolute; inset: 0; transform-style: preserve-3d;
  transition: --turn 700ms cubic-bezier(0.45, 0.05, 0.25, 1);
  translate: 0 0 calc(sin(var(--turn)) * 80px);  /* lifts halfway through the turn, whatever the direction */
  transform: rotateX(calc(var(--y) * var(--max) * -1)) rotateY(calc(var(--x) * var(--max) + var(--turn)));
}
.holo[data-flipped] .holo-card { --turn: 180deg; }

.holo-flip { position: absolute; inset: 0; width: 100%; border: 0; border-radius: var(--holo-radius); background: none; color: transparent; cursor: pointer; }
.holo-flip:focus-visible { outline: 2px solid var(--focus); outline-offset: 6px; }
```

The button covers the card but doesn't turn with it. A target that tilts under the pointer moves its own edge away, loses the hover, falls back, and flickers.

## The Layers

From the bottom up: the base, the art, the foil, the glare, and the words on top, so they stay sharp at every angle. The rim is a thin ring around it all.

```css
.holo-face {
  position: absolute; inset: 0; overflow: clip; isolation: isolate; /* the blends stay inside the card */
  border-radius: var(--holo-radius); background: var(--base); color: var(--ink);
  backface-visibility: hidden; transform: translateZ(calc(var(--thick) / 2));
}
.holo-back { --light: calc(50% - var(--x) * 50%) calc(50% + var(--y) * 50%); transform: rotateY(180deg) translateZ(calc(var(--thick) / 2)); }
.holo-face > * { position: absolute; inset: 0; }

.holo-foil {
  background: var(--foil); background-size: 300% 300%; background-position: var(--light);
  mix-blend-mode: var(--blend, normal); opacity: var(--strength, 1);
  /* bright near the light, quiet under the words, and cut by the grain of the finish */
  mask:
    radial-gradient(circle at var(--light), #000, rgb(0 0 0 / 45%) 45%, rgb(0 0 0 / 15%) 90%),
    linear-gradient(#000 45%, rgb(0 0 0 / 12%) 68%),
    var(--grain, linear-gradient(#000, #000));
  mask-composite: intersect;
}
.holo-glare { background: radial-gradient(circle at var(--light), rgb(255 255 255 / 55%), transparent 55%); mix-blend-mode: soft-light; }
.holo-text { display: flex; flex-direction: column; justify-content: flex-end; gap: 4px; padding: 24px; }
.holo-text > * { margin: 0; }

/* The rim: lit only on the side nearest the light */
.holo-face::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1.5px;
  background: radial-gradient(circle at var(--light), rgb(255 255 255 / 95%), rgb(255 255 255 / 10%) 45%);
  mask: linear-gradient(#000, #000) content-box exclude, linear-gradient(#000, #000);
}

/* Depth: what is closer moves with the light, what is further moves against it */
.holo-art { --depth: -14px; inset: -16px; background: var(--art); translate: calc(var(--x) * var(--depth)) calc(var(--y) * var(--depth)); }
.holo-front .holo-text { --depth: 6px; translate: calc(var(--x) * var(--depth)) calc(var(--y) * var(--depth)); }

/* The thickness: slices between the two faces, added by the script */
.holo-slice { position: absolute; inset: 0; border-radius: var(--holo-radius); background: var(--edge); transform: translateZ(var(--z)); }

@media (prefers-reduced-motion: reduce) { .holo-card { transition: none; translate: none; } }
@media (forced-colors: active) { .holo-foil, .holo-glare, .holo-face::after { display: none; } }
```

The depth is drawn with small shifts and not with `translateZ()`: the rounded clip and the blend modes flatten everything inside a face.

## Six Finishes

A finish is a base, a foil, a way to mix them and sometimes a grain. Keep the ink dark on the pale bases and white on the dark ones, and leave the foil quiet under the words (the second mask above).

```css
.holo { --spectrum: #ff5f6d, #ffc371, #f9f871, #5ee7a8, #4fc3f7, #a78bfa, #ff5f6d; --art: none; }

.holo[data-finish="pearl"] { /* daily: milky, hardly coloured */
  --base: linear-gradient(160deg, #fbfaf7, #e9e6ee); --ink: #26232b; --edge: #d5d1da; --strength: 0.75;
  --foil: linear-gradient(115deg, #ffd9e6, #fff3d6, #d5f5ea, #d6e6ff, #ecdcff, #ffd9e6);
}
.holo[data-finish="etched"] { /* daily: fine engraved lines */
  --base: linear-gradient(160deg, #23303a, #141c23); --ink: #fff; --edge: #3c4a55; --strength: 0.8;
  --foil: linear-gradient(115deg, #9fb7c9, #f3e2bd, #9fb7c9, #f3e2bd);
  --grain: repeating-radial-gradient(circle at 50% 130%, #000 0 1px, transparent 2px 5px);
}
.holo[data-finish="chrome"] { /* polished metal: hard bands of light */
  --base: linear-gradient(160deg, #c9ced6, #8f97a3); --ink: #14171c; --edge: #7b838f; --blend: hard-light; --strength: 0.8;
  --foil: linear-gradient(105deg, #7d8591 10%, #fff 22%, #a9b1bd 30%, #f7f9fb 46%, #6f7783 54%, #fff 68%, #9aa2ae 80%);
}
.holo[data-finish="prism"] { /* facets: two sets of narrow stripes that cross */
  --base: linear-gradient(160deg, #1d1b3a, #0d0c1f); --ink: #fff; --edge: #3b3770; --blend: color-dodge; --strength: 0.7;
  --foil: repeating-linear-gradient(60deg, rgb(255 255 255 / 22%) 0 4%, transparent 4% 8%), repeating-linear-gradient(120deg, var(--spectrum) 35%);
}
.holo[data-finish="rainbow"] { /* a milestone: wide bands of every colour */
  --base: linear-gradient(160deg, #2a2233, #14101b); --ink: #fff; --edge: #5b4a70; --blend: color-dodge; --strength: 0.85;
  --foil: linear-gradient(115deg, var(--spectrum));
}
.holo[data-finish="sparkle"] { /* a milestone: points that light up as the glow passes */
  --base: linear-gradient(160deg, #132238, #0a1220); --ink: #fff; --edge: #2f4a70; --blend: color-dodge;
  --foil: linear-gradient(115deg, #fff, var(--spectrum), #fff);
  --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60'%3E%3Ccircle cx='8' cy='10' r='1.4'/%3E%3Ccircle cx='31' cy='5' r='.8'/%3E%3Ccircle cx='50' cy='17' r='1.8'/%3E%3Ccircle cx='20' cy='28' r='1'/%3E%3Ccircle cx='41' cy='35' r='1.2'/%3E%3Ccircle cx='6' cy='44' r='.9'/%3E%3Ccircle cx='27' cy='51' r='1.7'/%3E%3Ccircle cx='54' cy='53' r='.9'/%3E%3C/svg%3E");
}
```

Put the card's own picture or pattern in `--art`.

## Moving the Light

The light follows the pointer on a spring, so the card has weight, and swings back to the middle when the pointer leaves. Nobody at the card: it sways for a few seconds when it comes into view, enough to show that it catches the light, then rests. An endless sway would need a pause button (WCAG 2.2.2) and would keep the processor busy for nothing.

```js
function holoCard(root, { max = 12, sway = 0.5, swayFor = 4.5 } = {}) {
  const card = root.querySelector(".holo-card")
  const front = root.querySelector(".holo-front")
  const back = root.querySelector(".holo-back")
  const flip = root.querySelector(".holo-flip")
  const still = matchMedia("(prefers-reduced-motion: reduce)")
  const at = { x: 0, y: 0 }, speed = { x: 0, y: 0 }, target = { x: 0, y: 0 }
  let held = false, swayStart = -Infinity, frame = 0, last = 0

  root.style.setProperty("--max", `${max}deg`)
  for (let z = -4; z <= 4; z++) {
    const slice = document.createElement("div")
    slice.className = "holo-slice"
    slice.style.setProperty("--z", `${z}px`)
    card.prepend(slice)
  }

  function tick(now) {
    let dt = Math.min((now - last) / 1000, 0.064) // survives a tab left in the background
    last = now
    const age = (now - swayStart) / 1000
    const swaying = !held && age < swayFor
    if (!held) {
      const amount = swaying ? sway * Math.sin((age / swayFor) * Math.PI) : 0 // grows, then dies away
      target.x = amount * Math.sin(age * 2.2)
      target.y = amount * 0.6 * Math.sin(age * 1.5)
    }
    for (; dt > 0; dt -= 1 / 240) {
      const step = Math.min(dt, 1 / 240)
      for (const axis of ["x", "y"]) {
        speed[axis] += (140 * (target[axis] - at[axis]) - 17 * speed[axis]) * step
        at[axis] += speed[axis] * step
      }
    }
    const moving = ["x", "y"].some((axis) => Math.abs(speed[axis]) > 0.002 || Math.abs(target[axis] - at[axis]) > 0.0005)
    if (!moving && !swaying) Object.assign(at, target)
    root.style.setProperty("--x", at.x.toFixed(4))
    root.style.setProperty("--y", at.y.toFixed(4))
    frame = moving || swaying ? requestAnimationFrame(tick) : 0
  }
  function run() {
    if (frame || still.matches) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  function light(x, y) { // -1 to 1 on both axes
    held = true
    target.x = Math.max(-1, Math.min(1, x))
    target.y = Math.max(-1, Math.min(1, y))
    run()
  }
  function release() {
    held = false
    run()
  }

  root.addEventListener("pointermove", (event) => {
    const box = root.getBoundingClientRect() // the flat wrapper, which never turns
    light(((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1)
  })
  for (const type of ["pointerleave", "pointercancel"]) root.addEventListener(type, release)

  flip.hidden = false
  flip.addEventListener("click", () => {
    const flipped = root.toggleAttribute("data-flipped")
    front.inert = flipped // only the side in view can be read or reached
    back.inert = !flipped
    flip.textContent = flipped ? "Show the front" : "Show the back"
  })

  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return
    observer.disconnect()
    swayStart = performance.now()
    run()
  }, { threshold: 0.6 }).observe(root)

  still.addEventListener("change", () => {
    if (!still.matches) return
    cancelAnimationFrame(frame)
    frame = 0
    root.style.setProperty("--x", 0)
    root.style.setProperty("--y", 0)
  })
  return { light, release }
}

const card = holoCard(document.querySelector(".holo"), { max: 6 }) // seen every day: a small tilt
```

On a phone there is no hover: dragging a finger sideways across the card moves the light, lifting it lets go, and a tap turns the card over. With reduced motion the light stays still and the card changes side at once.

## Tilt With the Phone

Optional, and only from a button that says so ("Tilt with your phone"): iOS asks for permission, and only after a tap. The first reading becomes the rest position, because nobody holds a phone flat:

```js
async function tiltWithPhone(card) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false
  const ask = window.DeviceOrientationEvent?.requestPermission
  if (ask && (await ask.call(DeviceOrientationEvent)) !== "granted") return false
  let rest
  addEventListener("deviceorientation", ({ beta, gamma }) => {
    if (beta === null) return // no sensor
    rest ??= { beta, gamma }
    card.light((gamma - rest.gamma) / 25, (beta - rest.beta) / 25)
  })
  return true
}
```

## Check

- Move the light to the four corners and the middle: the words keep 4.5:1 against what is behind them each time. Check the finish you chose, with your own art.
- Halfway through the turn the edge shows as a solid band, and pressing again in the middle turns it back without a jump.
- Keyboard: the button takes focus with a ring that doesn't tilt, Enter turns the card, and the side out of view can't be reached.
- Leave it alone for ten seconds: nothing moves, and no script runs.
- On a phone: a vertical swipe that starts on the card still scrolls the page.
