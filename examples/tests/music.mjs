import { chromium, webkit } from "playwright";
const URL0 = "http://localhost:8771/music/";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]].filter(([n]) => !process.argv[2] || n === process.argv[2])) {
  const b = await type.launch(); let pass = 0, fail = 0;
  const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m); };
  const errors = [];
  const open = async (query = "", options = { viewport: { width: 1280, height: 800 } }) => {
    const ctx = await b.newContext(options), p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) });
    await p.goto(URL0 + query); await p.waitForFunction(() => customElements.get("ui-slider"));
    await p.waitForTimeout(600);
    return p;
  };
  const playing = (p) => p.evaluate(() => document.body.hasAttribute("data-playing"));
  const drawer = (p) => p.locator('[data-slot="drawer-content"]');

  let p = await open();
  ok(await p.locator(".album-link").count() === 6 && await p.locator("#mini").isHidden(), "six albums, no player yet");
  await p.click('.album-link[data-album="kiln"]'); await p.waitForTimeout(700);
  ok(new URL(p.url()).searchParams.get("album") === "kiln" && await p.locator(".track").count() === 4, "the album, at its address");
  // one container: the content ends on the page's right edge, the bar's own
  const short = await p.evaluate(() => { const page = document.querySelector(".page"), r = page.getBoundingClientRect(); return r.right - parseFloat(getComputedStyle(page).paddingRight) - document.querySelector("#tracks").getBoundingClientRect().right });
  ok(Math.abs(short) < 1, `the content fills the page's column (${short}px short)`);
  ok(await p.evaluate(() => document.activeElement.id === "album-title" && document.title === "Three Days of Fire · Music"), "focus and title follow");

  await p.click(".track >> nth=1"); await p.waitForTimeout(1500);
  ok(await playing(p) && (await p.textContent("#mini-title")) === "Draught", "a track plays, the mini player shows it");
  ok(await p.getAttribute(".track >> nth=1", "aria-current") === "true", "and the list marks it");
  await p.click("#mini-play"); 
  ok(!(await playing(p)) && await p.getAttribute("#mini-play", "aria-label") === "Play", "paused, the button says Play");
  await p.locator("#album-title").focus(); await p.keyboard.press("Space");
  ok(await playing(p), "Space plays");
  await p.click("#mini-next");
  ok((await p.textContent("#mini-title")) === "White heat", "next track");

  // the player keeps going from page to page
  await p.goBack(); await p.waitForTimeout(700);
  ok(await p.locator("#library").isVisible() && await playing(p) && await p.locator("#mini").isVisible(), "Back to the library, still playing");
  ok(await p.evaluate(() => document.activeElement.dataset.album === "kiln"), "focus back on the album");

  // the sheet
  await p.click(".mini-open"); await p.waitForTimeout(900);
  ok(await drawer(p).isVisible() && (await p.textContent("#now-title")) === "White heat", "Now Playing opens");
  ok(await p.evaluate(() => document.activeElement.id === "play"), "focus on play");
  const box = await drawer(p).boundingBox();
  ok(box.y >= 0 && Math.abs(box.y + box.height - 800) < 2 && Math.abs(box.x + box.width / 2 - 640) < 10, `a sheet at the bottom, centred ${JSON.stringify(box)}`);
  await p.locator('#seek input').focus(); await p.keyboard.press("PageUp"); await p.waitForTimeout(300);
  ok((await p.textContent("#elapsed")) >= "0:15", `the keyboard seeks (${await p.textContent("#elapsed")})`);
  const track = await p.locator('#seek [data-slot="slider-control"]').boundingBox();
  await p.mouse.move(track.x + 4, track.y + track.height / 2); await p.mouse.down();
  await p.mouse.move(track.x + track.width / 2, track.y + track.height / 2, { steps: 6 }); await p.waitForTimeout(600);
  ok((await p.textContent("#elapsed")) === "2:14", `held, the time follows the pointer (${await p.textContent("#elapsed")})`);
  await p.mouse.up(); await p.waitForTimeout(400);
  ok(["2:14", "2:15"].includes(await p.textContent("#elapsed")), "let go, it plays from there");
  await p.screenshot({ path: `tests/shots/music-now-${name}.png` });
  await p.keyboard.press("Escape"); await p.waitForTimeout(900);
  ok(await drawer(p).isHidden(), "Escape closes it");
  await p.context().close();

  p = await open("?album=market", { viewport: { width: 375, height: 667 }, hasTouch: true, colorScheme: "dark" });
  await p.tap("#album-shuffle"); await p.waitForTimeout(600);
  await p.tap(".mini-open"); await p.waitForTimeout(900);
  const controls = await p.locator("#volume").boundingBox();
  ok(controls.y + controls.height <= 667, `every control fits a short phone (${controls.y + controls.height})`);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "no sideways scroll at 375");
  await p.context().close();

  p = await open("?demo=slow");
  ok(await p.locator(".album-skeleton").count() === 4, "grey covers while loading");
  await p.waitForTimeout(2400);
  ok(await p.locator(".album-link").count() === 6, "then the albums");
  await p.context().close();
  p = await open("?demo=error&album=ferry");
  await p.click("#album-play"); await p.waitForTimeout(500);
  ok(!(await playing(p)) && await p.getByText("Couldn’t play “Gangway”").count() > 0, "a failed track says so");
  await p.getByRole("button", { name: "Try again" }).click(); await p.waitForTimeout(500);
  ok(await playing(p), "Try again plays it");
  await p.context().close();
  p = await open("?demo=empty");
  ok(await p.locator("#empty").isVisible() && await p.locator(".album-link").count() === 0, "an empty library");
  await p.context().close();

  ok(errors.length === 0, `errors ${errors}`);
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
