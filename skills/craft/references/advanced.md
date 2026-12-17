# Advanced Techniques

Physics, clipping, dragging, and how to find out why a motion looks wrong.

**Contents**
- [Springs](#springs): as a CSS easing, or as a small function that keeps velocity
- [Clipping](#clipping): recoloured tabs, hold to confirm, before/after slider
- [Dragging](#dragging): capture, resistance, the end of a scroll, letting go, snap points, reacting to speed
- [Before the Pointer Arrives](#before-the-pointer-arrives): a field that lights up as the cursor approaches, and quieter anticipation
- [Transforms Worth Knowing](#transforms-worth-knowing)
- [Hiding a Rough Crossfade](#hiding-a-rough-crossfade)
- [Reduced Motion and Touch](#reduced-motion-and-touch)
- [When a Motion Looks Wrong](#when-a-motion-looks-wrong)
- [Components Other People Will Use](#components-other-people-will-use)

## Springs

A curve with a fixed duration has to guess how fast a thing was moving. A spring is given that speed and continues from it. So reach for one when a finger or a pointer has just let go of something; for a menu or a dialog, a plain ease-out is simpler and just as good.

### In plain CSS

`linear()` can hold a sampled spring curve. These are real damped-spring curves, usable anywhere an easing goes:

```css
:root {
  /* bounce 0.2: barely overshoots. Default choice */
  --spring: linear(0, 0.058, 0.189, 0.346, 0.501, 0.639, 0.752, 0.84, 0.905, 0.951, 0.981, 0.999, 1.01, 1.014, 1.015, 1.014, 1.012, 1.01, 1.007, 1.005, 1);
  /* bounce 0.35: playful */
  --spring-bouncy: linear(0, 0.058, 0.196, 0.368, 0.543, 0.7, 0.829, 0.927, 0.996, 1.039, 1.061, 1.068, 1.065, 1.056, 1.045, 1.033, 1.022, 1.013, 1.006, 1.001, 0.998, 0.996, 0.995, 0.996, 1);
}
.sheet { transition: translate 450ms var(--spring); }
```

The long tail is barely visible, so a 450ms spring feels about as quick as a 250ms ease-out. An interrupted transition continues from its current position but loses its velocity. When velocity matters (drag, flick, mouse tracking), use the function below.

### Keeping the velocity

```js
function createSpring(value, onUpdate, { stiffness = 170, damping = 26 } = {}) {
  let target = value, velocity = 0, frame = 0, last = 0;
  function tick(now) {
    let dt = Math.min((now - last) / 1000, 0.064); // survive a background tab
    last = now;
    while (dt > 0) {                               // small steps stay stable
      const h = Math.min(dt, 1 / 240);
      velocity += (stiffness * (target - value) - damping * velocity) * h;
      value += velocity * h;
      dt -= h;
    }
    if (Math.abs(target - value) < 0.01 && Math.abs(velocity) < 0.01) {
      value = target; velocity = 0; frame = 0;
      return onUpdate(value);
    }
    onUpdate(value);
    frame = requestAnimationFrame(tick);
  }
  return {
    to(next, initialVelocity = velocity) {         // units per second
      target = next; velocity = initialVelocity;
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    },
    stop() { cancelAnimationFrame(frame); frame = 0; velocity = 0; },
  };
}

// After a drag: hand over the release speed, measured as in "Letting Go" below
const spring = createSpring(dragY, (y) => { sheet.style.transform = `translateY(${y}px)`; });
spring.to(0, velocityAt(e.timeStamp));
```

The rest threshold suits pixels; animate 0–1 values as 0–100. Lower `damping` gives more bounce (26 is none, about 18 is lively). With reduced motion, set the final value directly.

Keep bounce subtle, and avoid it in most UI. Save it for drag-to-dismiss and playful moments.

---

## Clipping

`clip-path: inset(top right bottom left)` hides an element from its edges inward without touching layout, and it can be animated. `inset(0 100% 0 0)` shows nothing, `inset(0)` shows everything.

### Tabs whose text changes colour under the pill

If the pill slides while each label fades on its own timer, the two never quite agree. Render the row twice instead: the normal one, and on top of it an `aria-hidden` copy in the selected colours. Clip the copy to the selected tab and move only the clip. Letters then change colour exactly where the edge passes.

```js
function moveClip(copy, tab) {
  const right = copy.offsetWidth - tab.offsetLeft - tab.offsetWidth;
  copy.style.clipPath = `inset(0 ${right}px 0 ${tab.offsetLeft}px round 6px)`;
}
```

### Hold to confirm

For a destructive action without a dialog, fill the button while it is held. Filling is slow because the person is still deciding; emptying is quick because they have decided.

```js
function holdToConfirm(button, fill, onConfirm, ms = 1200) {
  const run = fill.animate(
    { clipPath: ["inset(0 100% 0 0)", "inset(0 0% 0 0)"] },
    { duration: ms, fill: "both" }
  );
  run.pause();
  let held = false;
  const press = () => { held = true; run.playbackRate = 1; run.play(); };
  const release = () => {
    if (!held) return;
    held = false;
    if (run.currentTime > 0) { run.playbackRate = -6; run.play(); }
  };
  run.onfinish = () => { if (held) { onConfirm(); release(); } };

  const isKey = (e) => e.key === " " || e.key === "Enter";
  button.addEventListener("pointerdown", press);
  for (const type of ["pointerup", "pointerleave", "pointercancel", "blur"])
    button.addEventListener(type, release);
  button.addEventListener("keydown", (e) => { if (isKey(e) && !e.repeat) press(); });
  button.addEventListener("keyup", (e) => { if (isKey(e)) release(); });
}
```

Say "Hold to delete" on the button, or a normal click looks broken.

### Before/after slider

Stack both images and clip the upper one at the pointer. Nothing is resized, so nothing reflows. Drive it with an `<input type="range">` laid over the images and arrow keys work for free.

---

## Dragging

### While it moves

- Call `setPointerCapture` on press, otherwise the drag dies as soon as the pointer outruns the element.
- Remember the first `pointerId` and ignore the others. A second finger would teleport the element.
- Follow the pointer with no transition. Any easing here reads as lag.

### Past the limit

A hard stop feels like a bug. Let the element go further, but less and less:

```js
// over: distance past the edge. limit: the most it can ever travel
const resist = (over, limit = 80) =>
  Math.sign(over) * limit * (1 - 1 / (Math.abs(over) / limit + 1));
```

Not every edge is equal. Where letting go would do something (close, delete, refresh) or a value runs out, make the edge stiff: a small `limit`, around 40px, so the element barely moves past it and the boundary feels like a wall with some give. Keep loose edges for ends that do nothing, like the top of a scrolled list. UI SDK ships the same curve as `rubberBand(distancePastEdge, size)` in `@ui-sdk/core`.

### At the end of a scroll

An edge that stops dead feels mechanical; one that gives a little and settles back tells people they reached the end, with no label.

- **Native scrolling already does it**: iOS and macOS rubber-band, Android stretches the content. Don't rebuild it on a real scroller; intercepting wheel and touch events breaks trackpad momentum, keyboard scrolling and assistive tech.
- **Don't switch it off by accident.** `overscroll-behavior: none` removes the bounce along with the scroll chaining. For a sheet, a menu or a chat pane, `contain` stops the page behind from scrolling and keeps the local bounce.
- **Surfaces you move yourself** (a drag-driven carousel, a canvas, a custom picker, pull to refresh, a sheet) get the resistance above past their last position, then spring back on release with the release speed. UI SDK's `Drawer` exposes this as `physics.rubberBand`; `rubberBand()` from `@ui-sdk/core` gives the curve for your own.
- **A row of cards** can use `scroll-snap-type` instead: the browser slows the scroll onto the nearest card, which reads as the same friction.

### Letting Go

Distance alone is a poor test: a quick flick is a clear "go away" even if it covers 20px. Measure speed over the last moments only, because an average over the whole gesture forgets the flick at the end.

```js
let samples = [];
function track(e) {
  samples.push({ t: e.timeStamp, y: e.clientY });
  samples = samples.filter((s) => e.timeStamp - s.t < 100);
}
function velocityAt(now) { // px per second, 0 if the pointer rested first
  const recent = samples.filter((s) => now - s.t < 100);
  const a = recent[0], b = recent.at(-1);
  return a && b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0;
}

const v = velocityAt(e.timeStamp);
const leaves = dragY > sheetHeight * 0.4 || (dragY > 0 && v > 500);
```

Reset `samples` on each press. Judge the result with a thumb on a phone: a trackpad hides most of what is wrong with a swipe.

### Snap points

Something with resting positions (a sheet at closed, half and open, a carousel, a toggle you can drag) never coasts to a stop between them. Project where the throw would carry it, pick the nearest point, and let the spring take it there with the throw's speed:

```js
const SNAPS = [0, 320, 640]; // open, half, closed (px from the top of its travel)
const v = velocityAt(e.timeStamp);
const projected = dragY + v * 0.2; // about 200ms ahead, so a flick can skip a point
const target = SNAPS.reduce((a, b) => (Math.abs(b - projected) < Math.abs(a - projected) ? b : a));
spring.to(target, v); // the spring from "Keeping the velocity"
```

- No free momentum. Inertia that runs past a snap point and drifts back feels loose; the projection already uses the speed.
- A slow drag released near a point stays there; only the projection decides.
- UI SDK's `Drawer` does all of this with `snap-points` (and a fling can skip a point); tune it through `physics` (`response`, `dampingRatio`, `rubberBand`) rather than rewriting it. `solveSpring` in `@ui-sdk/core` is the spring on its own.
- A project that already uses Motion gets the same with `dragConstraints`, a low `dragElastic` (about 0.1), `dragMomentum={false}` and a spring to the chosen point in `onDragEnd`.

### Reacting to speed

Something that moves with the pointer (a dragged card, a sticker, a cursor follower) feels physical when it reacts to how fast it moves, not only where it is: a quick throw tilts and stretches it for an instant, a slow move barely does.

```css
.card { transition: rotate 250ms var(--ease-out), scale 250ms var(--ease-out); }
```

```js
const MAX_TILT = 8; // degrees
let last, tilt = 0, frame, rest;

const render = () => {
  frame = undefined;
  card.style.rotate = `${tilt}deg`;
  card.style.scale = `${1 + (Math.abs(tilt) / MAX_TILT) * 0.06} 1`; // stretch along the motion, 6% at most
};
const schedule = () => { frame ??= requestAnimationFrame(render); }; // one write per frame

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  addEventListener("pointermove", (e) => {
    if (last && e.timeStamp > last.t) {
      const v = (e.clientX - last.x) / (e.timeStamp - last.t); // px per ms
      tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, v * 6));
    }
    last = { x: e.clientX, t: e.timeStamp };
    clearTimeout(rest); // no event fires when the pointer stops, so settle on a timer
    rest = setTimeout(() => { tilt = 0; last = undefined; schedule(); }, 60);
    schedule();
  }, { passive: true });
}
```

- The first event only records a position: starting from `x = 0` would read as a huge throw.
- Clamp it. Without a limit a flick spins the card.
- Use `rotate` and `scale`, not `transform`, so the element's own `translate` (the drag) is left alone.
- Only for things that follow the pointer, and only while they do: a dragged item, a playful landing page. Buttons, rows and menus stay still. With a drag, listen during the drag only, on the element that has the pointer capture.

**Animated travel, not dragged.** An object sent across the screen (a token flying into a cart, a dot jumping between steps) can stretch along its path while it is fastest and settle back as it slows. With an ease-in-out travel, speed peaks halfway, so the stretch does too:

```js
const travel = { duration: 500, easing: "cubic-bezier(0.77, 0, 0.175, 1)" };
dot.animate({ translate: ["0 0", `${dx}px 0`] }, { ...travel, fill: "forwards" });
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  dot.animate( // longer along the path, a little thinner across, a touch of motion blur
    { scale: ["1 1", "1.25 0.92", "1 1"], filter: ["blur(0px)", "blur(1.5px)", "blur(0px)"] },
    { duration: travel.duration, easing: "ease-in-out" }
  );
}
```

About 1.2 and 1.5px of blur read as speed in an interface; 1.8 and 3px read as a cartoon, which suits games and playful brands only. Only on objects without text: a stretched label is unreadable. For a vertical path, swap the two scale values.

**Thrown, not slid.** Something tossed somewhere (an item into the cart, a file into a folder) follows a curve, as if gravity acted on it. Keep the horizontal speed constant and ease only the height: it slows as it rises, speeds up as it falls. The path bends by about a fifth of the distance, twice the subtle arc used for rearranging cards ([animations.md](animations.md#cards-that-keep-their-identity)):

```js
const up = dy < 0;
const flight = { duration: 600, fill: "forwards" };
token.animate({ translate: ["0 0", `${dx}px 0`] }, { ...flight, easing: "linear" }); // constant speed across
token.animate({ translate: ["0 0", `0 ${dy}px`] }, {
  ...flight, composite: "add", // added to the move above, so each axis keeps its own curve
  easing: up ? "cubic-bezier(0.33, 1, 0.68, 1)" : "cubic-bezier(0.32, 0, 0.67, 0)",
});
token.animate({ rotate: ["0deg", `${Math.sign(dx) * 8}deg`, "0deg"] }, { duration: 600, easing: "ease-in-out" }) // leans into the curve
  .finished.then(() => token.remove());
```

- `linear` is right here and nowhere else: it is the one axis gravity does not touch.
- The lean stays under about 10°, or the object tumbles. Add the stretch above for more speed, never on a token with text.
- With reduced motion, skip the flight: the cart's count changes and the cart pulses once.
- Projects already on Motion get this from `arc()` with a rotate option. Keep its strength low for cards rearranging; a strong arc is for throws.

---

## Before the Pointer Arrives

An interface can react to where the cursor is heading, not only to where it is. The most useful versions are invisible: prefetch a page when its link is hovered or focused ([performance.md](performance.md)), load a dialog's data on `pointerdown` rather than on click, wait a short moment before a submenu closes when the cursor cuts across.

A visible version: the main field brightens its outline as the cursor comes near, so the next step is obvious before it is reached.

```js
const field = document.querySelector(".search");

if (matchMedia("(hover: hover) and (pointer: fine)").matches) { // touch has no approach
  let frame = 0, x = 0, y = 0;
  addEventListener("pointermove", (e) => {
    x = e.clientX; y = e.clientY;
    frame ||= requestAnimationFrame(update); // at most one measure per frame
  }, { passive: true });

  function update() {
    frame = 0;
    const r = field.getBoundingClientRect();
    const dx = Math.max(r.left - x, 0, x - r.right); // 0 inside the box
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    const intent = Math.max(0, 1 - Math.hypot(dx, dy) / 180) ** 2; // 0 beyond 180px, rises steeply near the edge
    field.style.setProperty("--intent", intent.toFixed(2));
  }
}
```

```css
.search {
  box-shadow: 0 0 0 3px color-mix(in oklch, var(--accent) calc(var(--intent, 0) * 30%), transparent);
}
.search:focus-within { box-shadow: 0 0 0 3px var(--accent); } /* real focus stays clearly stronger */
```

- One field, the obvious next step: the search on an empty page, the first field of a sign-in. Every input glowing as the cursor passes is noise.
- The hint stays fainter than the focus ring and changes nothing else: no focus, no caret, no layout. Someone who sees a full ring must be able to trust that typing goes there.
- No transition on it. The pointer already moves smoothly, and a transition makes the glow lag behind.

## Transforms Worth Knowing

- **Percentages in `translate` refer to the element itself.** `translate: 0 100%` pushes a sheet exactly out of view whatever its height, so there is no number to keep in sync.
- **`scale` takes the contents along**, text and icons included. That is what makes a pressed button look pushed rather than squeezed.
- **`transform-origin` is where a movement seems to come from.** A menu under a right-aligned button wants `top right`.
- **Separate `translate`, `scale` and `rotate` properties** can each have their own timing, and one no longer overwrites another.

---

## Hiding a Rough Crossfade

Sometimes two states overlap for a moment and the eye sees both. A slight blur during the change merges them into one. Around 2px is enough; large radii are costly to paint, above all in Safari.

```css
.swap { transition: filter 180ms ease, opacity 180ms ease; }
.swap[data-changing] { filter: blur(2px); opacity: 0.7; }
```

---

## Reduced Motion and Touch

Someone who asks for less motion still needs to see that something changed. Take away travel, zoom and parallax; leave short fades and colour.

```css
@media (prefers-reduced-motion: reduce) {
  .sheet { translate: none; transition: opacity 150ms ease; }
}
```

In JavaScript, read the preference at the moment of animating, since it can change while the page is open:

```js
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
```

A tap leaves `:hover` stuck on phones until the next tap elsewhere. Keep hover movement for devices that really hover:

```css
@media (hover: hover) and (pointer: fine) {
  .tile:hover { translate: 0 -2px; }
}
```

---

## When a Motion Looks Wrong

Slow it down before changing values. In Chrome, DevTools has an Animations panel with 25% and 10% playback. At that speed the cause is usually plain:

| You see | Likely cause |
| --- | --- |
| Nothing moves at all | The element is inline: `scale`, `translate` and `rotate` need `inline-block`, `block`, flex or grid |
| It grows from the wrong place | `transform-origin` left at the centre |
| Two ghosts at once | A crossfade without blur, or fades that don't start together |
| It starts late, then rushes | `ease-in`, or a delay left over |
| It stops dead | `linear`, or a curve that is too flat at the end |
| One part trails behind | Properties with different durations |
| It jumps when clicked twice | Keyframes where a transition was needed |

Then leave it and come back later. After twenty replays you no longer see it.

---

## Components Other People Will Use

- The version with no props should already look right. Most people will never pass one.
- Ask for as little setup as possible: every provider, hook or required option is a reason to pick something else.
- Deal with the awkward cases inside. A toast should stop its timer while the tab is hidden or the pointer is over it, without anyone asking.
- Expect ten in a row. Items that arrive quickly must be able to change course halfway, which transitions do and keyframes don't.
- Give it one character. A bank's dashboard moves briskly and plainly; a game can bounce.
