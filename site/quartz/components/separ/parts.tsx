import { QuartzComponentProps } from "../types"
import { baseOf, findPage, hrefOf, inLang, isFa, titleOf, topics, ui } from "./lang"

type P = QuartzComponentProps

export function Draft({ fileData }: P) {
  // Set SEPAR_RELEASE=1 only for a release the owner asked for.
  if (process.env.SEPAR_RELEASE === "1") return null
  return <p class="draft">{ui(isFa(fileData.slug)).draft}</p>
}

export function TopBar({ fileData, allFiles }: P) {
  const slug = fileData.slug!
  const fa = isFa(slug)
  const t = ui(fa)
  const twin = inLang(baseOf(slug), !fa)
  return (
    <div class="topbar">
      <a class="brand" href={hrefOf(inLang("index", fa))}>
        {t.site}
      </a>
      <span class="spacer" />
      {findPage(allFiles, twin) && (
        <a class="lang-switch" href={hrefOf(twin)} lang={fa ? "en" : "fa"}>
          {t.otherLang}
        </a>
      )}
      <button class="theme-switch" type="button" aria-label={t.theme} title={t.theme}>
        ◐
      </button>
    </div>
  )
}

export function Nav({ fileData, allFiles }: P) {
  const slug = fileData.slug!
  const fa = isFa(slug)
  const t = ui(fa)
  const item = (base: string) => {
    const page = findPage(allFiles, inLang(base, fa))
    if (!page) return null
    return (
      <li>
        <a href={hrefOf(page.slug!)} aria-current={page.slug === slug ? "page" : undefined}>
          {titleOf(page)}
        </a>
      </li>
    )
  }
  const group = (label: string, bases: string[]) => {
    const items = bases.map(item).filter(Boolean)
    return items.length ? (
      <div class="nav-group">
        <p class="nav-title">{label}</p>
        <ul>{items}</ul>
      </div>
    ) : null
  }
  // <details> needs no script: closed on a phone, forced open on a wide screen by CSS.
  return (
    <details class="site-nav">
      <summary>{t.menu}</summary>
      <nav>
        {group(
          t.paths,
          topics.paths.map((p) => `paths/${p.id}`),
        )}
        {topics.sections.map((s) =>
          group(
            fa ? s.fa : s.en,
            s.topics.map((x) => `${s.id}/${x}`),
          ),
        )}
      </nav>
    </details>
  )
}

export function Checked({ fileData }: P) {
  const raw = fileData.frontmatter?.lastChecked as unknown
  if (!raw) return null
  const iso = raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw).slice(0, 10)
  const fa = isFa(fileData.slug)
  const shown = new Date(`${iso}T00:00:00Z`).toLocaleDateString(
    fa ? "fa-IR-u-ca-gregory" : "en-GB",
    { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" },
  )
  return (
    <p class="checked">
      {ui(fa).lastChecked}: <time dateTime={iso}>{shown}</time>
    </p>
  )
}

export function Toc({ fileData }: P) {
  const entries = (fileData.toc ?? []) as { depth: number; text: string; slug: string }[]
  if (entries.length < 2) return null
  return (
    <nav class="page-toc">
      <p class="nav-title">{ui(isFa(fileData.slug)).toc}</p>
      <ul>
        {entries.map((e) => (
          <li class={`depth-${e.depth}`}>
            <a href={`#${e.slug}`}>{e.text}</a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

// Where a topic sits in each learning path. The order is the order of the links on the path page,
// so no topic carries path data of its own.
export function PathBox({ fileData, allFiles }: P) {
  const slug = fileData.slug!
  const fa = isFa(slug)
  const t = ui(fa)
  const num = (n: number) => n.toLocaleString(fa ? "fa-IR" : "en-US")
  const cards = topics.paths.flatMap((p) => {
    const path = findPage(allFiles, inLang(`paths/${p.id}`, fa))
    if (!path) return []
    const steps = [...new Set((path.links ?? []).map((l) => baseOf(String(l))))].filter((b) =>
      topics.sections.some((s) => b.startsWith(`${s.id}/`)),
    )
    const i = steps.indexOf(baseOf(slug))
    if (i < 0) return []
    const step = (base: string | undefined, label: string, cls: string) => {
      const page = base ? findPage(allFiles, inLang(base, fa)) : undefined
      return page ? (
        <a class={cls} href={hrefOf(page.slug!)}>
          <small>{label}</small>
          {titleOf(page)}
        </a>
      ) : null
    }
    return [
      <section class="path-card">
        <p>
          <a href={hrefOf(path.slug!)}>{titleOf(path)}</a> · {t.step} {num(i + 1)} {t.of}{" "}
          {num(steps.length)}
        </p>
        <div class="path-steps">
          {step(steps[i - 1], t.previous, "prev")}
          {step(steps[i + 1], t.next, "next")}
        </div>
      </section>,
    ]
  })
  return cards.length ? <div class="path-box">{cards}</div> : null
}

export function SiteFooter({ fileData }: P) {
  const fa = isFa(fileData.slug)
  const t = ui(fa)
  return (
    <footer class="site-footer">
      <p>{t.nothing}</p>
      <p>
        <a href={hrefOf(inLang("privacy", fa))}>{t.privacy}</a> ·{" "}
        <a href="https://github.com/margani/separ">{t.source}</a>
      </p>
      <p>{t.licence}</p>
    </footer>
  )
}
