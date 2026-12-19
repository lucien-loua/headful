# Performance

What to transition, what the GPU can do alone, how to avoid forced layouts, and how to keep the main thread free.

## Name What Moves

`transition: all` also animates whatever changes later by surprise: a padding from a media query, a colour on theme switch, the focus ring. It makes the browser watch every property too. List what should move:

```css
.chip { transition: background-color 120ms ease, scale 140ms var(--ease-out); }
```

With Tailwind, the bare `transition` class covers a long preset list. Prefer `transition-colors`, `transition-transform` (which includes `translate`, `scale` and `rotate`), or an exact `transition-[scale,opacity]`.

---

## `will-change` Is a Repair

It asks for a GPU layer in advance. The one symptom it cures is a hitch on the very first frame, most often in Safari. Without that symptom it only spends memory, once per element, so a list of 200 rows with it gets slower.

- Useful for what the GPU can move by itself: `transform`, `opacity`, `filter`, `clip-path`.
- Useless for `width`, `top`, colours and anything else that needs layout or paint.
- `will-change: all` asks for everything and helps nothing.

Set it just before the motion and remove it afterwards when you can.

---

## Variables That Wake Up Every Child

Custom properties are inherited. Write one on a panel sixty times a second and the browser rechecks the style of everything inside it. During a drag, either write the transform on the moving element, or register the variable so that it stops at that element:

```css
@property --drag { syntax: "<length>"; inherits: false; initial-value: 0px; }
.sheet { translate: 0 var(--drag); }
```

---

## Keep Animation on the Compositor

Transitions, keyframes and `element.animate()` on `transform`, `translate`, `scale`, `rotate` and `opacity` can run off the main thread, so a page that is still loading doesn't make them stutter. A `requestAnimationFrame` loop can't, and drops frames under load. Use CSS for motion known in advance, and JavaScript loops only for values that follow live input such as a pointer.

When the values are only known at runtime, `element.animate()` gives the same performance from JavaScript:

```js
element.animate(
  [{ transform: `translateY(${fromY}px)` }, { transform: "none" }],
  { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
);
```

---

## Read Layout, Then Write

Reading a size or position (`offsetHeight`, `getBoundingClientRect()`, `getComputedStyle()`, `scrollTop`) after changing a style makes the browser lay out the page again on the spot, to give an exact answer. In a loop that reads one element and writes it, before reading the next, that is one full layout per element. In a 300-card grid on a fast Mac: 40ms for the loop, against 3ms when all the reads come first. On a phone it is several dropped frames.

```js
const heights = items.map((el) => el.offsetHeight); // every read
items.forEach((el, i) => { el.style.height = `${heights[i]}px`; }); // then every write
```

- The same holds across functions: a helper that measures, called inside a loop that writes, thrashes just the same. Gather what you need first.
- `ResizeObserver` hands you sizes the browser has already computed, without forcing anything. Prefer it whenever the question is "how big is it now?", and it also covers fonts and images that arrive later.
- In the Performance panel, thrashing shows as a row of purple Layout blocks marked "Forced reflow".

**A masonry grid** is the classic case. Each card spans as many small rows as its content needs. Measure the content, not the card: in an 8px-row grid the card itself is stretched to 8px, whatever it holds:

```css
.masonry { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); grid-auto-rows: 8px; column-gap: 12px; }
```
```js
const ROW = 8, GAP = 12;
const ro = new ResizeObserver((entries) => {
  for (const e of entries) { // sizes come in already measured: writes only
    const rows = Math.ceil((e.borderBoxSize[0].blockSize + GAP) / ROW);
    e.target.parentElement.style.gridRowEnd = `span ${rows}`;
  }
});
for (const card of grid.children) ro.observe(card.firstElementChild); // <article><div class="inner">…
```

Native masonry (`display: grid-lanes`) is arriving in browsers; where `CSS.supports("display", "grid-lanes")` is true, it replaces this script.

## Lighter Blur While Scrolling

A large `backdrop-filter: blur()` is re-computed for every frame the content behind it moves. During a fast scroll that is the frame that drops, and the bar looks smeared anyway. Lower the radius while scrolling and restore it once the page rests:

```css
.navbar {
  background: color-mix(in oklab, var(--background) 80%, transparent); /* text stays readable with less blur */
  backdrop-filter: blur(24px);
}
.navbar[data-scrolling] { backdrop-filter: blur(8px); }
```

```js
const nav = document.querySelector(".navbar");
let rest;
addEventListener("scroll", () => {
  if (!nav.hasAttribute("data-scrolling")) nav.setAttribute("data-scrolling", ""); // write once, not per event
  clearTimeout(rest);
  rest = setTimeout(() => nav.removeAttribute("data-scrolling"), 120);
}, { passive: true });
```

