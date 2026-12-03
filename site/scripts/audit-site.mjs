// Browser audit of a running copy of the build (issue #2). Opens every built page and fails on a
// request to another origin, a cookie, anything stored without being asked, a service worker, a
// script error, sideways scrolling on a phone, a wrong lang/dir or a dead internal link. Then it
// uses the page as a reader would, and checks that the offline copy is stored only on request and is removed again.
//   node scripts/audit-site.mjs http://127.0.0.1:8798
// Exit 0 passed, 1 failed, 2 could not run.
import { readdirSync, statSync } from "node:fs"
import { join, relative, dirname, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"

const base = process.argv[2]?.replace(/\/$/, "")
if (!base) {
  console.error("usage: audit-site.mjs <url>")
  process.exit(2)
}
const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public")
const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
const pages = walk(publicDir)
  .filter((p) => p.endsWith(".html"))
  .map((p) => "/" + relative(publicDir, p).split(sep).join("/").replace(/\.html$/, ""))
  .map((u) => (u === "/index" ? "/" : u))
  .filter((u) => u !== "/404")
if (!pages.length) {
  console.error("audit-site: no pages in public/")
  process.exit(2)
}

const origin = new URL(base).origin
const fails = []
let checked = 0
const links = new Set()
const browser = await chromium.launch()

function watch(context, where) {
  context.on("request", (r) => {
    const u = r.url()
    if (!u.startsWith("data:") && new URL(u).origin !== origin) fails.push(`${where()}: off-origin request ${u}`)
  })
}
for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 800 }],
  ["phone", { width: 390, height: 844 }],
]) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  let at = ""
  watch(context, () => `${name} ${at}`)
  page.on("pageerror", (e) => fails.push(`${name} ${at}: script error ${e.message}`))
  page.on("console", (m) => m.type() === "error" && fails.push(`${name} ${at}: console ${m.text()}`))
  for (at of pages) {
    const res = await page.goto(base + at, { waitUntil: "load" })
    await page.waitForTimeout(150)
    if (!res || res.status() !== 200) fails.push(`${name} ${at}: status ${res?.status()}`)
    const s = await page.evaluate(async () => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      wide: document.documentElement.scrollWidth - innerWidth,
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
      workers: (await navigator.serviceWorker.getRegistrations()).length,
      links: [...document.querySelectorAll("a[href]")].map((a) => a.href),
      title: document.querySelector("h1")?.textContent ?? "",
    }))
    const fa = at.endsWith(".fa")
    if (s.lang !== (fa ? "fa" : "en") || s.dir !== (fa ? "rtl" : "ltr")) fails.push(`${name} ${at}: lang=${s.lang} dir=${s.dir}`)
    if (!s.title) fails.push(`${name} ${at}: no h1`)
    if (s.wide > 0) fails.push(`${name} ${at}: scrolls sideways by ${s.wide}px`)
    if (s.local.length || s.session.length) fails.push(`${name} ${at}: stored ${[...s.local, ...s.session]}`)
    if (s.workers) fails.push(`${name} ${at}: service worker without being asked`)
    for (const l of s.links) if (new URL(l).origin === origin) links.add(l.split("#")[0])
    checked++
  }
  if ((await context.cookies()).length) fails.push(`${name}: cookies set`)
  await context.close()
}

for (const l of links) {
  const r = await fetch(l)
  if (!r.ok) fails.push(`dead link ${l} (${r.status})`)
}

