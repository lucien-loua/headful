# Layout, Mobile and Theme

## Spacing Carries Meaning

Space inside a group must be smaller than space between groups. If a label sits as far from its own input as from the previous one, the eye can't pair them.

Use the project's spacing scale. A lone `13px` is either an optical correction (leave a comment) or a mistake. Let the parent own spacing with `gap`; margins on children leak when components move.

## Hierarchy

Before making something louder, make its neighbours quieter. Change one or two of size, weight and colour, rarely all three. One primary button per view: two primaries means none.

Cap reading text near 65 characters (`max-width: 65ch`). Tighten letter-spacing slightly on large headings; loosen it slightly on small all-caps labels.

---

## Mobile

```css
/* 100vh is taller than the visible area on mobile browsers */
.screen { min-height: 100vh; min-height: 100dvh; }

/* Notch and home indicator. env() is 0 unless the viewport meta
   has viewport-fit=cover */
.bottom-bar { padding-bottom: max(16px, env(safe-area-inset-bottom)); }

/* Scrolling a sheet to its end must not scroll the page behind.
   contain keeps the bounce at the edge; none would remove it */
.sheet { overflow-y: auto; overscroll-behavior: contain; }

/* Removes double-tap-to-zoom handling on controls, keeps pinch zoom */
button, a { touch-action: manipulation; }
```

### On-screen keyboard

By default the keyboard can cover a bottom-anchored input. Ask the browser to shrink the layout instead, keeping the usual values in the same tag:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
```

Support varies, Safari on iOS in particular, so test chat inputs and bottom bars on a real iPhone. The fallback is to follow `window.visualViewport` (`resize` event, `height`, `offsetTop`).

### Page borders that survive overscroll

A frame drawn with borders on `body` slides away when the page rubber-bands. Draw it on a fixed pseudo-element, which stays with the window:

```css
body::before {
  content: "";
  position: fixed; inset: 0;
  z-index: var(--z-sticky);
  border-inline: 1px solid var(--border);
  pointer-events: none;
}
```

### Touch details

- Anything revealed on hover needs another route on touch. Gate with `@media (hover: hover)` and show it by default otherwise.
- Never set `user-scalable=no` or `maximum-scale=1`.
- Horizontal lists: let the last visible item be cut in half. That is what tells people it scrolls.
- Use container queries when a component lives in both a sidebar and a main column: its width matters, not the window's.

---

## Other Languages and Directions

- Use logical properties: `margin-inline-start`, `padding-inline`, `inset-inline-end`, `text-align: start`. Arabic and Hebrew then mirror without a second stylesheet.
- Mirror icons that point along the reading direction (back, next, send). Leave clocks, media controls, logos and ticks as they are.
- Let labels grow by a third, and wrap or stack before truncating.
- Set `lang` on the page, and on passages in another language: it drives hyphenation, quotes and the voice of screen readers.
- User content can be in any direction: `dir="auto"` on inputs and messages.

---

## Stacking

Escalating z-index (`50`, `999`, `99999`) is a symptom. Usually two elements sit in different stacking contexts and no number can win.

```css
:root {
  --z-sticky: 10;
  --z-dropdown: 20;
  --z-overlay: 30;
  --z-toast: 40;
}
/* Keep a component's internal z-indexes from leaking out */
.card { isolation: isolate; }
```

Render overlays in a portal or the browser's top layer (`<dialog>`, `popover`), where `overflow: hidden` and parents' stacking contexts can't reach them.

`transform`, `filter`, `opacity` below 1 and `will-change` each create a stacking context. If a dropdown went under its neighbour after you added an animation, that is why.

---

## Colour and Dark Mode

**Semantic tokens.** Components use `--surface`, `--text-muted`, `--border`; never raw palette values. Dark mode then becomes one set of reassignments instead of a `dark:` hunt.

**Dark is not inverted light:**

| Aspect | Light | Dark |
| --- | --- | --- |
| Elevation | Shadow | Lighter surface: higher is lighter |
| Base | White or near-white | Very dark grey; pure black makes text smear on OLED scroll |
| Body text | Near-black | Off-white; pure white glares |
| Accents | Saturated | Slightly lighter, less saturated |

```css
/* Native scrollbars, inputs and date pickers follow the theme; "system" follows the OS */
:root { color-scheme: light dark; }
:root[data-color-scheme="light"] { color-scheme: light; }
:root[data-color-scheme="dark"] { color-scheme: dark; }
:root { --surface: light-dark(#fff, #18181b); } /* each token once, both themes */
```

- Apply the saved theme before first paint, or users get a white flash. With UI SDK, `createColorScheme({ storage: createLocalStorage("color-scheme"), global: true })` from `@ui-sdk/core`, passed to `Preferences`, does it: rendered on the server, it adds the script that sets `data-color-scheme` before paint. It also follows the system while the choice is "system" and says which scheme is showing, for the sun or moon icon. Otherwise, a small inline script in `<head>`.
- Switch the theme with transitions off. Otherwise every element fades at its own speed, and for a moment the page is half light, half dark:

```css
.theme-switching *, .theme-switching *::before, .theme-switching *::after { transition: none !important; }
```
```js
function setScheme(next) { // "light" | "dark" | "system"
  const root = document.documentElement;
  root.classList.add("theme-switching");
  colorScheme.set(next); // UI SDK writes the attribute at once; by hand: root.dataset.colorScheme = next
  getComputedStyle(root).color; // apply the new colours now, while transitions are off
  root.classList.remove("theme-switching");
}
```

  Both details matter. Removed without the `getComputedStyle` line, the class never takes effect and everything still fades. Without the pseudo-elements, borders and icons drawn with `::before` keep fading after the rest has switched. A deliberate, uniform switch is the other option: one crossfade of the whole page with `document.startViewTransition(() => setScheme(next))`.
- Contrast: 4.5:1 for text, 3:1 for large text and for control boundaries. Check placeholder and muted text first; they fail most often.
- Colour never carries meaning alone. Add an icon, a label or a shape.

**Check both themes** for every change, not just the one you are working in.
