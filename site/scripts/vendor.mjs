// The Quartz graph plugin loads d3 and pixi.js from a CDN; the graph, Explorer, properties and dark
// mode scripts write to localStorage what the reader never asked to keep; and search lists both
// languages. None has an option for it, so the built files are rewritten. It throws when a plugin update changes what it expects.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join, dirname } from "node:path"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
// The package "exports" maps hide dist/, so resolve the package folder through node_modules.
const dist = (name, file) => join(dirname(require.resolve("../package.json")), "node_modules", name, "dist", file)

const CDN = {
  "https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js": "/static/vendor/d3.min.js",
  "https://cdn.jsdelivr.net/npm/pixi.js@8/dist/pixi.js": "/static/vendor/pixi.min.js",
}
const NO_STORE = "var separNoStore={getItem:function(){return null},setItem:function(){},removeItem:function(){}};\n"

// The Explorer receives its sort, filter and map functions as strings and runs them with
// `new Function`, which the CSP refuses. They are known at build time, so they are written into the
// script as ordinary functions instead.
const CALLS = {
  sortFn: /new Function\("a","b","return \("\+\w+\.sortFn\+"\)\(a, b\)"\)/,
  filterFn: /new Function\("node","return \("\+\w+\.filterFn\+"\)\(node\)"\)/,
  mapFn: /new Function\("node","\("\+\w+\.mapFn\+"\)\(node\)"\)/,
}

// With no saved position the Explorer brings the current page into view with scrollIntoView, which
// also scrolls the window: a page listed at the top level opened already scrolled past its title.
// It also skips that when a saved position exists, even if it leaves the current page out of view.
const REVEAL =
  /if\(([\w$]+)\)([\w$]+)\.scrollTop=parseInt\(\1,10\);else\{let ([\w$]+)=\2\.querySelector\("\.active"\);\3&&\3\.scrollIntoView\(\{behavior:"smooth"\}\)\}/

function revealInList(source) {
  if (!REVEAL.test(source)) throw new Error("vendor: Explorer no longer reveals the current page the same way")
  return source.replace(
    REVEAL,
    (_, saved, list, item) =>
      `if(${saved})${list}.scrollTop=parseInt(${saved},10);{let ${item}=${list}.querySelector(".active");if(${item}){let a=${item}.getBoundingClientRect(),b=${list}.getBoundingClientRect();(a.top<b.top||a.bottom>b.bottom)&&(${list}.scrollTop+=a.top-b.top)}}`,
  )
}