// A reader using the layout: moving around, folders, graph, search, theme, reader mode and the
// language button. Only what the privacy page names may be stored.
const ALLOWED = ["theme", "separ.lang", "separ.reader.v1", "explorerScrollTop", "search-term"]
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  watch(context, () => "journey")
  page.on("pageerror", (e) => fails.push(`journey: script error ${e.message}`))
  page.on("console", (m) => m.type() === "error" && fails.push(`journey: console ${m.text()}`))
  const stored = async (step, expected) => {
    await page.waitForTimeout(700)
    const keys = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)])
    const extra = keys.filter((k) => !ALLOWED.includes(k))
    if (extra.length) fails.push(`journey ${step}: stored ${extra}`)
    if (expected && !keys.includes(expected)) fails.push(`journey ${step}: ${expected} was not saved`)
  }
  try {
    await page.goto(base + "/", { waitUntil: "load" })
    await page.locator(".explorer .folder-icon").first().click()
    await stored("folder opened")
    await page.locator("article a.internal").first().click()
    await page.waitForURL(base + "/privacy")
    await stored("in-site link", "explorerScrollTop")
    await page.locator(".global-graph-icon").click()
    await page.locator(".global-graph-outer canvas").waitFor()
    await stored("graph")
    await page.keyboard.press("Escape")
    await page.locator(".search-button").click()
    await page.keyboard.type("privacy")
    await page.locator(".result-card").first().waitFor()
    await page.keyboard.press("Escape")
    await stored("search")
    await page.locator("button.darkmode").click()
    await stored("theme button", "theme")
    await page.locator(".ps-reader-btn").click()
    await page.locator("html.ps-reader").waitFor()
    await stored("reader mode")
    await page.keyboard.press("Escape")
    await page.locator(".ps-sitelang").click()
    await page.waitForURL(base + "/privacy.fa")
    await stored("language button", "separ.lang")
    if ((await page.locator("html").getAttribute("dir")) !== "rtl") fails.push("journey: Persian page is not rtl")
  } catch (e) {
    fails.push(`journey: ${e.message.split("\n")[0]}`)
  }
  if ((await context.cookies()).length) fails.push("journey: cookies set")
  checked++
  await context.close()
}

