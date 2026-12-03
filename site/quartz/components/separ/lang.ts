import topics from "../../../scripts/topics.json"
import type { QuartzPluginData } from "../../plugins/vfile"

// A Persian page is name.fa.md next to name.md, so the language is part of the address and is known
// at build time. Nothing about it is stored in the reader's browser.
export const isFa = (slug?: string) => /\.fa$/.test(slug ?? "")
export const baseOf = (slug: string) => slug.replace(/\.fa$/, "")
export const inLang = (base: string, fa: boolean) => (fa ? `${base}.fa` : base)
export const hrefOf = (slug: string) => (slug === "index" ? "/" : `/${slug}`)
export const findPage = (files: QuartzPluginData[], slug: string) =>
  files.find((f) => f.slug === slug)
export const titleOf = (f: QuartzPluginData) => String(f.frontmatter?.title ?? f.slug)

export const UI = {
  en: {
    site: "Separ",
    skip: "Skip to content",
    menu: "All topics",
    paths: "Learning paths",
    toc: "On this page",
    otherLang: "فارسی",
    theme: "Light or dark",
    lastChecked: "Last checked",
    draft:
      "Early draft, not yet reviewed by anyone but its authors. Check the sources before relying on it for anything serious.",
    privacy: "Privacy and offline copy",
    source: "Source code",
    licence: "Text: CC BY-SA 4.0. Code: MIT.",
    nothing: "No cookies, no analytics, no third-party requests.",
    previous: "Previous",
    next: "Next",
    step: "Step",
    of: "of",
  },
  fa: {
    site: "سپر",
    skip: "رفتن به متن",
    menu: "همه‌ی موضوع‌ها",
    paths: "مسیرهای یادگیری",
    toc: "در این صفحه",
    otherLang: "English",
    theme: "روشن یا تیره",
    lastChecked: "آخرین بررسی",
    draft:
      "پیش‌نویس اولیه است و جز نویسندگانش کسی آن را بازبینی نکرده است. پیش از تکیه بر آن در کار جدی، منابع را بررسی کنید.",
    privacy: "حریم خصوصی و نسخه‌ی آفلاین",
    source: "کد منبع",
    licence: "متن: CC BY-SA 4.0. کد: MIT.",
    nothing: "بدون کوکی، بدون آمارگیر، بدون درخواست به سایت‌های دیگر.",
    previous: "قبلی",
    next: "بعدی",
    step: "گام",
    of: "از",
  },
}
export const ui = (fa: boolean) => (fa ? UI.fa : UI.en)
export { topics }
