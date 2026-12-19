// Carry an element across (continuity.md): the browser photographs the page, the change runs, and every named
// piece moves from its old place to its new one. With no view transitions, or with reduced motion, the change
// is simply instant.
export const still = matchMedia("(prefers-reduced-motion: reduce)")

let named = []
let running

// shared: [name, the element before, the element after] for each piece. Both are functions, read at the right moment.
export async function carry(shared, change) {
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
    await change()
    for (const [name, , after] of shared) give(after(), name)
  }))
  transition.ready.catch(() => {}) // rejects when the next transition cuts this one short
  await transition.finished.catch(() => {})
  if (running === transition) clear()
}