// The device switching between light and dark is not the reader choosing, and choosing what the
// device already shows is not a choice to remember (the privacy page says so).
{
  const context = await browser.newContext({ colorScheme: "light" })
  const page = await context.newPage()
  watch(context, () => "theme")
  const theme = () => page.evaluate(() => localStorage.getItem("theme"))
  try {
    await page.goto(base + "/privacy", { waitUntil: "load" })
    // Quartz attaches its listener on its own "nav" event, shortly after load.
    await page.waitForTimeout(500)
    await page.emulateMedia({ colorScheme: "dark" })
    await page.locator('html[saved-theme="dark"]').waitFor()
    if ((await theme()) !== null) fails.push("theme: stored when only the device changed")
    await page.locator("button.darkmode").click()
    if ((await theme()) !== "light") fails.push("theme: the reader's choice was not saved")
    await page.locator("button.darkmode").click()
    if ((await theme()) !== null) fails.push("theme: stored although it matches the device")
  } catch (e) {
    fails.push(`theme: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// Search lists only the language being read; a result hidden by CSS alone could still be opened.
{
  const context = await browser.newContext()
  const page = await context.newPage()
  watch(context, () => "search")
  try {
    for (const [from, fa] of [["/", false], ["/index.fa", true]]) {
      await page.goto(base + from, { waitUntil: "load" })
      // Over a real network a click straight after load lands before Quartz has wired the button.
      await page.locator(".search-button").click()
      await page.locator(".search-container.active").waitFor({ timeout: 2000 }).catch(() => page.locator(".search-button").click())
      await page.locator(".search-container.active").waitFor()
      await page.keyboard.type("cloudflare")
      await page.locator("a.result-card:not(.no-match)").first().waitFor()
      const ids = await page.locator("a.result-card:not(.no-match)").evaluateAll((l) => l.map((a) => a.id))
      const other = ids.filter((id) => id.endsWith(".fa") !== fa)
      if (other.length) fails.push(`search on ${from}: lists the other language: ${other}`)
    }
  } catch (e) {
    fails.push(`search: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// A link to a section must stop below the sticky title row, which painted over the heading.
for (const viewport of [{ width: 900, height: 500 }, { width: 390, height: 844 }]) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  watch(context, () => "anchor")
  try {
    for (const from of ["/privacy", "/privacy.fa"]) {
      await page.goto(base + from, { waitUntil: "load" })
      const id = await page.locator("article h2[id]").nth(1).getAttribute("id")
      // A new document each time, so this is a fresh load and not a jump within the page.
      await page.goto("about:blank")
      await page.goto(`${base}${from}#${encodeURIComponent(id)}`, { waitUntil: "load" })
      await page.waitForTimeout(2000)
      const { top, cover } = await page.evaluate((id) => ({
        top: document.getElementById(id).getBoundingClientRect().top,
        // The stuck row is the title on wide screens and the top toolbar on a phone.
        cover: document.querySelector(innerWidth > 800 ? ".page-header" : ".sidebar.left").getBoundingClientRect().bottom,
      }), id)
      if (top > cover + 48) fails.push(`anchor on ${from}: heading at ${top}px leaves a gap under the stuck row (${cover}px)`)
      if (top < cover - 1) fails.push(`anchor on ${from}: heading at ${top}px is under the stuck row (${cover}px, ${viewport.width}px wide)`)
    }
  } catch (e) {
    fails.push(`anchor: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// A restored list position must not leave the current page out of view, in either language.
for (const from of ["/privacy", "/privacy.fa"]) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 420 } })
  const page = await context.newPage()
  watch(context, () => "explorer")
  try {
    await page.goto(base + from, { waitUntil: "load" })
    await page.waitForTimeout(700)
    await page.evaluate(() => sessionStorage.setItem("explorerScrollTop", "0"))
    await page.reload({ waitUntil: "load" })
    await page.waitForTimeout(700)
    const r = await page.evaluate(() => {
      const list = document.querySelector(".explorer-ul")
      const a = list.querySelector(".active")?.getBoundingClientRect()
      if (!a) return { seen: false, y: scrollY, marked: false }
      const l = list.getBoundingClientRect()
      return { seen: a.top >= l.top - 1 && a.bottom <= l.bottom + 1, y: scrollY }
    })
    if (!r.seen || r.y) fails.push(`explorer on ${from}: current page not shown ${JSON.stringify(r)}`)
  } catch (e) {
    fails.push(`explorer: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// The phone drawer in a short window shows the current page when it is opened.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 300 } })
  const page = await context.newPage()
  watch(context, () => "drawer")
  try {
    await page.goto(base + "/privacy", { waitUntil: "load" })
    await page.evaluate(() => sessionStorage.setItem("explorerScrollTop", "0"))
    await page.reload({ waitUntil: "load" })
    await page.waitForTimeout(700)
    await page.locator(".explorer-toggle:visible").first().click()
    await page.waitForTimeout(900)
    const seen = await page.evaluate(() => {
      const list = document.querySelector(".explorer-ul")
      const a = list.querySelector(".active").getBoundingClientRect()
      const l = list.getBoundingClientRect()
      return a.top >= l.top - 1 && a.bottom <= Math.min(l.bottom, innerHeight) + 1
    })
    if (!seen) fails.push("drawer: current page not shown")
  } catch (e) {
    fails.push(`drawer: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// Reader mode has nothing stuck at the top: a section link lands at the top, also after an in-site
// move, and leaving the mode after a resize measures the row again.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 600 } })
  const page = await context.newPage()
  watch(context, () => "reader anchor")
  try {
    // "window": a headless browser cannot be resized while in real fullscreen.
    await context.addInitScript(() => localStorage.setItem("separ.reader.v1", JSON.stringify({ screen: "window" })))
    await page.goto(base + "/privacy", { waitUntil: "load" })
    await page.waitForTimeout(700)
    const id = await page.locator("article h2[id]").nth(1).getAttribute("id")
    const jump = async () => {
      await page.evaluate((id) => { history.replaceState(null, "", location.pathname); scrollTo(0, 0); location.hash = id }, id)
      await page.waitForTimeout(1500)
      return page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, id)
    }
    await page.locator(".ps-reader-btn").click()
    await page.waitForTimeout(500)
    const inside = await jump()
    if (inside > 40) fails.push(`reader anchor: heading at ${inside}px with nothing above it`)
    await page.evaluate((id) => window.spaNavigate(new URL("/privacy#" + encodeURIComponent(id), location.href)), id)
    await page.waitForTimeout(1500)
    const moved = await page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, id)
    if (moved > 40) fails.push(`reader anchor: in-site move left the heading at ${moved}px`)
    await page.setViewportSize({ width: 1200, height: 600 })
    await page.waitForTimeout(300)
    await page.keyboard.press("Escape")
    await page.waitForTimeout(500)
    const after = await jump()
    const cover = await page.evaluate(() => document.querySelector(".page-header").getBoundingClientRect().bottom)
    if (after < cover - 1) fails.push(`reader anchor: after leaving, heading at ${after}px under the row (${cover}px)`)
  } catch (e) {
    fails.push(`reader anchor: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// A reader who scrolls before the page has finished loading stays where they are.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  watch(context, () => "early scroll")
  try {
    let release
    const held = new Promise((r) => (release = r))
    // An image in the page that does not arrive keeps "load" waiting.
    await context.route("**/hold.png", async (route) => { await held; await route.fulfill({ body: "" }) })
    await context.route("**/privacy", async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, body: (await response.text()).replace("</body>", '<img src="/hold.png" width="1" height="1" alt=""></body>') })
    })
    await page.goto(base + "/privacy.fa", { waitUntil: "domcontentloaded" })
    const id = "what-stays-on-your-device"
    await page.goto(`${base}/privacy#${id}`, { waitUntil: "domcontentloaded" })
    await page.waitForTimeout(1500)
    if ((await page.evaluate(() => document.readyState)) === "complete") throw new Error("could not hold the load event")
    await page.mouse.move(640, 400)
    await page.mouse.wheel(0, 40)
    await page.waitForTimeout(700)
    const before = await page.evaluate(() => scrollY)
    release()
    await page.waitForTimeout(1500)
    const now = await page.evaluate(() => scrollY)
    if (Math.abs(now - before) > 2) fails.push(`early scroll: pulled back from ${before} to ${now}`)
  } catch (e) {
    fails.push(`early scroll: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// Reloading keeps the place the browser restores, even just past a linked heading.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 500 } })
  const page = await context.newPage()
  watch(context, () => "reload")
  try {
    await page.goto(base + "/privacy#what-stays-on-your-device", { waitUntil: "load" })
    await page.waitForTimeout(1500)
    await page.mouse.move(640, 300)
    await page.mouse.wheel(0, 50)
    await page.waitForTimeout(700)
    const before = await page.evaluate(() => scrollY)
    await page.reload({ waitUntil: "load" })
    await page.waitForTimeout(1500)
    const now = await page.evaluate(() => scrollY)
    // The browser's own restore lands a few pixels off; the fault was a jump back to the heading (28px up).
    if (Math.abs(now - before) > 8) fails.push(`reload: moved from ${before} to ${now}`)
  } catch (e) {
    fails.push(`reload: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// In a short window every table-of-contents entry can still be reached and clicked.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 450 } })
  const page = await context.newPage()
  watch(context, () => "short window")
  try {
    await page.goto(base + "/privacy", { waitUntil: "load" })
    await page.waitForTimeout(500)
    const links = page.locator(".toc a")
    if (!(await links.count())) fails.push("short window: no table of contents")
    for (const link of await links.all()) await link.click({ trial: true, timeout: 3000 })
  } catch (e) {
    fails.push(`short window: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}

// Offline copy: stored on request, readable offline, gone after removal.
{
  const context = await browser.newContext()
  const page = await context.newPage()
  watch(context, () => "offline")
  await page.goto(base + "/privacy", { waitUntil: "load" })
  // A step that times out must be reported with the rest, not hide it behind a stack trace.
  try {
    const button = page.locator("[data-offline] button")
    await button.filter({ hasText: "Keep" }).click()
    await button.filter({ hasText: "Remove" }).waitFor({ timeout: 30000 })
    await context.setOffline(true)
    await page.goto(base + "/privacy.fa", { waitUntil: "load" })
    if ((await page.locator("html").getAttribute("lang")) !== "fa") fails.push("offline: stored page not served")
    await context.setOffline(false)
    await page.goto(base + "/privacy", { waitUntil: "load" })
    await button.filter({ hasText: "Remove" }).click()
    await button.filter({ hasText: "Keep" }).waitFor()
    const left = await page.evaluate(async () => ({
      caches: (await caches.keys()).length,
      workers: (await navigator.serviceWorker.getRegistrations()).length,
    }))
    if (left.caches || left.workers) fails.push(`offline: left behind ${JSON.stringify(left)}`)
  } catch (e) {
    fails.push(`offline: ${e.message.split("\n")[0]}`)
  }
  checked++
  await context.close()
}
await browser.close()

console.log(`audit-site: ${pages.length} pages, ${checked} checks run, ${links.size} internal links`)
if (checked !== pages.length * 2 + 13) fails.push("audit did not finish")
if (fails.length) {
  console.error([...new Set(fails)].map((f) => "FAIL " + f).join("\n"))
  process.exit(1)
}
console.log("audit-site: all passed")