export function explorerFns(html) {
  const raw = /data-data-fns="([^"]*)"/.exec(html)?.[1]
  if (!raw) throw new Error("vendor: no Explorer functions in the page")
  const entity = { quot: '"', lt: "<", gt: ">", amp: "&", "#x27": "'", "#39": "'" }
  return JSON.parse(raw.replace(/&(quot|lt|gt|amp|#x27|#39);/g, (_, e) => entity[e]))
}

function inline(source, fns) {
  let out = source
  const table = []
  for (const [name, call] of Object.entries(CALLS)) {
    if (!call.test(out)) throw new Error("vendor: Explorer no longer builds " + name + " the same way")
    out = out.replace(call, () => "separFns." + name)
    // Same wrapping as the plugin: sort and filter return the value, map only runs for its effect.
    const body = fns[name] ?? (name === "mapFn" ? "(node) => {}" : null)
    if (!body) throw new Error("vendor: the page carries no " + name)
    const args = name === "sortFn" ? "a, b" : "node"
    table.push(`${name}: function (${args}) { return (${body.trim()})(${args}) }`)
  }
  return `var separFns={${table.join(",\n")}};\n` + out
}

// Search indexes both languages. Hiding the other one with CSS still left it selected, previewed and
// opened by Enter, so it is dropped before the results are drawn.
const RESULTS = /=async (\w+)=>\{if\((?=\w+\(\w+\),\1\.length===0\)\{let (\w+)=document\.createElement\("a"\);\2\.className="result-card no-match")/
const SAME_LANG = 'var separSameLang=function(r){return /\\.fa$/.test(r.slug)===(document.documentElement.lang==="fa")};\n'

function oneLanguage(source) {
  if (!RESULTS.test(source)) throw new Error("vendor: search no longer draws its results the same way")
  return SAME_LANG + source.replace(RESULTS, (_, list) => `=async ${list}=>{if(${list}=${list}.filter(separSameLang),`)
}

// Quartz saves the theme when the device switches between light and dark, and when the button
// returns to what the device shows. The privacy page promises it is kept only as a chosen difference.
const PRESS = /localStorage\.setItem\("theme",(\w+)\),(?=\w+\(\1\),\w+\(\1\)\},)/
const FOLLOW = /(\w+)=(\w+)=>\{let (\w+)=\2\.matches\?"dark":"light";(document\.documentElement\.setAttribute\("saved-theme",\3\)),localStorage\.setItem\("theme",\3\),/

export function themeOnlyOnChoice(source) {
  if (!PRESS.test(source) || !FOLLOW.test(source)) throw new Error("vendor: dark mode no longer saves the theme the same way")
  return source
    .replace(PRESS, (_, t) => `${t}===(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")?localStorage.removeItem("theme"):localStorage.setItem("theme",${t}),`)
    .replace(FOLLOW, (_, fn, event, t, set) => `${fn}=${event}=>{if(localStorage.getItem("theme"))return;let ${t}=${event}.matches?"dark":"light";${set},`)
}

// The footer prints this package's own version as Quartz's.
export const footer = (html) => html.replace(/(>Quartz) v[\d.]+(?=<\/a>)/g, "$1")

// Returns the rewritten script, or the same text when it is not one of the plugins above.
export function rewrite(source, fns) {
  const graph = source.includes('"graph-visited"')
  const explorer = source.includes('"fileTree"')
  const properties = source.includes('"note-properties-collapsed"')
  if (source.includes('"result-card no-match"')) return oneLanguage(source)
  if (!graph && !explorer && !properties) return source
  let out = source
  if (graph) {
    for (const [from, to] of Object.entries(CDN)) {
      if (!out.includes(from)) throw new Error("vendor: graph script no longer loads " + from)
      out = out.replaceAll(from, to)
    }
  }
  if (!out.includes("localStorage.")) throw new Error("vendor: expected a localStorage use")
  out = out.replaceAll("localStorage.", "separNoStore.")
  if (explorer) out = revealInList(inline(out, fns))
  return NO_STORE + out
}

export function vendor(publicDir) {
  const to = join(publicDir, "static", "vendor")
  mkdirSync(to, { recursive: true })
  copyFileSync(dist("d3", "d3.min.js"), join(to, "d3.min.js"))
  // pixi.js compiles shaders with `new Function`, which the CSP refuses; its own add-on avoids that.
  writeFileSync(
    join(to, "pixi.min.js"),
    readFileSync(dist("pixi.js", "pixi.min.js"), "utf8") +
      "\n;" +
      readFileSync(dist("pixi.js", join("packages", "unsafe-eval.min.js")), "utf8"),
  )
  const dir = join(publicDir, "static", "scripts")
  const fns = explorerFns(readFileSync(join(publicDir, "index.html"), "utf8"))
  let changed = 0
  for (const name of readdirSync(dir)) {
    const file = join(dir, name)
    const source = readFileSync(file, "utf8")
    const out = rewrite(source, fns)
    if (out !== source) {
      writeFileSync(file, out)
      changed++
    }
  }
  if (changed !== 4) throw new Error(`vendor: rewrote ${changed} scripts, expected graph, Explorer, search and properties`)

  const pre = readdirSync(publicDir).filter((n) => /^prescript.*\.js$/.test(n))
  if (pre.length !== 1) throw new Error(`vendor: found ${pre.length} prescript files`)
  const file = join(publicDir, pre[0])
  writeFileSync(file, themeOnlyOnChoice(readFileSync(file, "utf8")))

  for (const name of readdirSync(publicDir, { recursive: true }).filter((n) => n.endsWith(".html"))) {
    const page = join(publicDir, name)
    writeFileSync(page, footer(readFileSync(page, "utf8")))
  }
}
