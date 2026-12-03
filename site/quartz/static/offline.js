// The offline copy exists only if the reader asks for it on the privacy page: a stored copy of a
// security guide is itself something a person searching the device can find. Removing it deletes
// the caches and the service worker.
;(function () {
 function init() {
  var box = document.querySelector("[data-offline]")
  if (!box || box.querySelector("[role=status]")) return
  var fa = document.documentElement.lang === "fa"
  var t = fa
    ? {
        keep: "نگه‌داشتن نسخه‌ی آفلاین",
        remove: "حذف نسخه‌ی آفلاین",
        none: "هیچ نسخه‌ی آفلاینی روی این دستگاه نیست.",
        busy: "در حال دانلود…",
        has: "یک نسخه‌ی آفلاین از این سایت روی این دستگاه ذخیره شده است.",
        no: "این مرورگر امکان نسخه‌ی آفلاین را ندارد.",
        fail: "ذخیره نشد. دوباره تلاش کنید.",
      }
    : {
        keep: "Keep an offline copy",
        remove: "Remove the offline copy",
        none: "There is no offline copy on this device.",
        busy: "Downloading…",
        has: "A copy of this site is stored on this device.",
        no: "This browser cannot keep an offline copy.",
        fail: "It could not be saved. Try again.",
      }
  var status = document.createElement("p")
  status.setAttribute("role", "status")
  var button = document.createElement("button")
  button.type = "button"
  box.textContent = ""
  box.appendChild(status)
  if (!("serviceWorker" in navigator) || !window.caches) {
    status.textContent = t.no
    return
  }
  box.appendChild(button)
  var kept = false
  function show(message) {
    return navigator.serviceWorker.getRegistration("/").then(function (reg) {
      kept = !!(reg && reg.active)
      status.textContent = message || (kept ? t.has : t.none)
      button.textContent = kept ? t.remove : t.keep
      button.disabled = false
    })
  }
  function remove() {
    return navigator.serviceWorker
      .getRegistrations()
      .then(function (all) {
        return Promise.all(
          all.map(function (r) {
            return r.unregister()
          }),
        )
      })
      .then(function () {
        return caches.keys()
      })
      .then(function (keys) {
        return Promise.all(
          keys.map(function (k) {
            return caches.delete(k)
          }),
        )
      })
  }
  function keep() {
    return navigator.serviceWorker.register("/sw.js").then(function (reg) {
      return new Promise(function (resolve, reject) {
        var worker = reg.installing || reg.waiting || reg.active
        function check() {
          if (worker.state === "activated") resolve()
          if (worker.state === "redundant") reject(new Error("install failed"))
        }
        worker.addEventListener("statechange", check)
        check()
      })
    })
  }
  button.addEventListener("click", function () {
    button.disabled = true
    if (!kept) status.textContent = t.busy
    ;(kept ? remove() : keep()).then(
      function () {
        return show()
      },
      function () {
        return remove().then(function () {
          return show(t.fail)
        })
      },
    )
  })
  show()
 }
 init()
 document.addEventListener("nav", init)
})()
