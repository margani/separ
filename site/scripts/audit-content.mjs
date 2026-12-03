// Content audit (issue #3). Exit 0: every check passed. 1: a check failed. 2: it could not run.
//   node scripts/audit-content.mjs [content-dir] [--complete]
// Without --complete, topics listed in topics.json but not written yet are only counted.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs"
import { join, dirname, resolve, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const complete = args.includes("--complete")
const root = resolve(args.find((a) => !a.startsWith("--")) ?? join(here, "../../content"))
const topics = JSON.parse(readFileSync(join(here, "topics.json"), "utf8"))

export const HEADINGS = {
  en: [
    "In short",
    "Why it matters",
    "What to do",
    "What this does not protect against",
    "If it already happened",
    "Sources",
  ],
  fa: [
    "خلاصه",
    "چرا مهم است",
    "چه کار کنید",
    "این کارها جلوی چه چیزی را نمی‌گیرند",
    "اگر پیش آمده است",
    "منابع",
  ],
}

const fails = []
let checks = 0
const check = (ok, message) => {
  checks++
  if (!ok) fails.push(message)
}
if (!existsSync(root)) {
  console.error(`audit: ${root} does not exist`)
  process.exit(2)
}
const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
const files = walk(root)
  .filter((p) => p.endsWith(".md"))
  .map((p) => relative(root, p).split(sep).join("/"))
  .sort()
if (!files.length) {
  console.error("audit: no pages found")
  process.exit(2)
}

const topicSlugs = topics.sections.flatMap((s) => s.topics.map((t) => `${s.id}/${t}`))
const pathSlugs = topics.paths.map((p) => `paths/${p.id}`)
// Every section has an index page, which is what gives its Explorer folder a title.
const indexSlugs = [...topics.sections.map((s) => s.id), "paths"].map((id) => `${id}/index`)
const known = new Set([...topicSlugs, ...pathSlugs, ...indexSlugs, "index", "privacy", "about/index", "about/updates"])
const names = new Set()
for (const f of files) {
  const name = f.split("/").pop()
  check(!names.has(name) || /^index/.test(name), `${f}: file name used twice (links are by name)`)
  names.add(name)
}

const parsed = new Map()
for (const file of files) {
  const fa = file.endsWith(".fa.md")
  const slug = file.replace(/(\.fa)?\.md$/, "")
  check(known.has(slug), `${file}: not listed in scripts/topics.json`)
  check(
    files.includes(fa ? `${slug}.md` : `${slug}.fa.md`),
    `${file}: has no ${fa ? "English" : "Persian"} twin`,
  )
  const text = readFileSync(join(root, file), "utf8")
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text)
  check(!!fm, `${file}: no front matter`)
  const front = fm?.[1] ?? ""
  const body = fm ? text.slice(fm[0].length) : text
  check(/^title: \S.*/m.test(front), `${file}: no title`)
  check(/^description: .{20,}/m.test(front), `${file}: description missing or too short`)

  const links = [...body.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1])
  for (const href of links) {
    if (/^(https?:|mailto:|#)/.test(href)) continue
    const target = href.split("#")[0]
    // Links are bare file names ("passwords.md", "passwords.fa.md"), resolved by Quartz.
    check(/^[a-z0-9-]+(\.fa)?\.md$/.test(target), `${file}: internal link must be name.md: ${href}`)
    check(names.has(target), `${file}: broken link ${href}`)
    check(target.endsWith(".fa.md") === fa, `${file}: link leaves the page's language: ${href}`)
  }
  check(!/<(script|img|iframe|link)\b|!\[/i.test(body), `${file}: embeds are not allowed`)

  const page = { fa, links, sources: [], heads: [] }
  parsed.set(file, page)
  if (!topicSlugs.includes(slug)) continue

  const checkedOn = /^lastChecked: (\d{4}-\d{2}-\d{2})$/m.exec(front)?.[1]
  check(
    !!checkedOn && !Number.isNaN(Date.parse(checkedOn)) && new Date(checkedOn) <= new Date(),
    `${file}: lastChecked must be a past date, YYYY-MM-DD`,
  )
  const heads = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())
  const want = HEADINGS[fa ? "fa" : "en"]
  check(
    JSON.stringify(heads) === JSON.stringify(want),
    `${file}: headings ${JSON.stringify(heads)} differ from the template`,
  )
  const parts = body.split(/^## .+$/m).slice(1)
  parts.forEach((part, i) => check(part.trim().length > 40, `${file}: section ${i + 1} is empty`))
  const sources = (parts[want.length - 1] ?? "").split("\n").filter((l) => l.startsWith("- "))
  check(sources.length >= 2, `${file}: fewer than 2 sources`)
  for (const line of sources) {
    const url = /\((https:\/\/[^)\s]+)\)/.exec(line)?.[1]
    check(!!url, `${file}: source without an https link: ${line.slice(0, 80)}`)
    check(/\d{4}-\d{2}-\d{2}/.test(line), `${file}: source without access date: ${line.slice(0, 80)}`)
    if (url) page.sources.push(url)
  }
}

// The twins must stand on the same evidence.
for (const [file, page] of parsed) {
  if (page.fa) continue
  const twin = parsed.get(file.replace(/\.md$/, ".fa.md"))
  if (!twin) continue
  check(
    JSON.stringify([...page.sources].sort()) === JSON.stringify([...twin.sources].sort()),
    `${file}: sources differ from the Persian twin`,
  )
  if (file.startsWith("paths/"))
    check(
      JSON.stringify(page.links) === JSON.stringify(twin.links.map((l) => l.replace(".fa.md", ".md"))),
      `${file}: path steps differ from the Persian twin`,
    )
}

const missing = [...known].filter((s) => !files.includes(`${s}.md`))
if (complete) for (const s of missing) check(false, `${s}: not written yet`)

console.log(`audit: ${files.length} pages, ${missing.length} not written yet, ${checks} checks`)
if (fails.length) {
  console.error(fails.map((f) => "FAIL " + f).join("\n"))
  console.error(`${fails.length} failed`)
  process.exit(1)
}
console.log("audit: all passed")
