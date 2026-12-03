// Light or dark. Follows the system until the reader presses the button; only then is the choice
// stored (localStorage "theme"), and choosing the system's own setting again removes it.
;(function () {
  var root = document.documentElement
  var dark = matchMedia("(prefers-color-scheme: dark)")
  var system = function () {
    return dark.matches ? "dark" : "light"
  }
  var saved = function () {
    try {
      return localStorage.getItem("theme")
    } catch (e) {
      return null
    }
  }
  var apply = function (t) {
    root.setAttribute("saved-theme", t)
  }
  apply(saved() || system())
  dark.addEventListener("change", function () {
    if (!saved()) apply(system())
  })
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest(".theme-switch")) return
    var next = root.getAttribute("saved-theme") === "dark" ? "light" : "dark"
    apply(next)
    try {
      if (next === system()) localStorage.removeItem("theme")
      else localStorage.setItem("theme", next)
    } catch (err) {}
  })
})()
