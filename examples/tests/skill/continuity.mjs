// continuity.md, "Carry an Element Across" and "A Card That Becomes a Page", run as written: a card opens its
// story at the story's address with focus on the title, Back returns to the list where it was with focus on
// the card and no name left behind, Forward and the story's own link take the same road, and opening then
// going Back at once ends on the list. Then the picture's corners and cross-fade, caught during the move.
import { read, section, blocks, inBoth, open } from "./lib.mjs"

const md = read("references/continuity.md")
const carry = blocks(section(md, "## Carry an Element Across", "## A Card That Becomes a Page"), "js")[0]
const [transitions, corners] = blocks(section(md, "## Carry an Element Across", "## A Card That Becomes a Page"), "css")
const card = section(md, "## A Card That Becomes a Page", "## The Other Patterns")
const html = blocks(card, "html")[0]
  .replace("<!-- … -->", '<a class="card" href="/stories/kiln"><img src="/pictures/kiln.svg" width="400" height="300" alt=""><h3>A kiln</h3></a>')
  .replace("/harbour-small.jpg", "/pictures/harbour.svg")
const script = blocks(card, "js")[0]

const stories = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
[hidden] { display: none; } img { display: block; width: 200px; height: auto; } .story img { width: 600px; } .card { display: block; margin: 20px; } .spacer { height: 1500px; }
${transitions}
${corners}
</style></head><body><div class="spacer"></div>${html}
<script>
function fill(story, card) { story.querySelector("img").src = card.querySelector("img").src; story.querySelector("h1").textContent = card.querySelector("h3").textContent; story.querySelector(".story-text").textContent = "Text" }
${carry}
${script}
</script></body></html>`

// Two crops of one picture, 4:3 then 2:1, moved slowly enough to look at
const move = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
body { margin: 0; } img { display: block; height: auto; border-radius: 14px; } [hidden] { display: none; }
#a { position: absolute; left: 40px; top: 40px; width: 240px; aspect-ratio: 4/3; object-fit: cover; }
#b { position: absolute; left: 340px; top: 40px; width: 600px; aspect-ratio: 2/1; object-fit: cover; }
${transitions}
${corners}
::view-transition-group(*) { animation-duration: 2000ms !important; }
</style></head><body><img id="a" src="/pictures/kiln.svg" width="400" height="300" alt=""><img id="b" src="/pictures/kiln.svg" width="1600" height="800" alt="" hidden>
<script>
window.go = () => {
  const a = document.getElementById("a"), b = document.getElementById("b")
  a.style.viewTransitionName = "picture"
  return document.startViewTransition(() => { a.style.viewTransitionName = ""; a.hidden = true; b.hidden = false; b.style.viewTransitionName = "picture" }).ready.then(() => true)
}
</script></body></html>`

await inBoth(async ({ browser, ok }) => {
  const p = await open(browser, { "/stories": stories, "*": stories, "/move": move }, "/stories", { viewport: { width: 1000, height: 600 } })
  await p.waitForTimeout(200)
  const state = () => p.evaluate(() => ({ list: !document.querySelector(".stories").hidden, story: !document.querySelector(".story").hidden, path: location.pathname,
    focus: document.activeElement.tagName + (document.activeElement.getAttribute("href") ?? ""), names: [...document.querySelectorAll("*")].filter((el) => el.style.viewTransitionName).length }))
  const kiln = ".card[href='/stories/kiln']"
  await p.locator(kiln).scrollIntoViewIfNeeded()
  const y = await p.evaluate(() => scrollY)

  await p.click(kiln); await p.waitForTimeout(700)
  let s = await state()
  ok(s.story && !s.list && s.path === "/stories/kiln" && s.focus === "H1", `a card opens its story at its address, focus on the title ${JSON.stringify(s)}`)
  await p.goBack(); await p.waitForTimeout(700)
  s = await state()
  ok(s.list && !s.story && s.focus === "A/stories/kiln" && s.names === 0, `Back: the list, focus on the card, no name left ${JSON.stringify(s)}`)
  ok(Math.abs(await p.evaluate(() => scrollY) - y) < 2, "Back: the list where it was")
  await p.goForward(); await p.waitForTimeout(700)
  s = await state()
  ok(s.story && s.path === "/stories/kiln", `Forward opens it again ${JSON.stringify(s)}`)
  await p.click(".story-back"); await p.waitForTimeout(700)
  s = await state()
  ok(s.list && s.path === "/stories", `the story's own link takes the way back ${JSON.stringify(s)}`)
  for (let i = 0; i < 3; i++) {
    await p.click(".card[href='/stories/harbour']"); await p.goBack(); await p.waitForTimeout(800)
    s = await state()
    ok(s.list && !s.story && s.names === 0 && s.path === "/stories", `open then Back at once ends on the list ${JSON.stringify(s)}`)
  }
  await p.reload(); await p.waitForTimeout(300)
  ok((await state()).list, "the list's own address shows the list")
  await p.goto("http://skill.test/stories/kiln"); await p.waitForTimeout(300)
  s = await state()
  ok(s.story && !s.list, `a story's own address opens it directly ${JSON.stringify(s)}`)
  ok(!p.errors.length, `no errors (${p.errors.join(" | ")})`)

  // During the move: corners on the moving box and both pictures, the new one solid, the old one fading out early
  await p.goto("http://skill.test/move"); await p.waitForTimeout(300)
  await p.evaluate(() => window.go()); await p.waitForTimeout(100)
  const frame = await p.evaluate(() => {
    const style = (pseudo) => getComputedStyle(document.documentElement, pseudo)
    const running = document.getAnimations().filter((a) => a.effect?.pseudoElement)
    const on = (pseudo) => running.filter((a) => a.effect.pseudoElement === pseudo)
    return { group: style("::view-transition-group(picture)").borderTopLeftRadius, groupClip: style("::view-transition-group(picture)").overflow,
      old: style("::view-transition-old(picture)").borderTopLeftRadius, now: style("::view-transition-new(picture)").borderTopLeftRadius,
      newAnimations: on("::view-transition-new(picture)").length, oldAnimations: on("::view-transition-old(picture)").map((a) => [a.animationName, a.effect.getTiming().duration]),
      oldAbove: style("::view-transition-old(picture)").zIndex }
  })
  ok(frame.group === "14px" && frame.groupClip === "clip", `the moving box keeps its corners and clips (${frame.group}, ${frame.groupClip})`)
  ok(frame.old === "14px" && frame.now === "14px", `both pictures keep their corners (${frame.old}, ${frame.now})`)
  ok(frame.newAnimations === 0, `the new picture stays solid underneath (${frame.newAnimations} animations)`)
  ok(frame.oldAnimations.length === 1 && frame.oldAnimations[0][0] === "picture-out" && frame.oldAnimations[0][1] === 140 && frame.oldAbove === "1",
    `the old one, on top, fades out in 140ms (${JSON.stringify(frame.oldAnimations)}, z-index ${frame.oldAbove})`)
  await p.context().close()
})
