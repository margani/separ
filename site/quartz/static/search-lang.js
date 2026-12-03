// The search index holds both languages. Hide results in the other language, and give the search
// box Persian words on a Persian page.
;(function () {
  function sync() {
    var fa = document.documentElement.lang === "fa"
    document.querySelectorAll(".search a.result-card").forEach(function (a) {
      var isFa = /\.fa$/.test(a.id || a.getAttribute("href") || "")
      a.hidden = isFa !== fa
    })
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
