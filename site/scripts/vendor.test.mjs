import { test } from "node:test"
import assert from "node:assert/strict"
import { rewrite, themeOnlyOnChoice, footer } from "./vendor.mjs"

const graph =
  'e("https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js"),e("https://cdn.jsdelivr.net/npm/pixi.js@8/dist/pixi.js");var n="graph-visited";localStorage.setItem(n,"x")'

test("the graph loads from this site and records nothing", () => {
  const out = rewrite(graph)
  assert.ok(!out.includes("jsdelivr"))
  assert.ok(out.includes('"/static/vendor/d3.min.js"'))
  assert.ok(!out.includes("localStorage."))
})

const explorer =
  'var a={sortFn:"s",filterFn:"f",mapFn:"m"};globalThis.made=[new Function("a","b","return ("+a.sortFn+")(a, b)"),new Function("node","return ("+a.filterFn+")(node)"),new Function("node","("+a.mapFn+")(node)")];localStorage.setItem("fileTree","[]");function reveal(t,i){if(i)t.scrollTop=parseInt(i,10);else{let l=t.querySelector(".active");l&&l.scrollIntoView({behavior:"smooth"})}}globalThis.reveal=reveal'
const fns = { sortFn: "(a, b) => a - b", filterFn: "(n) => n > 1", mapFn: "(n) => n" }

test("the Explorer records no opened folders and needs no eval", () => {
  const out = rewrite(explorer, fns)
  assert.ok(!out.includes("new Function"))
  const stored = []
  new Function("localStorage", out)({ setItem: (k) => stored.push(k), getItem: () => null })
  assert.deepEqual(stored, [])
  const [sort, filter] = globalThis.made
  assert.equal(sort(3, 1), 2)
  assert.equal(filter(2), true)
})

test("showing the current page scrolls the Explorer list, not the window", () => {
  new Function("localStorage", rewrite(explorer, fns))({})
  const item = { getBoundingClientRect: () => ({ top: 160, bottom: 180 }), scrollIntoView: () => assert.fail("moved the window") }
  const list = { scrollTop: 10, getBoundingClientRect: () => ({ top: 100, bottom: 150 }), querySelector: () => item }
  globalThis.reveal(list, null)
  assert.equal(list.scrollTop, 70)
})

test("a restored list position still shows the current page", () => {
  new Function("localStorage", rewrite(explorer, fns))({})
  const box = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom }) })
  let item = box(400, 420)
  const list = { scrollTop: 0, querySelector: () => item, ...box(100, 300) }
  globalThis.reveal(list, "40")
  assert.equal(list.scrollTop, 340)
  item = box(150, 170)
  globalThis.reveal(list, "40")
  assert.equal(list.scrollTop, 40)
})

test("a plugin update that moves the CDN address fails the build", () => {
  assert.throws(() => rewrite(graph.replace("d3@7", "d3@8")), /no longer loads/)
})

test("other scripts are left alone", () => {
  assert.equal(rewrite('localStorage.setItem("theme","dark")'), 'localStorage.setItem("theme","dark")')
})

const search =
  'var f,tt=()=>{},z=async _=>{if(tt(f),_.length===0){let A=document.createElement("a");A.className="result-card no-match";return[]}return _};globalThis.z=z'

test("search draws only the language being read", async () => {
  new Function(rewrite(search))()
  const both = [{ slug: "privacy" }, { slug: "privacy.fa" }]
  globalThis.document = { documentElement: { lang: "en" } }
  assert.deepEqual(await globalThis.z(both), [both[0]])
  globalThis.document.documentElement.lang = "fa"
  assert.deepEqual(await globalThis.z(both), [both[1]])
  delete globalThis.document
})

const darkmode =
  'var m=()=>{},a=()=>{};let d=()=>{let e=next;document.documentElement.setAttribute("saved-theme",e),localStorage.setItem("theme",e),m(e),a(e)},c=e=>{let n=e.matches?"dark":"light";document.documentElement.setAttribute("saved-theme",n),localStorage.setItem("theme",n),m(n),a(n)};return{press:d,device:c}'

test("the theme is kept only when the reader chooses one unlike the device", () => {
  const kept = new Map()
  const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) }
  const doc = { documentElement: { setAttribute: () => {} } }
  const run = (next) =>
    new Function("localStorage", "document", "matchMedia", "next", themeOnlyOnChoice(darkmode))(storage, doc, () => ({ matches: false }), next)
  run("light").device({ matches: true })
  assert.equal(kept.size, 0)
  run("dark").press()
  assert.equal(kept.get("theme"), "dark")
  run("light").device({ matches: false })
  assert.equal(kept.get("theme"), "dark")
  run("light").press()
  assert.equal(kept.size, 0)
})

test("the properties panel records nothing", () => {
  const out = rewrite('var o="note-properties-collapsed";localStorage.setItem(o,"true")')
  assert.ok(!out.includes("localStorage."))
})

test("the footer does not give this site's version as Quartz's", () => {
  assert.equal(footer('<a href="x">Quartz v0.1.0</a>'), '<a href="x">Quartz</a>')
})
