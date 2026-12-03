// Persian words for the search box on a Persian page. Results are limited to one language by
// scripts/vendor.mjs.
;(function () {
  function sync() {
    var fa = document.documentElement.lang === "fa"
    if (!fa) return
    var input = document.querySelector(".search input")
    if (input && input.placeholder !== "جستجو") {
      input.placeholder = "جستجو"
      input.setAttribute("aria-label", "جستجو")
    }
    document.querySelectorAll(".search-button p").forEach(function (p) {
      if (p.textContent !== "جستجو") p.textContent = "جستجو"
    })
    var button = document.querySelector(".search-button")
    if (button) button.setAttribute("aria-label", "جستجو")
  }
  sync()
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true })
})()