Don't transition `backdrop-filter`: animating a blur costs more than the blur. The switch is invisible while things move. Toggling an attribute keeps the values in CSS, so themes and reduced transparency (`prefers-reduced-transparency: reduce`, solid background, no blur) stay in one place.

## Blur on Its Own Layer

Keep `backdrop-filter` off the element you animate. A separate blur layer lets the content scale and fade without dragging the blur through every frame, and lets each animate on its own terms. Where that layer sits matters:

- **A dimmed, blurred page behind a dialog** belongs on the backdrop, not the panel: UI SDK's `DialogBackdrop` (or `::backdrop` on a native `<dialog>`). It is a sibling of the panel, so the panel scales and fades freely while the backdrop only fades its `opacity`. Never animate the blur radius itself.
- **Never fade an ancestor of the glass.** Any ancestor with `opacity` below 1 (or a `filter`, `mask`, `clip-path` or `mix-blend-mode`) becomes the blur's backdrop root in Chromium: the glass, whether a child, a `::before` or a toolbar deep inside a section that fades in, sees nothing behind that ancestor. The blur is gone for the whole fade and pops in on the last frame, when opacity reaches 1. Fade the glass element itself instead. Transforms (`scale`, `translate`) on ancestors are safe.
- **A frosted panel that fades in**: keep the blur on the panel element itself, so it fades with it, or on a sibling layer under the panel that fades on the same timing. A `::before` works only when the panel animates transforms alone.

```css
/* The page behind blurs; the panel stays free to scale and fade */
[data-slot="dialog-backdrop"] {
  backdrop-filter: blur(8px);
  background: rgb(0 0 0 / 0.3);
  transition: opacity 200ms var(--ease-out);
  &:is([data-starting-style], [data-ending-style]) { opacity: 0; }
}
```

## Loading Fast Enough to Feel Instant

- **The main picture.** The largest image above the fold gets `fetchpriority="high"` and never `loading="lazy"`. Everything below the fold gets `loading="lazy"`.
- **Image weight.** Serve AVIF or WebP through `srcset` and `sizes`. A 2400px photo in a 400px card is the most common slow page there is.
- **No jumps.** Give images, embeds, ads and late banners their space in advance with `width` and `height` or `aspect-ratio`. The `height` attribute counts as a CSS height: once CSS sets the width (`width: 100%`) or an `aspect-ratio`, add `height: auto`, or the picture keeps the attribute's height and stretches. Insert new content below what people are reading, never above. Finding and fixing every kind of shift: [layout-shift.md](layout-shift.md).
- **Long pages.** `content-visibility: auto` with `contain-intrinsic-size: auto 500px` skips rendering of sections that are off-screen. Past a few hundred rows, virtualise ([data.md](data.md)).
- **Next page.** Prefetch on hover or focus, when intent is clear, not for every link on screen.
- **A click answers within 100ms.** Paint the pressed or pending state first, then do the heavy work after a frame. Break up anything over 50ms.

---

## Protect the Main Thread (WebGL and heavy canvas)

A 3D scene that costs nothing on a laptop with a GPU can block the main thread for seconds where WebGL is drawn in software, as in PageSpeed's lab runs. A 90+ local Lighthouse score doesn't rule it out, so test the deployed page in PageSpeed, mobile tab.

Move the whole scene to a worker, not just part of it:

| Work | Where |
| --- | --- |
| Draw calls, frame loop | Worker, on an `OffscreenCanvas` |
| three.js itself | Imported only by the worker, so the page never parses it |
| Textures | `fetch` + `createImageBitmap` in the worker |
| Scene code | Plain three.js; a framework wrapper would drag the framework into the worker |

```js
// page
const canvas = document.querySelector("canvas");
if ("transferControlToOffscreen" in canvas) {
  const worker = new Worker(new URL("./scene.worker.js", import.meta.url), { type: "module" });
  const offscreen = canvas.transferControlToOffscreen(); // once per canvas
  worker.postMessage({ type: "init", canvas: offscreen, dpr: Math.min(devicePixelRatio, 2) }, [offscreen]);
  new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect;
    worker.postMessage({ type: "resize", width, height });
  }).observe(canvas);
} // else: keep a static image behind the canvas
```

- The worker has no DOM: forward pointer positions and size, and call `renderer.setSize(w, h, false)`.
- Stop the loop when the canvas is off-screen or the tab is hidden. With reduced motion, render one still frame.
- A canvas can be transferred only once. If the framework may mount a component twice (React Strict Mode, hot reload), create the canvas in the mount step instead of the template.

**Reading the score:** Total Blocking Time is a lab metric. Google's ranking uses Core Web Vitals measured on real visitors (LCP, INP, CLS). Less main-thread work usually helps INP, but a lab score of 100 is not itself a ranking signal.
