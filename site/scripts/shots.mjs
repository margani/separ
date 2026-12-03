// Screenshots for the visual check: node scripts/shots.mjs <url> <outdir> <path...>
import { chromium } from "playwright"
const [base, out, ...paths] = process.argv.slice(2)
const browser = await chromium.launch()
for (const [name, viewport] of [["desktop", { width: 1280, height: 900 }], ["phone", { width: 390, height: 844 }]])
  for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport, colorScheme })
    for (const p of paths) {
      await page.goto(base + p, { waitUntil: "load" })
      await page.waitForTimeout(400)
      const slug = p.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home"
      await page.screenshot({ path: `${out}/${slug}-${name}-${colorScheme}.png` })
    }
    await page.close()
  }
await browser.close()
