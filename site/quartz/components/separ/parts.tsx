import { QuartzComponentProps } from "../types"
import { isFa, ui } from "./lang"

type P = QuartzComponentProps

export function Draft({ fileData }: P) {
  // Set SEPAR_RELEASE=1 only for a release the owner asked for.
  if (process.env.SEPAR_RELEASE === "1") return null
  return <p class="draft">{ui(isFa(fileData.slug)).draft}</p>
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
