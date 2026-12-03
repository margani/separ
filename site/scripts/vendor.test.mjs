import { test } from "node:test"
import assert from "node:assert/strict"
import { rewrite } from "./vendor.mjs"

const graph =
  'e("https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js"),e("https://cdn.jsdelivr.net/npm/pixi.js@8/dist/pixi.js");var n="graph-visited";localStorage.setItem(n,"x")'

test("the graph loads from this site and records nothing", () => {
  const out = rewrite(graph)
  assert.ok(!out.includes("jsdelivr"))
  assert.ok(out.includes('"/static/vendor/d3.min.js"'))
  assert.ok(!out.includes("localStorage."))
})

const explorer =
  'var a={sortFn:"s",filterFn:"f",mapFn:"m"};globalThis.made=[new Function("a","b","return ("+a.sortFn+")(a, b)"),new Function("node","return ("+a.filterFn+")(node)"),new Function("node","("+a.mapFn+")(node)")];localStorage.setItem("fileTree","[]");function reveal(t,i,l){if(i)t.scrollTop=parseInt(i,10);else l&&l.scrollIntoView({behavior:"smooth"})}globalThis.reveal=reveal'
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
  const list = { scrollTop: 10, getBoundingClientRect: () => ({ top: 100 }) }
  const item = { getBoundingClientRect: () => ({ top: 160 }), scrollIntoView: () => assert.fail("moved the window") }
  globalThis.reveal(list, null, item)
  assert.equal(list.scrollTop, 70)
})

test("a plugin update that moves the CDN address fails the build", () => {
  assert.throws(() => rewrite(graph.replace("d3@7", "d3@8")), /no longer loads/)
})

test("other scripts are left alone", () => {
  assert.equal(rewrite('localStorage.setItem("theme","dark")'), 'localStorage.setItem("theme","dark")')
})
