// performance.md, "No jumps": the height attribute counts as a CSS height, so once CSS sets the width or an
// aspect-ratio, a picture without height: auto keeps the attribute's height and stretches.
import { read, section, inBoth, open } from "./lib.mjs"

// Fails when the claim leaves the skill
section(read("references/performance.md"), "The `height` attribute counts as a CSS height", "add `height: auto`")

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
body { margin: 0; width: 400px; } img { display: block; width: 100%; } .ratio { aspect-ratio: 2 / 1; } .auto { height: auto; }
</style></head><body>
<img id="width" src="/pictures/kiln.svg" width="1600" height="800" alt="">
<img id="width-auto" class="auto" src="/pictures/kiln.svg" width="1600" height="800" alt="">
<img id="ratio" class="ratio" src="/pictures/kiln.svg" width="400" height="300" alt="">
<img id="ratio-auto" class="ratio auto" src="/pictures/kiln.svg" width="400" height="300" alt="">
</body></html>`

await inBoth(async ({ browser, ok }) => {
  const p = await open(browser, { "/": page })
  await p.waitForFunction(() => [...document.images].every((i) => i.complete))
  const h = await p.evaluate(() => Object.fromEntries([...document.images].map((i) => [i.id, i.getBoundingClientRect().height])))
  const own = await p.evaluate(() => { const i = document.images[0]; return 400 * i.naturalHeight / i.naturalWidth }) // loaded, it takes the file's ratio
  ok(h.width === 800, `width: 100% alone keeps the attribute's 800px and stretches (${h.width})`)
  ok(Math.abs(h["width-auto"] - own) < 0.5, `with height: auto it follows the width at the picture's ratio (${h["width-auto"]}, ${own})`)
  ok(h.ratio === 300, `an aspect-ratio alone loses to the attribute's 300px (${h.ratio})`)
  ok(h["ratio-auto"] === 200, `with height: auto the aspect-ratio applies (${h["ratio-auto"]})`)
  await p.context().close()
})
