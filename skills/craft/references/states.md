# States and Real Content

Most UI looks right with three tidy items and a fast network. It feels unfinished everywhere else. Design the states below before polishing the happy path.

## The State Inventory

For any component that shows data or triggers work, decide what each state looks like:

| State | Question to answer |
| --- | --- |
| Loading (first time) | What holds the space so nothing jumps? |
| Refreshing | Can the old data stay visible? (Almost always yes) |
| Empty, never used | What is this for, and what is the first action? |
| Empty, filtered | Which filter caused it, and how do I clear it? |
| Error | What happened, is my work safe, what do I do now? |
| Partial | What if one of four widgets fails? (Never blank the page) |
| Overflowing | 1 item, 1,000 items, a 60-character name |
| Disabled / no permission | Why, and who can unlock it? |

The two empty states are different screens. "No projects yet, create one" is wrong when the user has 40 projects and a bad search term.

---

## Loading

Pick by expected wait:

| Wait | Show |
| --- | --- |
| Under ~200ms | Nothing. A flash of spinner feels slower than no spinner |
| ~200ms–1s | Inline indicator on the element that was clicked |
| Over ~1s, known layout | Skeleton with the same dimensions as the content |
| Several seconds or more | Real progress, or text naming the current step |

Delay the indicator, and once it is visible keep it up briefly so it never flickers:

```js
function delayedPending(show, { delay = 200, minVisible = 400 } = {}) {
  let timer, visible = false, shownAt = 0;
  return (pending) => {
    clearTimeout(timer);
    if (pending === visible) return;
    const wait = pending ? delay : Math.max(0, minVisible - (performance.now() - shownAt));
    timer = setTimeout(() => {
      visible = pending;
      if (pending) shownAt = performance.now();
      show(pending);
    }, wait);
  };
}

const setPending = delayedPending((on) => list.toggleAttribute("data-loading", on));
```

A skeleton that doesn't match the final layout is worse than none: it promises one shape and delivers another. Derive it from the real component's spacing and line heights.

### Buttons that wait

Return the Promise from the click handler of UI SDK's `Button`: it gets `data-pending`, keeps focus, ignores further presses, and tells screen readers after a second (`pending-announcement="Saving"`, in the page's language). If the Promise rejects, `state.error` holds the error for a retry label.

Swapping "Save" for a spinner resizes the button and moves its neighbours. Mark both contents with `data-show` and stack them in one grid cell:

```vue
<Button @click="save" pending-announcement="Saving">
  <span data-show="idle">Save</span>
  <span data-show="pending" data-slot="spinner" aria-hidden="true"></span>
</Button>
```

```css
:has(> [data-show]) { display: inline-grid; place-items: center; } /* the element that holds them */
[data-show] { grid-area: 1 / 1; }
[data-slot="button"]:not([data-pending]) [data-show="pending"],
[data-slot="button"][data-pending] [data-show="idle"] { visibility: hidden; }

/* Fast saves never show the spinner: the swap waits 200ms */
[data-slot="button"][data-pending] [data-show] { animation: 0s 200ms both; }
[data-slot="button"][data-pending] [data-show="idle"] { animation-name: still-shown; }
[data-slot="button"][data-pending] [data-show="pending"] { animation-name: still-hidden; }
@keyframes still-shown { from { visibility: visible; } }
@keyframes still-hidden { from { visibility: hidden; } }
```

`visibility` keeps both in the layout, so the width never changes. With no dependency, the same CSS works on a native `<button>` with `aria-busy` in place of `data-pending`; block repeat submits in the handler.

---

## Content That Streams In

Chat answers, logs and generated text arrive in pieces, and the layout moves with them.

- Follow the end only while the reader is already there. If they scroll up, stop, and offer a "Jump to latest" button.
- Show something at once ("Thinking", the first step), because the first word can take seconds.
- Keep a Stop button where Send was, and keep the partial answer after stopping or failing.
- Render in batches, once per frame at most. Don't fade in each word: it makes reading slower.
- Announce the finished message to screen readers, not every fragment.

```js
const nearEnd = (el) => el.scrollHeight - el.scrollTop - el.clientHeight < 48;

function append(list, node) {
  const follow = nearEnd(list); // read before the content changes
  list.append(node);
  if (follow) list.scrollTop = list.scrollHeight;
}
```

## Offline and Stale

Say "Offline. Changes will sync later." only if they will. Show when data was last updated if people make decisions with it. When a request times out, offer Retry next to what failed, and keep the rest of the page usable.

---

## Optimistic Updates

Update immediately when the action nearly always succeeds and is easy to reverse: like, reorder, rename, toggle. On failure, roll back **and say so**; a silent rollback looks like a bug.

Wait for the server when being wrong is costly: payments, sending, permissions, permanent deletion.

## Undo Beats Confirm

For reversible actions, act at once and offer "Undo" in a toast. People click through confirmation dialogs by reflex, so they protect little. Keep dialogs for what truly cannot be undone, and name the action on the button: "Delete 3 files", not "OK" (`AlertDialog`, [overlays.md](overlays.md)).

```ts
import { toast } from "@ui-sdk/vue/toast" // same path in each package: @ui-sdk/react/toast, @ui-sdk/web/toast, ...

archive(ids)
toast(`${ids.length} conversations archived`, {
  action: { label: "Undo", onAction: () => restore(ids) },
})
```

Place one `ToastRegion` near the app root; before calling `toast()` in a single component, check that the app has one. If you can't see it, confirm small things in place: the button reads "Copied" for two seconds, with `announce()`. The region pauses on hover and focus, stacks and swipes; the wording and the Undo are yours. `toast.promise(save, { loading, success, error })` turns one toast from "Saving" into the result.

When a result appears away from focus and no part announces it (a sort finished, a link copied), call `announce("Link copied")` from `@ui-sdk/core`. It writes to a shared live region that already exists.

---

## Error Messages

Say what happened, then what to do. No codes, no blame, no "Oops".

| Before | After |
| --- | --- |
| Something went wrong | Couldn't save. Check your connection, then try again. |
| Invalid input | Enter a date after 1 January 2026. |
| Error 413 | This file is 12 MB. The limit is 5 MB. |

Put the error where the problem is. A toast that disappears is the wrong place for something the user must fix.

---

## Surviving Real Content

```css
/* Flex and grid children refuse to shrink below their content by default.
   This is the usual cause of "truncate doesn't work". */
.row > .label { min-width: 0; }

/* Long URLs and emails */
.user-content { overflow-wrap: anywhere; }

/* Reserve media space to prevent layout shift (more in layout-shift.md) */
.thumb { aspect-ratio: 16 / 9; object-fit: cover; width: 100%; }

/* Page doesn't jump when a scrollbar appears */
html { scrollbar-gutter: stable; }
```

- Truncate only when the full text is reachable elsewhere. Never hide the part that distinguishes items: truncate the middle of `report-2026-final-v2.pdf`, not the end, and keep both ends of numbers checked by eye ([overflow.md](overflow.md#keep-what-tells-items-apart)).
- Translations run longer than English, often by a third or more for short labels. No fixed-width buttons.
- Format dates, numbers and money with `Intl`, never by string concatenation. `Intl.PluralRules` handles plurals; `n > 1 ? "s" : ""` does not.
- Broken avatar or image: fall back to initials or a neutral tile, never the browser's broken icon.

**Stress test before calling it done:** 0 items, 1 item, 200 items, a very long unbroken word, missing image, failed request.
