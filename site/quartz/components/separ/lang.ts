// A Persian page is name.fa.md next to name.md, so the language is known at build time.
export const isFa = (slug?: string) => /\.fa$/.test(slug ?? "")

export const UI = {
  en: {
    lastChecked: "Last checked",
    draft:
      "Early draft, not yet reviewed by anyone but its authors. Check the sources before relying on it for anything serious.",
  },
  fa: {
    lastChecked: "آخرین بررسی",
    draft:
      "پیش‌نویس اولیه است و جز نویسندگانش کسی آن را بازبینی نکرده است. پیش از تکیه بر آن در کار جدی، منابع را بررسی کنید.",
  },
}
export const ui = (fa: boolean) => (fa ? UI.fa : UI.en)
